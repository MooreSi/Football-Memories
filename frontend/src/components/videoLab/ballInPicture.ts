import type { BallChains } from "./ballChains";
import type { Assignment, Observation } from "./labTypes";
import { EITHER_SIDE_S, theirKeeper } from "./theirKeeper";

/* Spec 1980 (owner, 28 December 2026: "improve the ball tracking so the remaining goals are right"): a ball in the air is
 * drawn on the pitch where the ground behind it is, metres from whoever is heading it, so nobody was on it. The ball was seen
 * all along: in the picture it is at his head. Here the ball is matched to people in the picture instead of on the pitch. */

/** The run's ball sightings and the boxes round people, both in fractions of the picture, and its size in pixels. */
export type Picture = { chains: BallChains | undefined; rows: Observation[]; frame: { w: number; h: number } };
type TeamAt = (track: number, t: number) => Pick<Assignment, "team" | "role"> | undefined;

/** A sighting less sure than this is as often a head or a sock. */
const SURE = 0.5;
/** Looked at from this long before the goal: the shot and the ball's flight. */
const BEFORE_S = 2.2;
/** In the person's own heights: how far to the side of him, over his head and under his feet the ball is still at him. */
const BESIDE = 0.35, OVER = 0.15, UNDER = 0.3;
/** Height off the ground counts this much beside distance to the side: of two people, the one with it at his feet has it. */
const HIGH = 0.5;
/** A box is drawn between two samples this far apart, and held this long past one. */
const GAP_S = 0.75, HOLD_S = 0.2;

function boxAt(list: Observation[], t: number): number[] | null {
  const i = list.findIndex(o => o.time_s >= t), b = list[i], a = i < 0 ? list[list.length - 1] : list[i - 1];
  if (a && b && b.time_s - a.time_s <= GAP_S) { const f = (t - a.time_s) / (b.time_s - a.time_s); return a.image_box!.map((v, k) => v + f * (b.image_box![k] - v)); }
  return (a && t - a.time_s <= HOLD_S ? a : b && b.time_s - t <= HOLD_S ? b : null)?.image_box ?? null;
}

/** The last of ours the ball was at in the picture by a goal, and when; one of theirs nearer it has it instead. */
export function lastAtBall(goalAt: number, { chains, rows, frame }: Picture, teamAt: TeamAt): { track: number; time_s: number } | null {
  const seen = (chains?.chains ?? []).flatMap(c => c.points).filter(p => p[0] >= goalAt - BEFORE_S && p[0] <= goalAt && p[5] >= SURE).sort((a, b) => b[0] - a[0] || b[5] - a[5]);
  if (!seen.length) return null;
  const people = new Map<number, Observation[]>();
  for (const o of rows) if (o.image_box?.length === 4 && o.time_s >= goalAt - BEFORE_S - EITHER_SIDE_S - GAP_S && o.time_s <= goalAt + EITHER_SIDE_S + GAP_S) people.set(o.track_id, [...people.get(o.track_id) ?? [], o]);
  for (const [t, u, v] of seen) {
    let ours = Infinity, theirs = Infinity, who: number | null = null;
    for (const [track, list] of people) {
      const box = boxAt(list, t);
      if (!box) continue;
      const [x0, y0, x1, y1] = box, h = y1 - y0, side = Math.abs(u - (x0 + x1) / 2) * frame.w / (h * frame.h), up = (y1 - v) / h;
      if (!(side <= BESIDE && up >= -UNDER && up <= 1 + OVER)) continue;
      const d = Math.hypot(side, HIGH * Math.max(0, up)), now = teamAt(track, t)?.team;
      const team = now === "own" && theirKeeper(track, t, teamAt, at => boxAt(list, at) !== null) ? "opponent" : now;
      if (team === "own" && d < ours) { ours = d; who = track; } else if (team === "opponent") theirs = Math.min(theirs, d);
    }
    if (who !== null && ours <= theirs) return { track: who, time_s: t };
  }
  return null;
}
