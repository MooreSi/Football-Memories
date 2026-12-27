import { useQueries } from "@tanstack/react-query";
import { useMemo } from "react";
import { useTrialMatches, type TrialMatch } from "../../api/analysedMatches";
import { fixtureDate } from "../../lib/hudlFixture";
import { matchNamesQuery, nameKey } from "../../lib/matchPlayerNames";
import { ownLine, ownTotals, sameName, type OwnLine } from "../../lib/namedPlayer";
import type { CreditKey } from "../../lib/playerCredits";
import { ENOUGH, libraryPlayersQuery } from "../analysed/matchPlayers";

/** Working out a match's players takes a few seconds of this page's time, so the matches take turns. */
let last: Promise<unknown> = Promise.resolve();
export const inTurn = <T,>(work: () => Promise<T>): Promise<T> => { const run = last.then(work, work); last = run.catch(() => undefined); return run; };

const when = (m: TrialMatch) => fixtureDate(m.title)?.getTime() ?? Date.parse(m.record.created_at);

/** `matches`: the analysed matches that could carry the name, newest first. `rows`: those where a numbered player
 *  does, with their own counts. `working`: matches still being worked out. `ready`: the names are in. */
export type NamedNumbers = { matches: TrialMatch[]; rows: { match: TrialMatch; line: OwnLine; /** Spec 1780: the name was typed in this other match, not here. */ carried?: string }[]; working: number; ready: boolean; totals: Record<CreditKey, number> };

type Mine = { match: TrialMatch; names: Record<string, string>; carried: Record<string, string> };
/** The analysed matches that could carry the name, newest first, and those where a player does: small requests only.
 *  `asking`: not known yet. */
export function useNamedMatches(name: string): { matches: TrialMatch[]; mine: Mine[]; ready: boolean; asking: boolean } {
  const trials = useTrialMatches();
  // A Hudl match the app analysed has no numbered players.
  const matches = useMemo(() => (trials.data ?? []).filter(t => t.record.match.provider !== "hudl").sort((a, b) => when(b) - when(a)), [trials.data]);
  const named = useQueries({ queries: matches.map(m => matchNamesQuery(m)) });
  const mine = matches.flatMap((match, i) => { const { names, carried = {} } = named[i]?.data ?? {};
    return names && Object.values(names).some(n => sameName(n, name)) ? [{ match, names, carried }] : []; });
  const ready = !named.some(q => q.isPending);
  return { matches, mine, ready, asking: (trials.isPending && trials.fetchStatus === "fetching") || !ready };
}

/** Spec 1680: the player's own numbers from the matches the app analysed, wherever a numbered player was given
 *  this name in the match's Player Stats. The counts are that tab's own. Read by the hub's panel and, since spec
 *  1730, its player card; both share one working-out of each match. */
export function useNamedNumbers(name: string): NamedNumbers {
  const { matches, mine, ready } = useNamedMatches(name);
  const players = useQueries({ queries: mine.map(({ match }) => { const q = libraryPlayersQuery(match); return { ...q, queryFn: () => inTurn(q.queryFn) }; }) });
  const rows = mine.flatMap(({ match, names, carried }, i) => { const found = players[i]?.data, line = found && found.share >= ENOUGH ? ownLine(found, names, name) : null;
    const from = line?.players.map(p => carried[nameKey(p, found!.run)]);
    return line ? [{ match, line, carried: from?.every(f => f !== undefined) ? from[0] : undefined }] : []; });
  return { matches, rows, working: players.filter(q => q.isPending).length, ready, totals: ownTotals(rows.map(r => r.line)) };
}
