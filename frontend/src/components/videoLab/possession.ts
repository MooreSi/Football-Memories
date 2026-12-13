import type { AnalyticsTag, AnalyticsType } from "./analyticsTags";
import type { Team } from "./labTypes";

/* Spec 1270: possession is a share of the match, not an event. It is counted the way tracking
 * providers count it (DFL/Bundesliga; Link and Hoernig, PLOS ONE 2017): a team holds the ball from
 * its first controlled touch until the other team's first controlled touch, so a pass in flight, a
 * loose ball or a 50-50 stays with the team that last had it, and nobody holds it while it is out of
 * play. analyticsTags.ts reads those spells; here they become each team's share of the time either
 * team held the ball. They are never called on the video or listed as moments, and nor are Hudl's
 * own possession tags on the video (owner, 13 Dec 2026). */

/** Analytics kinds that are statistics, not moments: summed beside the pitch, never shown as a call. */
const NOT_MOMENTS = new Set<AnalyticsType>(["possession", "contested_possession"]);
export const isMoment = (tag: { type: AnalyticsType | null }) => !tag.type || !NOT_MOMENTS.has(tag.type);

export type PossessionShare = { own: number; opponent: number; held_s: Record<Team, number> };

/** Each team's possession %, rounded, from every possession spell however short; null when neither
 *  team held the ball. */
export function possessionShare(tags: AnalyticsTag[]): PossessionShare | null {
  const held: Record<Team, number> = { own: 0, opponent: 0 };
  for (const t of tags) if (t.type === "possession" && t.team) held[t.team] += Math.max(0, t.end_s - t.time_s);
  const total = held.own + held.opponent;
  if (!(total > 0)) return null;
  const tidy = (s: number) => Math.round(s * 100) / 100;
  const own = Math.round((100 * held.own) / total);
  return { own, opponent: 100 - own, held_s: { own: tidy(held.own), opponent: tidy(held.opponent) } };
}
