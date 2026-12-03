import type { BallPoint } from "./ball";

/**
 * Spec 970: the moments of a clip the ball path has no ball at, for the owner to mark the ball on.
 * A stretch counts when two sightings are a second and a half or more apart: the page draws no ball
 * across it, or carries the ball across unseen (ball.ts). Nothing is known about whether play was
 * live then; the owner confirms an empty frame where no ball is in sight.
 */
export const BATCH = 60;  // frames asked for at a time
const MIN_GAP_S = 1.5;    // ball.ts glides the ball across anything shorter
const EVERY_S = 1;        // moments within a stretch are this far apart

/** Moments (seconds) in the order they are worth labelling: within a stretch from its ends inward
 * (a ball just lost or about to be found is the likeliest to be in the picture), one from every
 * stretch before a second from any, shortest stretches first. */
export function missedBallMoments(path: BallPoint[]): number[] {
  const times = path.map(p => p.time_s).filter(t => Number.isFinite(t)).sort((a, b) => a - b);
  const stretches: { length: number; moments: number[] }[] = [];
  for (let i = 1; i < times.length; i++) {
    const from = times[i - 1], length = times[i] - from;
    if (length < MIN_GAP_S - 1e-9) continue;
    const count = Math.max(1, Math.floor(length / EVERY_S + 1e-9)), first = from + (length - (count - 1) * EVERY_S) / 2;
    const moments: number[] = [];
    for (let lo = 0, hi = count - 1; lo <= hi; lo++, hi--) for (const k of lo === hi ? [lo] : [lo, hi]) moments.push(Math.round((first + k * EVERY_S) * 1000) / 1000);
    stretches.push({ length, moments });
  }
  stretches.sort((a, b) => a.length - b.length); // stable: equal stretches stay in time order
  const out: number[] = [];
  for (let turn = 0; stretches.some(s => turn < s.moments.length); turn++) for (const s of stretches) if (turn < s.moments.length) out.push(s.moments[turn]);
  return out;
}

/** The batch after `sent` earlier ones, in time order. */
export function batchOf(moments: number[], sent: number): number[] {
  return moments.slice(sent * BATCH, (sent + 1) * BATCH).sort((a, b) => a - b);
}
