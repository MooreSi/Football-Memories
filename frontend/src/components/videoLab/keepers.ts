import type { KitPrototype } from "./kits";
import type { Team, TrackLabel } from "./labTypes";
import type { PitchPerson, PitchSample } from "./veoPitch";

/* App spec 1260: at most two goalkeepers, one at each goal, found by where they stand.
 *
 * A keeper wears neither team's kit, so kit colour alone gives them no team or the wrong one.
 * Where they stand settles it: a keeper spends most of the game in their goal area (or is the last
 * person at that end) and only sometimes runs out, and there is one at each goal at any moment.
 * The worker's `match_keepers.py` has the same rule and constants but for what spec 1410 added here (LAST_*,
 * PLAY_SHARE, beforeGoal).
 *
 * Pitch metres as in pitch_tracks.json: x along the length from one goal line ("low" end at 0,
 * "high" at the length), y across the width. */

export type GoalEnd = "low" | "high";
export type PitchKeeper = { end: GoalEnd; team: Team | null };
type Size = { length_m: number; width_m: number };

const ZONE_DEPTH = 0.22, ZONE_HALF_WIDTH = 0.30, ZONE_BEHIND_M = 1.0, ZONE_SHARE = 0.70;
const REAR_CROWD = 6, SPREAD = 0.08, PAST_HALF = 0.05;
/** The last person back for this share of the time, in the goal area for this share, for this long: a
 * keeper whatever they wear (spec 1410). On 14 windows of 4 matches real keepers were last back 74 to
 * 100% of the time and no outfield player over 39%; keepers in black or maroon sat within reach of a
 * team's kit and were dropped for it. */
const LAST_BACK = 0.70, LAST_AREA = 0.50, LAST_S = 30;
const MIN_S = 20, PIECE_S = 3, PIECE_SHARE = 0.90, OVERLAP_S = 3;
const LABEL_SHARE = 0.05, LABEL_MIN = 9, VETO_SHARE = 0.50, LABEL_WEIGHT = 3;
const VOTE_MIN = 30, VOTE_SHARE = 0.60, BACK_SHARE = 0.55, TICK = 3;
/** Only someone inside the lines this share of the time votes on which goal a team defends: coats by the
 * touchline match a kit too (spec 1410). */
const PLAY_SHARE = 0.80;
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

const playing = (s: PitchSample[], size: Size) => s.filter(p => p.y >= 0 && p.y <= size.width_m && p.x >= 0 && p.x <= size.length_m).length / s.length;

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
export const spanOf = (s: PitchSample[]): [number, number] => [s[0].t, s[s.length - 1].t];
const overlap = (a: [number, number], b: [number, number]) => Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0]));
const std = (v: number[]) => { const m = v.reduce((a, b) => a + b, 0) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length); };

/** In front of a goal: within the goal area's half width of the middle and not behind either goal line.
 * Spec 1410: a spectator by the corner flag or behind the goal is nearer the line than the keeper. */
const beforeGoal = (p: PitchSample, size: Size) => Math.abs(p.y - size.width_m / 2) <= ZONE_HALF_WIDTH * size.width_m
  && p.x >= -ZONE_BEHIND_M && p.x <= size.length_m + ZONE_BEHIND_M;

/** Share of the moments (with REAR_CROWD people in front of the goals) each track was the last at each end. */
function rearmost(tracks: Map<number, PitchSample[]>, size: Size): Map<string, number> {
  const at = new Map<number, Map<number, number>>();
  for (const [key, s] of tracks) for (const p of s) {
    if (!beforeGoal(p, size)) continue;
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
function scoredTracks(tracks: Map<number, PitchSample[]>, size: Size): Map<number, { end: GoalEnd; share: number; last: boolean }> {
  const rear = rearmost(tracks, size), out = new Map<number, { end: GoalEnd; share: number; last: boolean }>();
  for (const [key, s] of tracks) {
    const end = endOf(s, size);
    if (pastHalf(s, size, end) > PAST_HALF) continue;
    let share = areaShare(s, size, end);
    if (s.filter(p => beforeGoal(p, size)).length >= ZONE_SHARE * s.length && std(s.map(p => p.x)) <= SPREAD * size.length_m) share = Math.max(share, rear.get(`${key}|${end}`) ?? 0);
    const back = rear.get(`${key}|${end}`) ?? 0, [from, to] = spanOf(s);
    const last = to - from >= LAST_S && back >= LAST_BACK && areaShare(s, size, end) >= LAST_AREA;
    out.set(key, { end, share: last ? Math.max(share, back) : share, last });
  }
  return out;
}

/** Who stands nearer each goal line, moment by moment, between two outfield teams. When the teams' average places do not settle it, whose
 * player is last back at each end does (spec 2150: right in all 41 parts of seven matches, where the averages left one part's keepers
 * without a team). Not in the worker's copy. */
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
  const votes = [0, 0], back = [0, 0];
  for (const here of at.values()) {
    if (names.some(n => (here.get(n)?.length ?? 0) < 2)) continue;
    const [a, b] = names.map(n => here.get(n)!.reduce((s, x) => s + x, 0) / here.get(n)!.length);
    if (a !== b) votes[a < b ? 0 : 1] += 1;
    const [p, q] = names.map(n => here.get(n)!), low = Math.min(...p) - Math.min(...q), high = Math.max(...p) - Math.max(...q);
    if (low) back[low < 0 ? 0 : 1] += 1;
    if (high) back[high < 0 ? 0 : 1] += 1;
  }
  const total = votes[0] + votes[1];
  if (total < VOTE_MIN) return {};
  let low = votes[0] >= votes[1] ? 0 : 1;
  if (votes[low] < VOTE_SHARE * total) {
    low = back[0] >= back[1] ? 0 : 1;
    if (back[low] < BACK_SHARE * (back[0] + back[1]) || back[low] < VOTE_MIN) return {};
  }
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
  for (const [key, { end, share, last }] of scored) {
    if (owner.has(key)) continue;
    const [a, b] = spanOf(tracks.get(key)!);
    if (b - a < MIN_S || share < ZONE_SHARE || (!last && isOutfieldKit(key))) continue;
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
    const outfield = new Map<number, string>(), inside = new Map<number, string>();
    for (const key of tracks.keys()) {
      if (keeperKeys.has(key)) continue;
      const team = teamOf(colours.get(key) ?? null, outfieldKits);
      if (!team) continue;
      outfield.set(key, team);
      if (playing(tracks.get(key)!, size) >= PLAY_SHARE) inside.set(key, team);
    }
    // Those inside the lines first; everyone in a kit when they do not settle it.
    const surest = defending(tracks, inside), vote = surest.low ? surest : defending(tracks, outfield);
    for (const end of ends) if (!endTeam[end]) endTeam[end] = (vote[end] as Team | undefined) ?? null;
  }

  const out = new Map<number, PitchKeeper>();
  for (const end of ends) for (const c of chosen[end]) out.set(c.key, { end, team: endTeam[end] ?? null });
  return out;
}
