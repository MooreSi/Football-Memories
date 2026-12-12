import type { KitPrototype } from "./kits";
import type { Assignment, Team, TrackLabel } from "./labTypes";
import type { PitchPerson, PitchSample } from "./veoPitch";

/* App spec 1260: at most two goalkeepers, one at each goal, found by where they stand.
 *
 * A keeper wears neither team's kit, so kit colour alone gives them no team or the wrong one.
 * Where they stand settles it: a keeper spends most of the game in their goal area (or is the last
 * person at that end) and only sometimes runs out, and there is one at each goal at any moment.
 * Same rule and constants as the worker's `match_keepers.py`: keep them equal.
 *
 * Pitch metres as in pitch_tracks.json: x along the length from one goal line ("low" end at 0,
 * "high" at the length), y across the width. */

export type GoalEnd = "low" | "high";
export type PitchKeeper = { end: GoalEnd; team: Team | null };
type Size = { length_m: number; width_m: number };

const ZONE_DEPTH = 0.22, ZONE_HALF_WIDTH = 0.30, ZONE_BEHIND_M = 1.0, ZONE_SHARE = 0.70;
const REAR_CROWD = 6, SPREAD = 0.08, PAST_HALF = 0.05;
const MIN_S = 20, PIECE_S = 3, PIECE_SHARE = 0.90, OVERLAP_S = 3;
const LABEL_SHARE = 0.05, LABEL_MIN = 9, VETO_SHARE = 0.50, LABEL_WEIGHT = 3;
const VOTE_MIN = 30, VOTE_SHARE = 0.60, TICK = 3;
// Sideline (same as the worker's match_teams.sideline).
const SIDE_M = 1.0, END_M = 2.5, SIDE_SHARE = 0.85;
// Kit match (same as teamFromKit and match_teams.team_of).
const KIT_REACH = 20, KIT_MARGIN = 1.5;

const OTHER: Record<Team, Team> = { own: "opponent", opponent: "own" };

function sideline(s: PitchSample[], size: Size): boolean {
  if (!s.length) return false;
  const off = s.filter(p => p.y < -SIDE_M || p.y > size.width_m + SIDE_M || p.x < -END_M || p.x > size.length_m + END_M).length;
  return off / s.length >= SIDE_SHARE;
}

function median(values: number[]): number {
  const v = [...values].sort((a, b) => a - b), m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

function colour(s: PitchSample[]): number[] | null {
  const labs = s.map(p => p.lab).filter((l): l is number[] => !!l && l.length >= 3);
  return labs.length ? [0, 1, 2].map(i => median(labs.map(l => l[i]))) : null;
}

const kitDistance = (a: number[], b: number[]) => Math.hypot(0.25 * (a[0] - b[0]), a[1] - b[1], a[2] - b[2]);

/** The team whose kit a colour clearly is (within reach, and 1.5 times nearer than another team's). */
function teamOf(lab: number[] | null, kits: { team: string; lab: number[] }[]): string | null {
  if (!lab || !kits.length) return null;
  const scored = kits.map(k => ({ team: k.team, d: kitDistance(lab, k.lab) })).sort((a, b) => a.d - b.d);
  if (scored[0].d > KIT_REACH) return null;
  if (scored.slice(1).some(o => o.team !== scored[0].team && scored[0].d * KIT_MARGIN >= o.d)) return null;
  return scored[0].team;
}

function areaShare(s: PitchSample[], size: Size, end: GoalEnd): number {
  const depth = ZONE_DEPTH * size.length_m, half = ZONE_HALF_WIDTH * size.width_m;
  const inside = s.filter(p => {
    const fromLine = end === "low" ? p.x : size.length_m - p.x;
    return fromLine >= -ZONE_BEHIND_M && fromLine <= depth && Math.abs(p.y - size.width_m / 2) <= half;
  }).length;
  return s.length ? inside / s.length : 0;
}

function pastHalf(s: PitchSample[], size: Size, end: GoalEnd): number {
  const half = size.length_m / 2;
  return s.length ? s.filter(p => (end === "low" ? p.x > half : p.x < half)).length / s.length : 1;
}

const endOf = (s: PitchSample[], size: Size): GoalEnd => (s.reduce((a, p) => a + p.x, 0) / s.length < size.length_m / 2 ? "low" : "high");
const spanOf = (s: PitchSample[]): [number, number] => [s[0].t, s[s.length - 1].t];
const overlap = (a: [number, number], b: [number, number]) => Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0]));
const std = (v: number[]) => { const m = v.reduce((a, b) => a + b, 0) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length); };

