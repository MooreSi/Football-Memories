import type { Team } from "./labTypes";
import type { Picture } from "./passJudge";
import { judge, type Net } from "./refereeModel";

/* App spec 2630: passes found in the picture, for the ones the pitch map misses.
 *
 * The pitch map places people a metre or two out and checks who has the ball five times a second, so it misses most
 * passes: read blind on 1,600 film cards of eight matches, it found about a third of our completed passes. Here the ball
 * is where the video shows it and the person with it is the one whose feet it is at, in their box. A time somebody has it
 * is a run of ball sightings at their feet; a possible pass is one run to the next of somebody else, up to three seconds and
 * three people later. Trained weights (research possession-2620, linker2.py and train.py) judge which of those are passes.
 * Held out by match, the live rule with these added found 135 film passes where it found 114, the same share right, and
 * named the passer right on 125 where it named 106. Nothing here is a guess at who somebody is: the team is the app's own
 * for that person then, and a run of someone not playing has no team. */

/** What is measured of a possible pass, in this order; the weights refuse any other. */
export const LINK_FEATURES = ["gap", "n_a", "n_b", "d_a", "d_b", "second_a", "second_b", "size_a", "size_b", "moved_h", "n_mid", "mid_max",
  "mid_team", "seen_between", "team_same", "team_a_share", "team_b_share", "speed_a_h", "speed_b_h", "speed_mid_h", "stopped"] as const;
export type LinkModel = { nets: Net[]; features: readonly string[]; cut: number };
/** A possible pass: `team` only when both ends are one team's players. */
export type LinkCandidate = { team: Team | null; time_s: number; end_s: number; track_id: number; to_track_id: number; x: number[] };
export type Linked = LinkCandidate & { team: Team; score: number };

/** Boxes and the ball are measured in pixels of a 1920 by 1080 picture, as the weights were trained. */
const W = 1920, H = 1080;
/** The ball is at somebody's feet this near them, in heights of their box. */
const FEET = 1.2;
/** People further than this from the ball are not looked at. */
const NEAR = 3;
const MAX_S = 3, MAX_MID = 3, RUN_GAP = 0.5, SIGHTINGS_PER_S = 7.5;

type Sample = { t: number; x: number; y: number; stopped: boolean; at?: { tr: number; d: number; second: number; h: number; team: Team | null; size: number } };
type Run = { tr: number; t0: number; t1: number; first: Sample; last: Sample; n: number; teams: Map<Team | null, number> };

/** The team a run belongs to: the one seen most, the first seen on a tie. */
function teamOf(r: Run): Team | null {
  let best: Team | null = null, most = -1;
  for (const [k, v] of r.teams) if (v > most) { best = k; most = v; }
  return best;
}

function sightings(pic: Picture, team: (track: number, t: number) => Team | null, stopped: (t: number) => boolean): Sample[] {
  const out: Sample[] = [];
  for (const b of pic.ball) {
    if (b.held || b.carried || b.whole) continue;
    const t = b.time_s, bx = b.x * W, by = b.y * H;
    const people: { tr: number; d: number; h: number }[] = [];
    for (const o of pic.boxesNear?.(t) ?? pic.boxesAt(t) ?? []) {
      const q = o.image_box;
      if (!q || q.length !== 4) continue;
      const h = Math.max((q[3] - q[1]) * H, 8), d = Math.hypot(bx - ((q[0] + q[2]) / 2) * W, by - q[3] * H) / h;
      if (d <= NEAR) people.push({ tr: o.track_id, d, h });
    }
    people.sort((p, q) => p.d - q.d);
    const s: Sample = { t, x: bx, y: by, stopped: stopped(t) };
    const p = people[0];
    if (p && p.d < FEET) s.at = { tr: p.tr, d: p.d, second: people[1]?.d ?? NEAR, h: p.h, team: team(p.tr, t), size: b.r ? (b.r * W * 2) / (0.15 * p.h) : 1 };
    out.push(s);
  }
  return out;
}

function runs(S: Sample[]): Run[] {
  const R: Run[] = [];
  for (const s of S) {
    if (!s.at) continue;
    const r = R[R.length - 1];
    if (r && r.tr === s.at.tr && s.t - r.t1 <= RUN_GAP) { r.t1 = s.t; r.last = s; r.n++; r.teams.set(s.at.team, (r.teams.get(s.at.team) ?? 0) + 1); }
    else R.push({ tr: s.at.tr, t0: s.t, t1: s.t, first: s, last: s, n: 1, teams: new Map([[s.at.team, 1]]) });
  }
  return R;
}

