import type { AnalyticsType } from "../components/videoLab/analyticsTags";
import type { Team } from "../components/videoLab/labTypes";

/* Spec 1420: how many of a match's shots were on target, where nothing the app reads can see it. What
 * follows a shot says something: a goal was on target, a goal kick mostly means it was not. The shares
 * are from 3,675 chances of 96 matches Hudl tagged with both CHANCE and ON TARGET, by the first restart
 * within 30 s. Each match counted with the shares of the other 95: off by 1.6 a team on average (a team
 * has about 10), within 2 for 77%, neither high nor low overall. It is a count, not a finding about any
 * one shot, so nothing lists, plays or calls these a save. */
const SHARE = { corner: 0.53, goal_kick: 0.14, other: 0.51 };
const RESTARTS = new Set<AnalyticsType>(["corner", "goal_kick", "throw", "free_kick", "kick_off"]);
const NEXT_S = 30;
/** A shot this near a goal of its team is the goal's own. */
export const GOAL_BEFORE_S = 10, GOAL_AFTER_S = 3;
const ESTIMATE = "-on-target-estimate";

type Tag = { id: string; type: AnalyticsType | null; team: Team | null; time_s: number; end_s: number; evidence: string };

/** The tags with one "on target" added for each shot the estimate counts: every goal, and the shots
 *  likeliest to have been on target up to the number expected. */
export function withEstimatedOnTarget<T extends Tag>(tags: T[]): T[] {
  const added = (t: T): T => ({ ...t, id: `${t.id}${ESTIMATE}`, type: "on_target", end_s: t.time_s, evidence: "Estimated from what followed the shot" });
  const restarts = tags.filter(t => t.type && RESTARTS.has(t.type)).sort((a, b) => a.time_s - b.time_s);
  return [...tags, ...(["own", "opponent"] as const).flatMap(team => {
    const goals = tags.filter(t => t.type === "goal" && t.team === team);
    const shots = tags.filter(t => t.type === "shot" && t.team === team && !goals.some(g => t.time_s >= g.time_s - GOAL_BEFORE_S && t.time_s <= g.time_s + GOAL_AFTER_S))
      .map(shot => {
        const next = restarts.find(r => r.time_s > shot.time_s && r.time_s <= shot.time_s + NEXT_S);
        const kind = next?.type === "goal_kick" ? "goal_kick" : next?.type === "corner" && next.team === team ? "corner" : "other";
        return { shot, share: SHARE[kind] };
      });
    const expected = Math.round(shots.reduce((n, s) => n + s.share, 0));
    return [...goals, ...shots.sort((a, b) => b.share - a.share || a.shot.time_s - b.shot.time_s).slice(0, expected).map(s => s.shot)].map(added);
  })];
}

export const isOnTargetEstimate = (m: { id: string }): boolean => m.id.endsWith(ESTIMATE);
/** Whether a match's on-target figure is this estimate (its pages say so). */
export const estimatesOnTarget = (moments: { id: string }[] | undefined | null): boolean => (moments ?? []).some(isOnTargetEstimate);
/** The figure's name where it is one. */
export const ON_TARGET_ESTIMATED = "On target (estimate)";
