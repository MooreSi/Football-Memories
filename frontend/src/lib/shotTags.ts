import type { HudlMoment } from "../api/hudl";

// Spec 1030, owner report 2026-12-03 (saves looked low). Measured on the 91 cached matches that
// tag shots on target: the tag is 25 s, the shot 20 s in, but 68 of the opposition's 901 run
// more than 1 s longer (up to 39 s). In 34 of the 35 of those touching a goal the goal tag starts
// at their tail (length - 25 s in), never at their start, and the keeper is tagged at their start
// as at a save (17 of 35; a save 55%, a goal 25%): such a tag holds a first shot at its usual
// point and a last at its end. Lengths over the usual run on from 0.1 s; under a second over is
// one shot pressed twice. Saves (goals.ts) and the On target row (matchProfile.ts) both read it.
// CHANCE tags too (the Chances row): 873 of 10,371 cached run more than 1 s over the usual 25 s.
// The end of such a tag lines up with an ON TARGET or GOAL tag 35-82% of the time by length
// (an ordinary chance is on target 48%), and in the 6 matches where Hudl marks each player's
// finishing, 8 of 27 long chance tags hold two or three separate shots, 0 of 117 ordinary ones.
const SECOND_SHOT_S = 1;
// The usual length must be the outright most common, seen at least this often in the match.
const USUAL_MIN = 3;
// The shot is struck 5 s before an ON TARGET tag ends, as a goal tag's ball goes in.
const SHOT_LAG_S = 5;

/** The match's usual ON TARGET length in whole seconds, or null when none clearly leads. */
export function usualLength(tags: HudlMoment[]): number | null {
  const counts = new Map<number, number>();
  for (const m of tags) counts.set(Math.round(m.duration_s), (counts.get(Math.round(m.duration_s)) ?? 0) + 1);
  const [first, second] = [...counts].sort((a, b) => b[1] - a[1]);
  return first && first[1] >= USUAL_MIN && first[1] !== second?.[1] ? first[0] : null;
}

/** When each shot in an ON TARGET tag was struck: one, or a first and a last in a long tag. */
export function shotsIn(m: HudlMoment, usual: number | null): number[] {
  const last = m.time_s + Math.max(0, m.duration_s - SHOT_LAG_S);
  if (usual === null || m.duration_s <= usual + SECOND_SHOT_S) return [last];
  return [m.time_s + Math.max(0, usual - SHOT_LAG_S), last];
}