/** Share of the moments (with REAR_CROWD people on the pitch) each track was the last at each end. */
function rearmost(tracks: Map<number, PitchSample[]>): Map<string, number> {
  const at = new Map<number, Map<number, number>>();
  for (const [key, s] of tracks) for (const p of s) {
    const tick = Math.round(p.t * TICK);
    if (!at.has(tick)) at.set(tick, new Map());
    at.get(tick)!.set(key, p.x);
  }
  const present = new Map<number, number>(), rear = new Map<string, number>();
  for (const here of at.values()) {
    if (here.size < REAR_CROWD) continue;
    let lo: [number, number] | null = null, hi: [number, number] | null = null;
    for (const [key, x] of here) {
      present.set(key, (present.get(key) ?? 0) + 1);
      if (!lo || x < lo[1]) lo = [key, x];
      if (!hi || x > hi[1]) hi = [key, x];
    }
    for (const [key, end] of [[lo![0], "low"], [hi![0], "high"]] as const) rear.set(`${key}|${end}`, (rear.get(`${key}|${end}`) ?? 0) + 1);
  }
  const out = new Map<string, number>();
  for (const [k, n] of rear) out.set(k, n / present.get(Number(k.split("|")[0]))!);
  return out;
}

/** Tracks that stand at one goal like a keeper: their end and the larger of the share in the goal
 * area and the share as the last person at that end (when they keep within SPREAD). */
function scoredTracks(tracks: Map<number, PitchSample[]>, size: Size): Map<number, { end: GoalEnd; share: number }> {
  const rear = rearmost(tracks), out = new Map<number, { end: GoalEnd; share: number }>();
  for (const [key, s] of tracks) {
    const end = endOf(s, size);
    if (pastHalf(s, size, end) > PAST_HALF) continue;
    let share = areaShare(s, size, end);
    if (std(s.map(p => p.x)) <= SPREAD * size.length_m) share = Math.max(share, rear.get(`${key}|${end}`) ?? 0);
    out.set(key, { end, share });
  }
  return out;
}

/** Who stands nearer each goal line, moment by moment, between two outfield teams. */
function defending(tracks: Map<number, PitchSample[]>, teams: Map<number, string>): Partial<Record<GoalEnd, string>> {
  const names = [...new Set(teams.values())].sort();
  if (names.length !== 2) return {};
  const at = new Map<number, Map<string, number[]>>();
  for (const [key, team] of teams) for (const p of tracks.get(key)!) {
    const tick = Math.round(p.t * TICK);
    if (!at.has(tick)) at.set(tick, new Map());
    const here = at.get(tick)!;
    if (!here.has(team)) here.set(team, []);
    here.get(team)!.push(p.x);
  }
  const votes = [0, 0];
  for (const here of at.values()) {
    if (names.some(n => (here.get(n)?.length ?? 0) < 2)) continue;
    const [a, b] = names.map(n => here.get(n)!.reduce((s, x) => s + x, 0) / here.get(n)!.length);
    if (a !== b) votes[a < b ? 0 : 1] += 1;
  }
  const total = votes[0] + votes[1];
  if (total < VOTE_MIN) return {};
  const low = votes[0] >= votes[1] ? 0 : 1;
  if (votes[low] < VOTE_SHARE * total) return {};
  return { low: names[low], high: names[1 - low] };
}

