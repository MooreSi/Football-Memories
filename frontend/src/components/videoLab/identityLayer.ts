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
export function identityLabels(doc: PeopleDoc, index: IdentityIndex, labels: TrackLabel[], moments: LabelMoment[] = []): { labels: TrackLabel[]; index: IdentityIndex; byKey: Map<number, TrackLabel>; momentsOf: Map<number, number[]> } {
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
  const byKey = new Map<number, TrackLabel>(), momentsOf = new Map<number, number[]>();
  for (const { label, id } of placed) {
    const key = id === null || apart.has(id) ? label.track_id : IDENTITY_KEY + id;
    const at = when.get(label.track_id);
    byKey.set(key, { track_id: key, team: label.team, role: label.role });
    if (at !== undefined) momentsOf.set(key, [...(momentsOf.get(key) ?? []), at]);
  }
  return { labels: [...byKey.values()], index: apart.size ? identityIndex(doc, apart) : index, byKey, momentsOf };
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

/** A pitch track's samples as far as joining needs them (veoPitch's PitchPerson fits). */
export type PitchLink = { id: number; samples: { t: number; follow: number | null; x?: number; y?: number }[] };
const LINKS = 2, SHARE = 0.7, OVERLAP_S = 0.5, MERGED_VIEWS = 24;

/**
 * Whole-pitch runs: the follow-cam loses a player on every pan, the panorama does not. People whose
 * follow-cam pieces were linked, most of the time they were linked at all (SHARE, at least LINKS
 * samples), to one pitch track are one person, so a label follows the player for as long as the
 * panorama kept them. Never two people on screen at the same moment, whatever the links say. A pitch
 * track can itself pass between team-mates who cross: right for the team, not proof of the child.
 */
export function joinByPitchTracks(doc: PeopleDoc, pitch: PitchLink[]): PeopleDoc {
  if (!pitch.length) return doc;
  const index = identityIndex(doc);
  const links = new Map<number, Map<number, number>>();
  for (const track of pitch) for (const s of track.samples) {
    if (s.follow === null) continue;
    const key = index.key(s.follow, s.t);
    if (key < IDENTITY_KEY) continue;
    const mine = links.get(key - IDENTITY_KEY) ?? new Map<number, number>();
    mine.set(track.id, (mine.get(track.id) ?? 0) + 1);
    links.set(key - IDENTITY_KEY, mine);
  }
  const groups = new Map<number, { id: number; n: number }[]>();
  for (const [id, mine] of links) {
    const total = [...mine.values()].reduce((a, b) => a + b, 0);
    const [track, n] = [...mine].sort((a, b) => b[1] - a[1])[0];
    if (n >= LINKS && n / total >= SHARE) groups.set(track, [...(groups.get(track) ?? []), { id, n }]);
  }
  const byId = new Map(doc.identities.map(p => [p.id, p]));
  const overlaps = (a: PeoplePiece[], b: PeoplePiece[]) => a.some(x => b.some(y => Math.min(x.end_s, y.end_s) - Math.max(x.start_s, y.start_s) > OVERLAP_S));
  const mergedInto = new Map<number, number>(), merged = new Map<number, PeopleDoc["identities"][number]>();
  for (const members of groups.values()) {
    const kept: PeopleDoc["identities"] = [];
    for (const { id } of members.sort((a, b) => b.n - a.n || a.id - b.id)) {
      const person = byId.get(id)!;
      if (!kept.some(k => overlaps(k.pieces, person.pieces))) kept.push(person);
    }
    if (kept.length < 2) continue;
    const id = Math.min(...kept.map(k => k.id));
    const views = kept.flatMap(k => k.views).sort((a, b) => a.time_s - b.time_s);
    const step = Math.max(1, views.length / MERGED_VIEWS);
    merged.set(id, {
      id, pieces: kept.flatMap(k => k.pieces).sort((a, b) => a.start_s - b.start_s),
      views: views.length <= MERGED_VIEWS ? views : Array.from({ length: MERGED_VIEWS }, (_, i) => views[Math.floor(i * step)]),
    });
    for (const k of kept) mergedInto.set(k.id, id);
  }
  if (!merged.size) return doc;
  return { ...doc, identities: doc.identities.filter(p => !mergedInto.has(p.id) || mergedInto.get(p.id) === p.id).map(p => merged.get(p.id) ?? p) };
}

const SIDE_M = 1, END_M = 2.5, SIDE_SHARE = 0.85, SIDE_SEEN = 3;

/**
 * Whole-pitch runs: people who stay off the pitch, by Veo's metres. A person linked to pitch tracks
 * at SIDE_SEEN moments or more, standing beyond a touchline by over SIDE_M (or a goal line by over
 * END_M: keepers stand on goal lines that Veo places up to a metre out) at SIDE_SHARE of them, is
 * sideline: no label needed. A throw-in taker steps off and comes back; spectators and substitutes
 * do not. It cannot tell another group training on the same big pitch from the match.
 */
export function sidelineByPitch(doc: PeopleDoc, pitch: PitchLink[], size: { length_m: number; width_m: number }): Set<number> {
  const index = identityIndex(doc), tally = new Map<number, [number, number]>();
  for (const track of pitch) for (const s of track.samples) {
    if (s.follow === null || !num(s.x) || !num(s.y)) continue;
    const key = index.key(s.follow, s.t);
    if (key < IDENTITY_KEY) continue;
    const off = s.y < -SIDE_M || s.y > size.width_m + SIDE_M || s.x < -END_M || s.x > size.length_m + END_M;
    const [seen, out] = tally.get(key) ?? [0, 0];
    tally.set(key, [seen + 1, out + (off ? 1 : 0)]);
  }
  return new Set([...tally].filter(([, [seen, out]]) => seen >= SIDE_SEEN && out / seen >= SIDE_SHARE).map(([key]) => key));
}

const STOOD_S = 12, STOOD_M = 1.2, LINE_M = 0.5, STOOD_SHARE = 0.7, GAP_S = 3, STRAY = 3;

/** Which samples of a pitch track belong to a spell of STOOD_S or more spent within STOOD_M of one place by the
 *  lines (LINE_M inside them, or beyond). STRAY samples in a row away from the place, or GAP_S unseen, end a spell. */
function stood(samples: { t: number; x: number; y: number }[], size: { length_m: number; width_m: number }): boolean[] {
  const out = samples.map(() => false), beyond = (s: { x: number; y: number }) => Math.max(-s.x, s.x - size.length_m, -s.y, s.y - size.width_m);
  for (let i = 0; i < samples.length;) {
    let x = samples[i].x, y = samples[i].y, n = 1, last = i, stray = 0;
    for (let j = i + 1; j < samples.length && samples[j].t - samples[last].t <= GAP_S && stray <= STRAY; j++) {
      if (Math.hypot(samples[j].x - x, samples[j].y - y) > STOOD_M) { stray++; continue; }
      n++; x += (samples[j].x - x) / n; y += (samples[j].y - y) / n; last = j; stray = 0;
    }
    if (samples[last].t - samples[i].t < STOOD_S) { i++; continue; }
    const off = samples.slice(i, last + 1).map(beyond).sort((a, b) => a - b);
    if (off[off.length >> 1] > -LINE_M) out.fill(true, i, last + 1);
    i = last + 1;
  }
  return out;
}

/**
 * Whole-pitch runs (spec 2080): people who stand still by the lines, on them or beyond. `sidelineByPitch` asks for a
 * metre outside, and parents stand closer than that: at Stratford a row of them in dark coats, the colour of our white
 * shirts in the shade, had our ring all match. No player stands within STOOD_M of one place by a line for STOOD_S;
 * parents, coaches and substitutes do. Somebody is one of them when STOOD_SHARE of the moments they are linked at are
 * in such a spell. Two people the follow-cam's number passes between are judged apart.
 */
export function standingByPitch(doc: PeopleDoc, pitch: PitchLink[], size: { length_m: number; width_m: number }): Set<number> {
  const index = identityIndex(doc), tally = new Map<number, [number, number]>();
  for (const track of pitch) {
    const samples = track.samples.filter((s): s is typeof s & { x: number; y: number } => num(s.x) && num(s.y)), still = stood(samples, size);
    samples.forEach((s, i) => {
      if (s.follow === null) return;
      const key = index.key(s.follow, s.t);
      if (key < IDENTITY_KEY) return;
      const [seen, stands] = tally.get(key) ?? [0, 0];
      tally.set(key, [seen + 1, stands + (still[i] ? 1 : 0)]);
    });
  }
  return new Set([...tally].filter(([, [seen, stands]]) => seen >= SIDE_SEEN && stands / seen >= STOOD_SHARE).map(([key]) => key));
}

const BAND_M = 4, STILL_M = 4, STAND_S = 8;

/**
 * Follow-cam runs with a pitch on the ground: a person followed for STAND_S or more whose middle
 * place is within BAND_M of the far touchline (or beyond it) and who stays within STILL_M of it
 * nine-tenths of the time is sideline: no label needed. On NL vs Boldmere dca3fdc1 this is 33 of the owner's 57
 * labelled sideline people and none of their 24 labelled players, keepers and referee (without the
 * time bar: 52 and none, but a winger who pauses by the line would count). `paths` are per person,
 * in pitch metres (x along, y from the near touchline).
 */
export function sidelineByStillness(paths: Map<number, { time_s: number; x: number; y: number }[]>, size: { width_m: number }): Set<number> {
  const out = new Set<number>(), middle = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[s.length >> 1]; };
  for (const [key, path] of paths) {
    if (key < IDENTITY_KEY || path.length < 2 || path[path.length - 1].time_s - path[0].time_s < STAND_S) continue;
    const mx = middle(path.map(p => p.x)), my = middle(path.map(p => p.y));
    // The far touchline only: the camera stands on the near one, where the people in view are players
    // (NL vs Boldmere: our number 8 waiting by the near line was the one player this rule took).
    if (my < size.width_m - BAND_M) continue;
    const away = path.map(p => Math.hypot(p.x - mx, p.y - my)).sort((a, b) => a - b);
    if (away[Math.floor(0.9 * (away.length - 1))] < STILL_M) out.add(key);
  }
  return out;
}

