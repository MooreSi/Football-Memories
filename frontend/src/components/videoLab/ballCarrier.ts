/**
 * The ball stays with the player who has it (spec 1080).
 *
 * The commonest reason the lab shows no ball is that it is hidden: at a player's feet among
 * other players, under a body in low sun, in a keeper's hands. The detector cannot see it, but
 * the lab can still see the player. Research on football tracking does this the other way round
 * from our analytics (which read possession from the ball): when the ball is unseen, who had it
 * says where it is (tracking-research.md, 4 December 2026).
 *
 * Between two sightings on the ball path:
 * - the same person beside the ball at both ends: the ball rides at that person's feet;
 * - someone beside it only where it was last seen (or different people at the two ends): it stays
 *   with them, then travels in a straight line over the last part of the gap (a pass the camera
 *   missed);
 * - someone beside it only where it is seen again: a straight line to them, then at their feet;
 * - nobody beside it: the path is left exactly as it was.
 * Carrying stops where the person drops out of the samples.
 *
 * Spec 2660: with a reach, the ball is carried only that close in time to a real sighting. On 360
 * frames read by eye the carried ball was right 21 times and wrong 82; most of the wrong ones were a
 * second or more from a sighting, where the player had long since passed it on. The Lab passes
 * CARRY_REACH_S: the ball drawn in the wrong place fell from 22.7% of match time to 14.5%, drawn
 * right stayed at 69%, and passes found on film did not change.
 */
import type { BallPoint } from "./ball";

/** A sampled person: track and box (fractions of the picture: left, top, right, feet). */
export type CarrierRow = { track_id: number; time_s: number; image_box?: number[] };

const MIN_GAP_S = 0.4; // shorter gaps already draw as a straight line between two near sightings
const MAX_GAP_S = 8;   // longer: the ball may have gone out of play
const GLIDE_S = 1;     // the straight part of a gap where the ball changes hands unseen
const NEAR_S = 0.4;    // people sampled this close to a sighting are "there" at it
const LOST_S = 0.6;    // a person missing from the samples this long: stop carrying
const REACH = 0.7;     // beside a person: within this many of their heights from their feet
const EPS = 1e-6;
/** Spec 2660: how long either side of a real sighting the Lab carries an unseen ball with a player. */
export const CARRY_REACH_S = 0.5;

type Feet = { track: number; t: number; x: number; y: number; h: number };

export function carryBall(path: BallPoint[], rows: CarrierRow[], aspect: number, reachS = Infinity): BallPoint[] {
  if (path.length < 2 || !rows.length) return path;
  const byTrack = new Map<number, Feet[]>(), byTime = new Map<number, Feet[]>();
  for (const r of rows) {
    const b = r.image_box;
    if (b?.length !== 4 || !b.every(Number.isFinite) || b[3] <= b[1]) continue;
    const f = { track: r.track_id, t: r.time_s, x: (b[0] + b[2]) / 2, y: b[3], h: b[3] - b[1] };
    (byTrack.get(f.track) ?? byTrack.set(f.track, []).get(f.track)!).push(f);
    (byTime.get(f.t) ?? byTime.set(f.t, []).get(f.t)!).push(f);
  }
  byTrack.forEach(list => list.sort((a, b) => a.t - b.t));
  const times = [...byTime.keys()].sort((a, b) => a - b);

  const beside = (p: BallPoint): Feet | null => {
    let best: Feet | null = null, bestD = Infinity;
    for (const t of nearTimes(times, p.time_s)) for (const f of byTime.get(t)!) {
      const d = Math.hypot((p.x - f.x) * aspect, p.y - f.y);
      if (d <= REACH * f.h && d < bestD) { best = f; bestD = d; }
    }
    return best;
  };
  /** The track's samples strictly inside (from, to), walking from one end until it drops out. */
  const ride = (track: number, from: number, to: number, fromStart: boolean): Feet[] => {
    const inside = (byTrack.get(track) ?? []).filter(f => f.t > from + EPS && f.t < to - EPS);
    const out: Feet[] = [];
    let last = fromStart ? from : to;
    for (const f of fromStart ? inside : [...inside].reverse()) {
      if (Math.abs(f.t - last) > LOST_S) break;
      out.push(f); last = f.t;
    }
    return fromStart ? out : out.reverse();
  };

  const result: BallPoint[] = [path[0]];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], gap = b.time_s - a.time_s;
    if (gap >= MIN_GAP_S && gap <= MAX_GAP_S) {
      const ca = beside(a), cb = beside(b);
      const r = (t: number) => a.r + (b.r - a.r) * (t - a.time_s) / gap;
      const at = (f: Feet): BallPoint => ({ time_s: f.t, x: f.x, y: f.y, r: r(f.t), carried: true });
      const glide = Math.min(GLIDE_S, gap / 2);
      const nearA = (f: Feet) => f.t - a.time_s <= reachS + EPS, nearB = (f: Feet) => b.time_s - f.t <= reachS + EPS;
      if (ca && cb && ca.track === cb.track) result.push(...ride(ca.track, a.time_s, b.time_s, true).filter(f => nearA(f) || nearB(f)).map(at));
      else if (ca) result.push(...ride(ca.track, a.time_s, b.time_s - glide, true).filter(nearA).map(at));
      else if (cb) result.push(...ride(cb.track, a.time_s + glide, b.time_s, false).filter(nearB).map(at));
    }
    result.push(b);
  }
  return result;
}

/** The sampled times within NEAR_S of t, nearest first. */
function nearTimes(times: number[], t: number): number[] {
  let lo = 0, hi = times.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (times[mid] < t) lo = mid + 1; else hi = mid; }
  const out: number[] = [];
  for (let k = lo - 1; k >= 0 && t - times[k] <= NEAR_S; k--) out.push(times[k]);
  for (let k = lo; k < times.length && times[k] - t <= NEAR_S; k++) out.push(times[k]);
  return out.sort((x, y) => Math.abs(x - t) - Math.abs(y - t));
}