/** The goalkeepers among a whole-pitch run's tracks: at most one at each goal at any moment
 * (beyond a short tracker handover), so at most two on the pitch. Your follow-cam labels reach
 * a pitch track through its follow-cam links and win over position. */
export function pitchKeepers(people: PitchPerson[], size: Size, kits: KitPrototype[], labels: TrackLabel[]): Map<number, PitchKeeper> {
  const tracks = new Map<number, PitchSample[]>();
  for (const p of people) if (p.samples.length && !sideline(p.samples, size)) tracks.set(p.id, [...p.samples].sort((a, b) => a.t - b.t));
  const outfieldKits = kits.filter(k => k.team && k.role === "player" && k.lab.length >= 3).map(k => ({ team: k.team as string, lab: k.lab }));
  const colours = new Map([...tracks].map(([k, s]) => [k, colour(s)]));
  const isOutfieldKit = (key: number) => teamOf(colours.get(key) ?? null, outfieldKits) !== null;

  // Your labels, through each sample's follow-cam link.
  const byFollow = new Map(labels.filter(l => l.role).map(l => [l.track_id, l]));
  const forced = new Map<number, { end: GoalEnd; team: Team | null; n: number }>(), notKeeper = new Set<number>();
  for (const [key, s] of tracks) {
    let linked = 0, others = 0;
    const keeping = new Map<Team | null, number>();
    for (const p of s) {
      if (p.follow === null) continue;
      linked += 1;
      const lab = byFollow.get(p.follow);
      if (!lab) continue;
      if (lab.role === "goalkeeper") keeping.set(lab.team, (keeping.get(lab.team) ?? 0) + 1); else others += 1;
    }
    const best = [...keeping].sort((a, b) => b[1] - a[1])[0];
    if (best && best[1] >= LABEL_MIN && best[1] >= LABEL_SHARE * linked) forced.set(key, { end: endOf(s, size), team: best[0], n: best[1] });
    else if (linked && others > VETO_SHARE * linked) notKeeper.add(key);
  }
  // One team keeps one goal: a team labelled at both ends keeps the end with more labels.
  const labelledAt = new Map<string, number>();
  for (const f of forced.values()) if (f.team) labelledAt.set(`${f.team}|${f.end}`, (labelledAt.get(`${f.team}|${f.end}`) ?? 0) + f.n);
  for (const [key, f] of [...forced]) {
    const other = f.end === "low" ? "high" : "low";
    if (f.team && (labelledAt.get(`${f.team}|${other}`) ?? 0) > labelledAt.get(`${f.team}|${f.end}`)!) forced.delete(key);
  }
  const owner = new Set([...forced.keys(), ...notKeeper]);
  const scored = scoredTracks(tracks, size);

  // Best evidence first: labelled samples (weighted) plus samples in the goal area.
  const ordered: { score: number; key: number; end: GoalEnd }[] = [];
  for (const [key, f] of forced) ordered.push({ score: LABEL_WEIGHT * f.n + areaShare(tracks.get(key)!, size, f.end) * tracks.get(key)!.length, key, end: f.end });
  for (const [key, { end, share }] of scored) {
    if (owner.has(key)) continue;
    const [a, b] = spanOf(tracks.get(key)!);
    if (b - a < MIN_S || share < ZONE_SHARE || isOutfieldKit(key)) continue;
    ordered.push({ score: share * tracks.get(key)!.length, key, end });
  }
  ordered.sort((a, b) => b.score - a.score || a.key - b.key);
  const chosen: Record<GoalEnd, { key: number; span: [number, number] }[]> = { low: [], high: [] };
  for (const { key, end } of ordered) {
    const span = spanOf(tracks.get(key)!);
    if (chosen[end].some(o => overlap(span, o.span) > OVERLAP_S)) continue;
    chosen[end].push({ key, span });
  }

  // Pieces the tracker split off a keeper: short, nearly all in that area, the keeper's colour.
  for (const end of ["low", "high"] as const) {
    const looks = chosen[end].map(c => colours.get(c.key)).filter((c): c is number[] => !!c);
    if (!looks.length) continue;
    const look = [0, 1, 2].map(i => median(looks.map(l => l[i])));
    const pieces: { share: number; start: number; key: number }[] = [];
    for (const [key, { end: e, share }] of scored) {
      if (e !== end || owner.has(key) || chosen[end].some(c => c.key === key)) continue;
      const [a, b] = spanOf(tracks.get(key)!), c = colours.get(key) ?? null;
      if (b - a < PIECE_S || share < PIECE_SHARE || !c || isOutfieldKit(key) || teamOf(c, [{ team: "keeper", lab: look }]) === null) continue;
      pieces.push({ share, start: a, key });
    }
    pieces.sort((p, q) => q.share - p.share || p.start - q.start || p.key - q.key);
    for (const { key } of pieces) {
      const span = spanOf(tracks.get(key)!);
      if (chosen[end].some(o => overlap(span, o.span) > OVERLAP_S)) continue;
      chosen[end].push({ key, span });
    }
  }

  // Teams: your label; else the other team of the other goal's label; else who defends that goal.
  const ends = (["low", "high"] as const).filter(e => chosen[e].length);
  const endTeam: Partial<Record<GoalEnd, Team | null>> = {};
  for (const end of ends) {
    const named = chosen[end].map(c => forced.get(c.key)?.team).filter((t): t is Team => !!t);
    if (named.length) endTeam[end] = [...new Set(named)].sort((a, b) => named.filter(t => t === b).length - named.filter(t => t === a).length)[0];
  }
  for (const [end, other] of [["low", "high"], ["high", "low"]] as const) {
    const known = endTeam[other];
    if (chosen[end].length && !(end in endTeam) && known) endTeam[end] = OTHER[known];
  }
  if (ends.some(e => !endTeam[e])) {
    const keeperKeys = new Set(ends.flatMap(e => chosen[e].map(c => c.key)));
    const outfield = new Map<number, string>();
    for (const key of tracks.keys()) {
      if (keeperKeys.has(key)) continue;
      const team = teamOf(colours.get(key) ?? null, outfieldKits);
      if (team) outfield.set(key, team);
    }
    const vote = defending(tracks, outfield);
    for (const end of ends) if (!endTeam[end]) endTeam[end] = (vote[end] as Team | undefined) ?? null;
  }

  const out = new Map<number, PitchKeeper>();
  for (const end of ends) for (const c of chosen[end]) out.set(c.key, { end, team: endTeam[end] ?? null });
  return out;
}

