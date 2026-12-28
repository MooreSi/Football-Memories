import type { Assignment } from "./labTypes";

/* Owner, 28 December 2026: "fix the goalkeeper bug". Their keeper is known by where he stands, but at moments that is missing
 * he goes by his shirt, and one close to ours in colour made him ours just as the ball reached him. The other way round, a
 * player of ours can read as their keeper for a moment. So it is what he is for most of the time either side that counts. */
export const EITHER_SIDE_S = 3, STEP_S = 0.5;

/** Whether somebody is the other side's goalkeeper around a time, of the moments he was seen (`seenAt`). */
export function theirKeeper(track: number, t: number, teamAt: (track: number, t: number) => Pick<Assignment, "team" | "role"> | undefined, seenAt: (t: number) => boolean): boolean {
  let keeper = 0, seen = 0;
  for (let dt = -EITHER_SIDE_S; dt <= EITHER_SIDE_S; dt += STEP_S) {
    const is = seenAt(t + dt) ? teamAt(track, t + dt) : undefined;
    if (!is) continue;
    seen++;
    if (is.team === "opponent" && is.role === "goalkeeper") keeper++;
  }
  return keeper * 2 > seen;
}
