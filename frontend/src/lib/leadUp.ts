import type { AppTag } from "./appMatch";
import { GOAL_AFTER_S, GOAL_BEFORE_S } from "./onTargetEstimate";

/* Spec 1870 (owner, 27 December 2026: "veo matches should also analyse assists and record these ... the same for ball
 * won and crosses and chances"). The pass before a shot is a chance made, and before a goal an assist, whether or not
 * the app knows who the players are: the match has them, and playerCredits.ts says whose they were when it can. */

/** The longest from a pass arriving to the shot it made. */
export const LEAD_UP_S = 6;
const PASSES = new Set<AppTag["type"]>(["pass", "cross"]);
/** What ends a move: the other team's ball, play stopping, or an earlier shot. */
const ENDS = new Set<AppTag["type"]>(["throw", "goal_kick", "corner", "free_kick", "kick_off", "penalty", "ball_out_of_play", "foul", "goal", "shot", "ball_won"]);

/** The shot a goal was: the nearest of these around it. */
export const shotOf = <T extends { time_s: number }>(goal: { time_s: number }, shots: T[]): T | undefined => shots.filter(s => s.time_s >= goal.time_s - GOAL_BEFORE_S && s.time_s <= goal.time_s + GOAL_AFTER_S)
  .sort((a, b) => Math.abs(a.time_s - goal.time_s) - Math.abs(b.time_s - goal.time_s))[0];

/** The shot itself, read as a pass from whoever shot to somebody the ball ran on to. */
const isShot = (pass: AppTag, shot: AppTag) => PASSES.has(pass.type) && typeof shot.track_id === "number" && pass.job_id === shot.job_id && pass.track_id === shot.track_id && pass.end_s > shot.time_s;

/** A shot, the pass that led to it, and whether it was a goal. */
export type LeadUp = { pass: AppTag; shot: AppTag; goal: boolean };

/** Every shot with a pass that led to it, one for each pass (the goal it led to first). */
export function leadUps(tags: AppTag[]): LeadUp[] {
  const play = tags.filter(t => PASSES.has(t.type) || ENDS.has(t.type)).sort((a, b) => a.time_s - b.time_s);
  const goalOf = new Set<AppTag>(), attempts = play.filter(t => t.type === "shot" && t.team);
  for (const goal of play) if (goal.type === "goal" && goal.team) {
    const shot = shotOf(goal, attempts.filter(s => s.team === goal.team && !goalOf.has(s)));
    if (!shot) attempts.push(goal);
    goalOf.add(shot ?? goal);
  }
  const found = new Map<AppTag, LeadUp>();
  for (const shot of attempts) {
    // The last thing before it was that team's pass: nobody else's touch and no stop between.
    const last = play.filter(t => t.time_s < shot.time_s && !isShot(t, shot)).at(-1);
    if (!last || !PASSES.has(last.type) || last.team !== shot.team || shot.time_s - last.end_s > LEAD_UP_S) continue;
    // A cross met by a team-mate is listed as a pass as well: one ball, and the one that knows who met it.
    const pass = play.find(t => PASSES.has(t.type) && t.team === last.team && t.time_s === last.time_s && typeof t.to_track_id === "number") ?? last;
    if (!found.has(pass) || (goalOf.has(shot) && !found.get(pass)!.goal)) found.set(pass, { pass, shot, goal: goalOf.has(shot) });
  }
  return [...found.values()];
}

/** The ids the moments of a lead-up are listed under. */
export const chanceId = (pass: AppTag): string => `${pass.id}-chance-made`;
export const assistId = (pass: AppTag): string => `${pass.id}-assist`;

/** The match's analytics with its chances made and assists beside them, in time order. */
export function withLeadUp(tags: AppTag[]): AppTag[] {
  const added = leadUps(tags).flatMap(({ pass, goal }): AppTag[] => [
    ...(goal ? [{ ...pass, id: assistId(pass), type: "assist" as const, evidence: "The pass before a goal, unconfirmed" }] : []),
    { ...pass, id: chanceId(pass), type: "chance_made", evidence: "The pass before a shot, unconfirmed" }]);
  return added.length ? [...tags, ...added].sort((a, b) => a.time_s - b.time_s) : tags;
}
