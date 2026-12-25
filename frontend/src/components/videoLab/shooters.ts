import type { AnalyticsTag } from "./analyticsTags";
import type { PitchPoint } from "./livePitch";
import type { Assignment } from "./labTypes";

/* Spec 1630 (owner, 25 December 2026: "also add in shots, shots on target, goals"): the match moments model
 * says a team shot, never who. The shooter is the last of ours on the ball in the second and a half before.
 * On 37 shots of the six matches read by eye first, it named the right player 30 times, somebody else 4
 * times and nobody 3 times; of rules that also looked after the shot, or for the kick itself, none did better. */
const BEFORE_S = 1.5, REACH_M = 2.5;
/** One of theirs this much nearer has the ball instead. */
const NEARER_M = 0.7;
const HOLD_S = 0.4, GAP_S = 1.5;

type Play = { paths: Map<number, PitchPoint[]>; ball: PitchPoint[]; teamAt: (track: number, t: number) => Pick<Assignment, "team"> | undefined };

/** The first place in a time-ordered list at or after a time. */
function from(list: PitchPoint[], t: number): number {
  let lo = 0, hi = list.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (list[mid].time_s < t) lo = mid + 1; else hi = mid; }
  return lo;
}
function placeAt(path: PitchPoint[], t: number): [number, number] | null {
  const i = from(path, t), a = path[i - 1], b = path[i];
  if (a && b && b.time_s - a.time_s <= GAP_S) { const f = (t - a.time_s) / (b.time_s - a.time_s); return [a.x + f * (b.x - a.x), a.y + f * (b.y - a.y)]; }
  const near = a && t - a.time_s <= HOLD_S ? a : b && b.time_s - t <= HOLD_S ? b : null;
  return near && [near.x, near.y];
}

function shooter(t: number, { paths, ball, teamAt }: Play): number | null {
  for (let i = from(ball, t) - 1; i >= 0 && ball[i].time_s >= t - BEFORE_S; i--) {
    const b = ball[i];
    let ours = Infinity, theirs = Infinity, who: number | null = null;
    for (const [track, path] of paths) {
      const at = placeAt(path, b.time_s), d = at ? Math.hypot(at[0] - b.x, at[1] - b.y) : Infinity;
      if (d > REACH_M + NEARER_M) continue;
      const team = teamAt(track, b.time_s)?.team;
      if (team === "own" && d < ours) { ours = d; who = track; } else if (team === "opponent") theirs = Math.min(theirs, d);
    }
    if (who !== null && ours <= REACH_M && ours <= theirs + NEARER_M) return who;
  }
  return null;
}

/** The tags with our shots' shooters filled in, as follow-cam tracks. */
export const withShooters = (tags: AnalyticsTag[], play: Play | null): AnalyticsTag[] =>
  play ? tags.map(t => t.type === "shot" && t.team === "own" && typeof t.track_id !== "number" ? { ...t, track_id: shooter(t.time_s, play) } : t) : tags;