export type PitchBasis = "follow" | "earlier" | "kit" | "keeper" | null;
export type PitchSeen = { info?: Assignment; basis: PitchBasis };

/** What the whole-pitch view shows for a track at a moment, given what the follow-cam or kit said
 * (`seen`). Your own label wins. A keeper shows as the goalkeeper of the team defending that goal.
 * While both goals have their keeper on the pitch nobody else is a goalkeeper: a third "keeper"
 * from kit or look-alike is shown with no team. */
export function keeperView(found: Map<number, PitchKeeper>, people: PitchPerson[]): (id: number, t: number, seen: PitchSeen) => PitchSeen {
  const spans: Record<GoalEnd, [number, number][]> = { low: [], high: [] };
  for (const p of people) {
    const k = found.get(p.id);
    if (k && p.samples.length) spans[k.end].push([p.samples[0].t - 0.5, p.samples[p.samples.length - 1].t + 0.5]);
  }
  const bothKept = (t: number) => (["low", "high"] as const).every(e => spans[e].some(([a, b]) => a <= t && t <= b));
  return (id, t, seen) => {
    if (seen.info?.source === "you") return seen;
    const k = found.get(id);
    if (k) return { info: { team: k.team ?? (seen.info?.role === "goalkeeper" ? seen.info.team : null), role: "goalkeeper", source: "model", confidence: 0.8 }, basis: "keeper" };
    if (seen.info?.role === "goalkeeper" && bothKept(t)) return { basis: null };
    return seen;
  };
}
