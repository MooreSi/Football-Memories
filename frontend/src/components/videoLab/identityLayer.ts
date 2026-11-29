import type { Assignment, LabelMoment, Role, Team, TrackLabel } from "./labTypes";
import type { TeamTimeline } from "./kits";

/* Spec 930: people, not tracklets. The worker's identities.json cuts every tracklet where the
 * person it follows changes and joins the pieces that are one person. The lab decides teams on
 * those people: a row's track id is replaced by its person's key, so the kit vote, your labels
 * and the look-alike model all work on one person at a time, and answers are given back by
 * (track, moment). A person here is one body as far as look, place and time tell; never a name. */
export type PeoplePiece = { track_id: number; start_s: number; end_s: number };
export type PeopleView = { time_s: number; track_id: number; q: string };
export type PeopleDoc = { version: number; source_sha256: string; dims: number; encoding: string; identities: { id: number; pieces: PeoplePiece[]; views: PeopleView[] }[] };

/** A person's key in place of a track id; real track ids stay far below it. */
export const IDENTITY_KEY = 1_000_000;
const ENCODING = "int8/127 base64";
/** Look-alike verdicts, calibrated on NL vs Boldmere dca3fdc1 held out by person (29 Nov 2026): the
 * mean over a person's looks of the nearest labelled look must reach TAU and beat the next kind by DELTA. */
const TAU = 0.6, DELTA = 0.03, VIEWS = 8;

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export function isPeopleDoc(v: unknown): v is PeopleDoc {
  const d = v as PeopleDoc;
  return !!d && typeof d === "object" && d.version === 1 && d.encoding === ENCODING && num(d.dims) && d.dims > 0 && typeof d.source_sha256 === "string"
    && Array.isArray(d.identities) && d.identities.every(p => num(p.id) && Array.isArray(p.pieces) && Array.isArray(p.views)
      && p.pieces.every(x => num(x.track_id) && num(x.start_s) && num(x.end_s)) && p.views.every(x => typeof x.q === "string"));
}

export type IdentityIndex = {
  /** The person a track is at a moment (the track id itself for a track the document does not know). */
  key: (track_id: number, time_s: number) => number;
  /** The person a track follows longest. */
  main: (track_id: number) => number;
  tracks: () => number[];
};

export function identityIndex(doc: PeopleDoc, apart: ReadonlySet<number> = new Set()): IdentityIndex {
  const byTrack = new Map<number, { start: number; end: number; id: number }[]>();
  for (const person of doc.identities) for (const p of person.pieces) {
    const list = byTrack.get(p.track_id) ?? [];
    list.push({ start: p.start_s, end: p.end_s, id: person.id });
    byTrack.set(p.track_id, list);
  }
  const keyOf = (track: number, id: number) => (apart.has(id) ? track : IDENTITY_KEY + id);
  return {
    key: (track, t) => {
      const pieces = byTrack.get(track);
      if (!pieces) return track;
      let best = pieces[0], away = Infinity;
      for (const p of pieces) {
        const d = t < p.start ? p.start - t : t > p.end ? t - p.end : 0;
        if (d < away) { away = d; best = p; }
      }
      return keyOf(track, best.id);
    },
    main: track => {
      const pieces = byTrack.get(track);
      if (!pieces) return track;
      return keyOf(track, pieces.reduce((a, b) => (b.end - b.start > a.end - a.start ? b : a)).id);
    },
    tracks: () => [...byTrack.keys()],
  };
}

const looks = new WeakMap<PeopleDoc, Map<number, Int8Array[]>>();
/** Up to VIEWS looks per person, spread over their views, as the worker's int8 vectors. */
function looksOf(doc: PeopleDoc): Map<number, Int8Array[]> {
  let all = looks.get(doc);
  if (all) return all;
  all = new Map();
  for (const person of doc.identities) {
    const step = Math.max(1, person.views.length / VIEWS), out: Int8Array[] = [];
    for (let i = 0; i < person.views.length && out.length < VIEWS; i += step) {
      const raw = atob(person.views[Math.floor(i)].q), v = new Int8Array(raw.length);
      for (let k = 0; k < raw.length; k++) v[k] = (raw.charCodeAt(k) << 24) >> 24;
      if (v.length === doc.dims) out.push(v);
    }
    all.set(person.id, out);
  }
  looks.set(doc, all);
  return all;
}

function cosine(a: Int8Array, b: Int8Array) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

/** How like a set of labelled looks a person is: the mean, over the person's looks, of the nearest one. */
function likeness(mine: Int8Array[], theirs: Int8Array[]) {
  if (!mine.length || !theirs.length) return -1;
  let total = 0;
  for (const a of mine) { let best = -1; for (const b of theirs) best = Math.max(best, cosine(a, b)); total += best; }
  return total / mine.length;
}

const kind = (l: { team: Team | null; role: Role }) => `${l.team}|${l.role}`;

/**
 * Your labels as labels on people. A label made on the video has its moment (`moments`) and belongs
 * to the person its track was then; a label without one, on a track that jumps between people,
 * goes to the piece that looks most like the others you labelled the same way, else to the longest.
 * Two labels that disagree about one person keep to their own tracks (that person is not merged).
 */
