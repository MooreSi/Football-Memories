import type { AppScorer } from "../../lib/goals";
import { ENOUGH, type MatchPlayers } from "./matchPlayers";
import { railPlayers } from "./railPlayers";

/** Owner, 1 January 2027 ("for veo games it should populate the scorer from the app analytics"): our goals the app
 *  credits to a player, called as the rail calls him (name, else shirt, else the app's number). None when the app could
 *  not tell our players apart, the same bar as Player Stats. */
export function appScorers(found: Pick<MatchPlayers, "credits" | "share" | "tags" | "run" | "by"> | null | undefined, names: Record<string, string> = {}): AppScorer[] {
  if (!found || found.share < ENOUGH) return [];
  const label = new Map(railPlayers(found, [], names).map((p) => [p.player, p.label]));
  return found.credits.lines.flatMap((l) => l.goals.map((g) => ({ time_s: g.time_s, name: label.get(l.player) ?? `Shirt ${l.player}` })))
    .sort((a, b) => a.time_s - b.time_s);
}
