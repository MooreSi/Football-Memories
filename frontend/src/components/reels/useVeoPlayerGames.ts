import { useQueries } from "@tanstack/react-query";
import { useMemo } from "react";
import { type TrialMatch, useTrialMatches } from "../../api/analysedMatches";
import { useVeoLibrary, veoExpired } from "../../api/veo";
import { latestFirst } from "../../lib/hudlFixture";
import { matchNamesQuery } from "../../lib/matchPlayerNames";
import { sameName } from "../../lib/namedPlayer";
import { fromVeo } from "../../lib/trialFootage";
import type { VeoSquad } from "../../lib/veoSource";
import { playerMoments, type PlayerGame } from "../../lib/veoPlayerReel";
import { ENOUGH, libraryPlayersQuery } from "../analysed/matchPlayers";
import { inTurn } from "../player/useNamedNumbers";

/** The app-analysed matches that can be cut into a reel: their Veo match is in this library and still has its video. */
export function useVeoFootage(on = true) {
  const trials = useTrialMatches(on), veo = useVeoLibrary();
  const matches = useMemo(() => {
    const there = new Set((veo.data ?? []).filter(m => !veoExpired(m)).map(m => m.id));
    return latestFirst((trials.data ?? []).filter(t => fromVeo(t) && there.has(t.record.veo_match_id)));
  }, [trials.data, veo.data]);
  return { matches, loading: trials.isLoading || veo.isLoading };
}

/** Spec 1850: everybody named in those matches. Small requests only. */
export function useNamedPlayers() {
  const { matches, loading } = useVeoFootage();
  const asked = useQueries({ queries: matches.map(m => matchNamesQuery(m)) });
  const names: string[] = [];
  for (const q of asked) for (const n of Object.values(q.data?.names ?? {})) if (n.trim() && !names.some(x => sameName(x, n))) names.push(n.trim());
  return { matches, names: names.sort((a, b) => a.localeCompare(b)), loading: loading || asked.some(q => q.isLoading) };
}

/** What one player did in each match that names them, newest first. Each match takes a few seconds to work out, one after another. */
export function useVeoPlayerGames(name: string): { games: PlayerGame[]; working: number; failed: number } {
  const { matches } = useVeoFootage();
  const asked = useQueries({ queries: matches.map(m => matchNamesQuery(m)) });
  const mine = matches.flatMap((match, i) => { const names = asked[i]?.data?.names; return names && Object.values(names).some(n => sameName(n, name)) ? [{ match, names }] : []; });
  const players = useQueries({ queries: mine.map(({ match }) => { const q = libraryPlayersQuery(match); return { ...q, queryFn: () => inTurn(q.queryFn) }; }) });
  const games = mine.flatMap(({ match, names }, i) => {
    const found = players[i]?.data, moments = found && found.share >= ENOUGH ? playerMoments(found, names, name) : null;
    return moments ? [{ match, moments }] : [];
  });
  return { games, working: players.filter(q => q.isLoading).length, failed: players.filter(q => q.isError).length };
}

/** Spec 2100: the players of the games picked in the Reel Studio, one game worked out after another. `few`: too little of a game is known by player to list anybody. */
export function useVeoSquads(matches: TrialMatch[]): { squads: VeoSquad[]; working: number; failed: number; few: number } {
  const asked = useQueries({ queries: matches.map(m => matchNamesQuery(m)) });
  const players = useQueries({ queries: matches.map(m => { const q = libraryPlayersQuery(m); return { ...q, queryFn: () => inTurn(q.queryFn) }; }) });
  // Names that cannot be read leave shirt numbers.
  const waiting = matches.map((_, i) => players[i].isLoading || asked[i].isLoading);
  const squads = matches.flatMap((match, i): VeoSquad[] => { const found = players[i].data; return !waiting[i] && found && found.share >= ENOUGH ? [{ match, found, names: asked[i].data?.names ?? {} }] : []; });
  const working = waiting.filter(Boolean).length, failed = matches.filter((_, i) => !waiting[i] && players[i].isError).length;
  return { squads, working, failed, few: matches.length - working - failed - squads.length };
}
