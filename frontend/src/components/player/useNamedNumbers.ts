import { useQueries } from "@tanstack/react-query";
import { useMemo } from "react";
import { useTrialMatches, type TrialMatch } from "../../api/analysedMatches";
import { fixtureDate } from "../../lib/hudlFixture";
import { matchNamesQuery, nameKey } from "../../lib/matchPlayerNames";
import { numbersOf, ownFrom, ownTotals, sameName, type OwnLine } from "../../lib/namedPlayer";
import type { CreditKey } from "../../lib/playerCredits";
import { ENOUGH, libraryPlayersQuery } from "../analysed/matchPlayers";
import { missing, savedNumbersQuery } from "./savedNumbers";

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
 *  this name in the match's Player Stats. The counts are that tab's own, worked out on the server (spec 1890), or
 *  here for a match the server has none for. Read by the hub's panel and, since spec 1730, its player card. */
export function useNamedNumbers(name: string): NamedNumbers {
  const { matches, mine, ready } = useNamedMatches(name);
  const saved = useQueries({ queries: mine.map(({ match }) => savedNumbersQuery(match)) });
  const here = useQueries({ queries: mine.map(({ match }, i) => { const q = libraryPlayersQuery(match); return { ...q, enabled: missing(saved[i]), queryFn: () => inTurn(q.queryFn) }; }) });
  const found = mine.map((_, i) => { const kept = saved[i]?.data?.numbers, worked = here[i]?.data; return kept ?? (worked && { ...numbersOf(worked), share: worked.share }); });
  const rows = mine.flatMap(({ match, names, carried }, i) => { const f = found[i], line = f && f.share >= ENOUGH ? ownFrom(f, names, name) : null;
    const from = line?.players.map(p => carried[nameKey(p, f!.run)]);
    return line ? [{ match, line, carried: from?.every(c => c !== undefined) ? from[0] : undefined }] : []; });
  const working = mine.filter((_, i) => !found[i] && (missing(saved[i]) ? here[i]?.isPending : !saved[i]?.data?.current)).length;
  return { matches, rows, working, ready, totals: ownTotals(rows.map(r => r.line)) };
}