export function identityLabels(doc: PeopleDoc, index: IdentityIndex, labels: TrackLabel[], moments: LabelMoment[] = []): { labels: TrackLabel[]; index: IdentityIndex; byKey: Map<number, TrackLabel> } {
  const piecesOf = new Map<number, { id: number; length: number }[]>();
  for (const person of doc.identities) for (const p of person.pieces) {
    const list = piecesOf.get(p.track_id) ?? [];
    list.push({ id: person.id, length: p.end_s - p.start_s });
    piecesOf.set(p.track_id, list);
  }
  const when = new Map(moments.filter(m => num(m.time_s)).map(m => [m.track_id, m.time_s]));
  const placed: { label: TrackLabel; id: number | null }[] = [], later: TrackLabel[] = [];
  for (const label of labels) {
    const pieces = piecesOf.get(label.track_id), at = when.get(label.track_id);
    if (!pieces) placed.push({ label, id: null });
    else if (at !== undefined || pieces.length === 1) {
      const key = at !== undefined ? index.key(label.track_id, at) : IDENTITY_KEY + pieces[0].id;
      placed.push({ label, id: key >= IDENTITY_KEY ? key - IDENTITY_KEY : null });
    } else later.push(label);
  }
  const all = looksOf(doc);
  for (const label of later) {
    const pieces = piecesOf.get(label.track_id)!;
    const anchors = placed.filter(p => p.id !== null && kind(p.label) === kind(label)).flatMap(p => all.get(p.id!) ?? []);
    let choice = pieces.reduce((a, b) => (b.length > a.length ? b : a)).id, best = -1;
    if (anchors.length) for (const p of pieces) {
      const score = likeness(all.get(p.id) ?? [], anchors);
      if (score > best) { best = score; choice = p.id; }
    }
    placed.push({ label, id: choice });
  }
  const said = new Map<number, Set<string>>();
  for (const p of placed) if (p.id !== null) said.set(p.id, (said.get(p.id) ?? new Set()).add(kind(p.label)));
  const apart = new Set([...said].filter(([, kinds]) => kinds.size > 1).map(([id]) => id));
  const byKey = new Map<number, TrackLabel>();
  for (const { label, id } of placed) {
    const key = id === null || apart.has(id) ? label.track_id : IDENTITY_KEY + id;
    byKey.set(key, { track_id: key, team: label.team, role: label.role });
  }
  return { labels: [...byKey.values()], index: apart.size ? identityIndex(doc, apart) : index, byKey };
}

/** Rows with each track id replaced by its person's key (new objects; the rows given are not changed). */
export function rekeyRows<T extends { track_id: number; time_s: number }>(rows: T[], index: IdentityIndex): T[] {
  return rows.map(r => ({ ...r, track_id: index.key(r.track_id, r.time_s) }));
}

/**
 * What the unlabelled people look like, among the people you labelled: the kind (team and role)
 * whose labelled looks are clearly nearest. Says nothing when no kind is near enough or two are
 * about as near. Suggestions only: never shown as yours, never used to teach.
 */
export function exemplarVerdicts(doc: PeopleDoc, labelled: Map<number, TrackLabel>): Map<number, Assignment> {
  const all = looksOf(doc), kinds = new Map<string, { label: TrackLabel; looks: Int8Array[] }>();
  for (const [key, label] of labelled) {
    if (key < IDENTITY_KEY) continue;
    const entry = kinds.get(kind(label)) ?? { label, looks: [] };
    entry.looks.push(...(all.get(key - IDENTITY_KEY) ?? []));
    kinds.set(kind(label), entry);
  }
  const verdicts = new Map<number, Assignment>();
  if (!kinds.size) return verdicts;
  for (const person of doc.identities) {
    const key = IDENTITY_KEY + person.id, mine = all.get(person.id) ?? [];
    if (labelled.has(key) || !mine.length) continue;
    const scored = [...kinds.values()].map(k => ({ k, score: likeness(mine, k.looks) })).sort((a, b) => b.score - a.score);
    const [first, second] = scored;
    if (first.score >= TAU && (!second || first.score - second.score >= DELTA))
      verdicts.set(key, { team: first.k.label.team, role: first.k.label.role, source: "similar", confidence: first.score });
  }
  return verdicts;
}

/**
 * The team timeline for tracks, from one decided on people. A person who looks like the sideline
 * people or the referee you labelled is that, whatever colour they wear (a blue coat is not a blue
 * kit); a look-alike verdict about a team never overrules the shirt colour, and nothing overrules
 * a person you labelled.
 */
export function identityTimeline(inner: TeamTimeline, index: IdentityIndex, verdicts: Map<number, Assignment>, labelled: ReadonlySet<number>, doc: PeopleDoc): TeamTimeline {
  const overrule = (key: number) => {
    const v = verdicts.get(key);
    return v && !labelled.has(key) && v.team === null && (v.role === "other" || v.role === "referee") ? v : undefined;
  };
  const tracks = new Map<number, Assignment>();
  for (const [key, value] of inner.tracks) if (key < IDENTITY_KEY) tracks.set(key, value);
  for (const track of index.tracks()) {
    const key = index.main(track), value = overrule(key) ?? inner.tracks.get(key);
    if (value) tracks.set(track, value);
  }
  void doc;
  return { at: (track, t) => { const key = index.key(track, t); return overrule(key) ?? inner.at(key, t); }, tracks };
}
