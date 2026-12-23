import { likelySaved, type PlayEvent } from "./shotOutcomes";
import type { AnalyticsType } from "../components/videoLab/analyticsTags";
import type { Team } from "../components/videoLab/labTypes";

/* Spec 1420: how many of a match's shots were on target, where nothing the app reads can see it. What
 * follows a shot says something: a goal was on target, a goal kick mostly means it was not. The shares
 * are from 3,675 chances of 96 matches Hudl tagged with both CHANCE and ON TARGET, by the first restart
 * within 30 s. Each match counted with the shares of the other 95: off by 1.6 a team on average (a team
 * has about 10), within 2 for 77%, neither high nor low overall. It is a count, not a finding about any
 * one shot, so nothing lists or plays them. Spec 1450: the chances are shotOutcomes.ts's, which also
 * reads when the ball went out, and those that were not goals are the other keeper's estimated saves. */
const PLAY: Partial<Record<AnalyticsType, PlayEvent["kind"]>> = { shot: "shot", goal: "goal", corner: "corner", goal_kick: "goal_kick",
  throw: "restart", free_kick: "restart", kick_off: "restart", ball_out_of_play: "out" };
/** A shot this near a goal of its team is the goal's own. */
export { GOAL_AFTER_S, GOAL_BEFORE_S } from "./shotOutcomes";
export const ESTIMATE_SUFFIX = "-on-target-estimate";
/** Spec 1460: before the suffix, a shot counted as saved because the film was read. */
export const FILM_MARK = "-on-film";

type Tag = { id: string; type: AnalyticsType | null; team: Team | null; time_s: number; end_s: number; evidence: string; saved?: number };

/** The team's shots likeliest to have been saved, from the film where it was read, else from what followed. */
export function savedShots<T extends Tag>(tags: T[], team: Team): T[] {
  const events = tags.flatMap(tag => { const kind = tag.type && PLAY[tag.type]; return kind ? [{ kind, side: tag.team, time_s: tag.time_s, tag, ...(tag.saved === undefined ? {} : { saved: tag.saved }) }] : []; });
  return likelySaved(events, team).map(e => e.tag);
}
export const readOnFilm = (tags: { saved?: number }[]): boolean => tags.some(t => t.saved !== undefined);

/** The tags with one "on target" added for each shot the estimate counts: every goal, and the shots
 *  likeliest to have been on target up to the number expected. */
export function withEstimatedOnTarget<T extends Tag>(tags: T[]): T[] {
  const mark = readOnFilm(tags) ? FILM_MARK : "";
  const added = (t: T, film = ""): T => ({ ...t, id: `${t.id}${film}${ESTIMATE_SUFFIX}`, type: "on_target", end_s: t.time_s, evidence: "Estimated from what followed the shot" });
  return [...tags, ...(["own", "opponent"] as const).flatMap(team =>
    [...tags.filter(t => t.type === "goal" && t.team === team).map(t => added(t)), ...savedShots(tags, team).map(t => added(t, mark))])];
}

export const isOnTargetEstimate = (m: { id: string }): boolean => m.id.endsWith(ESTIMATE_SUFFIX);
/** Whether a match's on-target figure is this estimate (its pages say so). */
export const estimatesOnTarget = (moments: { id: string }[] | undefined | null): boolean => (moments ?? []).some(isOnTargetEstimate);
/** The figure's name where it is one. */
export const ON_TARGET_ESTIMATED = "On target (estimate)";
