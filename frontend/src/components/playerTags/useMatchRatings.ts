import { useMemo } from "react";
import type { AnalysedRecord } from "../../api/analysedMatches";
import type { AppTag } from "../../lib/appMatch";
import type { Baselines } from "../../lib/matchRating";
import { matchRatings, type MatchRatings } from "../../lib/matchRatings";
import { NO_POSITIONS, useMatchPositions, useSavePositions } from "../../lib/matchPositions";
import { nameKey } from "../../lib/matchPlayerNames";
import type { Saved, Settled, Stretch } from "../../lib/playerPositions";
import type { MatchPlayers } from "../analysed/matchPlayers";
import { playersOf } from "../analysed/playerStats/stats";
import baselines from "../../lib/ratingBaselines.json";

export const BASELINES = baselines as Baselines;

/** Spec 2550: a match's ratings and position questions, with the saved positions, for an account with the Player Tags
 *  switch. `answer` saves a position change (or none) for a question; `choose` replaces a player's positions. */
export function useMatchRatings(match: { record: AnalysedRecord; analytics: AppTag[] }, found: MatchPlayers | null | undefined, wanted: boolean) {
  const id = match.record.id, numbered = match.record.match.provider !== "hudl";
  const saved = useMatchPositions(id, wanted && numbered && !!found), save = useSavePositions(id);
  const held = saved.data ?? NO_POSITIONS, run = found?.run ?? "";
  const ratings = useMemo<MatchRatings | null>(() => {
    if (!found || !wanted || !saved.data) return null;
    const players = playersOf(found), mine = <T,>(all: Record<string, T>) => Object.fromEntries(players.flatMap(p => all[nameKey(p, run)] ? [[p, all[nameKey(p, run)]]] : [])) as Record<string, T>;
    return matchRatings(found, match.analytics, players, mine(held.positions) as Saved, mine(held.settled) as Settled, BASELINES, held.format);
  }, [found, wanted, saved.data, held, run, match.analytics]);
  const choose = (player: string, stretches: Stretch[]) => save.mutate(stretches.length ? { positions: { [nameKey(player, run)]: stretches } } : { remove: [nameKey(player, run)] });
  const answer = (player: string, at: number, stretches: Stretch[] | null) =>
    save.mutate({ positions: stretches ? { [nameKey(player, run)]: stretches } : {}, settled: { [nameKey(player, run)]: [at] } });
  const setFormat = (players: number | null) => save.mutate({ format: players });
  return { ratings, setFormat, loading: wanted && !!found && saved.isPending, failed: saved.isError, save, choose, answer };
}
