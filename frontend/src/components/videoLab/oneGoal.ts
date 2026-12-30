import type { AnalyticsTag } from "./analyticsTags";
import type { ClubRestarts } from "./goalRestart";
import type { Team } from "./labTypes";

/* Spec 2280 (owner, 30 December 2026: "ensure double counting goals doesn't occur as this messes up the stats"): a goal
 * is counted once. Two parts of a match overlap by 12 s and can both see one goal, at times up to 4.3 s apart and even
 * for different teams (measured on 172 goals, each cut in two at every place round it). Real goals are never that close:
 * the ball must come back to the centre spot. In 57 of the owner's Veo matches, 416 goals, the closest two were 18 s
 * apart, and 16.7 s as the app read them. So two goals within ONE_GOAL_S are one, whoever each was given to. */

export const ONE_GOAL_S = 12;
/** A club goal this close says whose it was (the same reach as goalSettled.ts). */
const CLUB_GOAL_S = 30;

type Goal = Pick<AnalyticsTag, "id" | "type" | "team" | "time_s">;
/** One goal seen more than once: what was seen, what was kept, and who decided. Kept with the match's player numbers,
 *  beside Veo's score, so that weights for whose goal it was can be trained once there are enough (spec 2280). */
export type JoinedGoal = { time_s: number; team: Team | null; by: "club" | "first"; agreed: boolean; seen: { id: string; time_s: number; team: Team | null }[] };

/** The tags with each goal once: the sighting that has the club's team, else the first. */
export function oneGoalEach<T extends Goal>(tags: T[], club: ClubRestarts | null, log?: (joined: JoinedGoal) => void): T[] {
  const groups: T[][] = [];
  for (const goal of tags.filter(t => t.type === "goal").sort((a, b) => a.time_s - b.time_s)) {
    const last = groups[groups.length - 1];
    if (last && goal.time_s - last[0].time_s < ONE_GOAL_S) last.push(goal); else groups.push([goal]);
  }
  const out = new Set<T>();
  for (const seen of groups.filter(g => g.length > 1)) {
    const near = (club?.goals ?? []).filter(c => c.team && Math.abs(c.time_s - seen[0].time_s) <= CLUB_GOAL_S)
      .sort((a, b) => Math.abs(a.time_s - seen[0].time_s) - Math.abs(b.time_s - seen[0].time_s))[0];
    const told = near && seen.find(g => g.team === near.team), kept = told ?? seen[0];
    for (const g of seen) if (g !== kept) out.add(g);
    log?.({ time_s: kept.time_s, team: kept.team, by: told ? "club" : "first", agreed: seen.every(g => g.team === seen[0].team), seen: seen.map(({ id, time_s, team }) => ({ id, time_s, team })) });
  }
  return out.size ? tags.filter(t => !out.has(t)) : tags;
}

/** When a goal is followed by another too soon to be a second one. Always empty after oneGoalEach: the check that it ran. */
export function doubledGoals(tags: Goal[]): number[] {
  const at = tags.filter(t => t.type === "goal").map(t => t.time_s).sort((a, b) => a - b);
  return at.filter((t, i) => i + 1 < at.length && at[i + 1] - t < ONE_GOAL_S);
}