/** How fast the ball moves in the picture around a moment, pixels a second. */
function speed(S: Sample[], t: number): number {
  const a = S.filter(s => s.t >= t - 0.4 && s.t <= t + 0.4);
  if (a.length < 2) return 0;
  const f = a[0], l = a[a.length - 1];
  return Math.hypot(l.x - f.x, l.y - f.y) / Math.max(l.t - f.t, 1e-3);
}

/** Every possible pass in the picture, measured. `team` is the app's team for a person at a moment, null if not playing. */
export function linkCandidates(pic: Picture, team: (track: number, t: number) => Team | null, stopped: (t: number) => boolean): LinkCandidate[] {
  const S = sightings(pic, team, stopped), R = runs(S), out: LinkCandidate[] = [];
  for (let i = 0; i < R.length; i++) {
    const a = R[i], ta = teamOf(a), aAt = a.last.at!;
    for (let k = i + 1; k < Math.min(R.length, i + 2 + MAX_MID); k++) {
      const b = R[k];
      if (b.t0 - a.t1 > MAX_S || b.tr === a.tr) break;
      const tb = teamOf(b), bAt = b.first.at!, mid = R.slice(i + 1, k), h = (aAt.h + bAt.h) / 2, gap = b.t0 - a.t1;
      const between = S.filter(s => s.t > a.t1 && s.t < b.t0).length;
      const x = [gap, Math.min(a.n, 20), Math.min(b.n, 20), aAt.d, bAt.d, Math.min(aAt.second, 3), Math.min(bAt.second, 3), Math.min(aAt.size, 4), Math.min(bAt.size, 4),
        Math.min(Math.hypot(b.first.x - a.last.x, b.first.y - a.last.y) / h, 20), mid.length, Math.min(Math.max(0, ...mid.map(m => m.n)), 20),
        mid.filter(m => ta !== null && teamOf(m) === ta).length, between / Math.max(gap * SIGHTINGS_PER_S, 1), ta !== null && ta === tb ? 1 : 0,
        ta !== null ? (a.teams.get(ta) ?? 0) / a.n : 0, tb !== null ? (b.teams.get(tb) ?? 0) / b.n : 0,
        Math.min(speed(S, a.t1) / h, 30), Math.min(speed(S, b.t0) / h, 30), Math.min(speed(S, (a.t1 + b.t0) / 2) / h, 30), a.last.stopped || b.first.stopped ? 1 : 0];
      out.push({ team: ta !== null && ta === tb ? ta : null, time_s: a.t1, end_s: b.t0, track_id: a.tr, to_track_id: b.tr, x });
    }
  }
  return out;
}

/** The candidates the weights call passes, best first: each time somebody had the ball gives one pass and takes one. */
export function linkedPasses(model: LinkModel, cands: LinkCandidate[]): Linked[] {
  if (model.features.length !== LINK_FEATURES.length || model.features.some((f, i) => f !== LINK_FEATURES[i]))
    throw new Error("link weights were trained on other measures");
  const scored = cands.map(c => ({ ...c, score: judge(model.nets, c.x) })).sort((p, q) => q.score - p.score);
  const from = new Set<string>(), to = new Set<string>(), out: Linked[] = [];
  for (const c of scored) {
    if (c.score <= model.cut) break;
    const ka = `${c.track_id}@${c.time_s.toFixed(2)}`, kb = `${c.to_track_id}@${c.end_s.toFixed(2)}`;
    if (from.has(ka) || to.has(kb)) continue;
    from.add(ka); to.add(kb);
    if (c.team !== null) out.push(c as Linked);
  }
  return out;
}

/** A restart is its own moment (corner, throw-in, free kick, goal kick, kick-off), and the ball is dead while play is
 *  stopped: a pass starting then, or within this many seconds after play restarts, is no pass. */
const RESTART_S = 1;
export function atRestart(stops: readonly { start: number; end: number }[], t: number): boolean {
  return stops.some(s => (t >= s.start && t < s.end) || (t >= s.end && t - s.end <= RESTART_S));
}
