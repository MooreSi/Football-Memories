import type { TrialMatch } from "../api/analysedMatches";
import { listedMoments, type AppTag } from "./appMatch";

/* Spec 1850 (owner request 27 December 2026): the moments the app's own analysis found in a Veo match, as footage for
 * a highlight reel. Their times are Veo's, so the helper cuts them from the same Veo match. */

export type Footage = { id: string; category: string; time_s: number; duration_s: number };

const GOALS = new Set<AppTag["type"]>(["goal", "shot", "on_target", "chance", "save", "penalty"]);

/** An analytic marks an instant (or the time a pass took): a clip starts with the build-up and ends once it is over. */
export function clipOf(tag: Pick<AppTag, "type" | "time_s" | "end_s">): { time_s: number; duration_s: number } {
  const [before, after] = GOALS.has(tag.type) ? [8, 5] : [3, 4];
  const from = Math.max(0, tag.time_s - before);
  return { time_s: Math.round(from * 1000) / 1000, duration_s: Math.round((Math.max(tag.time_s, tag.end_s) + after - from) * 1000) / 1000 };
}

/** Every moment the library lists for the match, and the keepers' saves read on film. */
export function trialFootage(trial: TrialMatch): Footage[] {
  const tags = new Map(trial.analytics.map(t => [t.id, t]));
  const listed = listedMoments(trial.moments).flatMap(m => { const tag = tags.get(m.id); return tag ? [{ id: m.id, category: m.category, ...clipOf(tag) }] : []; });
  const seen = new Set(listed.map(m => m.id)), club = trial.team ?? "Us";
  const saves = trial.analytics.filter(t => t.type === "save" && t.team && !seen.has(t.id)).map(t => ({ id: t.id, category: `${t.team === "own" ? club : "OPP"} SAVE`, ...clipOf(t) }));
  return [...listed, ...saves].sort((a, b) => a.time_s - b.time_s);
}

/** A Hudl match the app analysed has no Veo video to cut from. */
export const fromVeo = (trial: TrialMatch): boolean => trial.record.match.provider !== "hudl";
