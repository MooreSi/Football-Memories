import type { Query, UseQueryResult } from "@tanstack/react-query";
import { analysedBase, type TrialMatch } from "../../api/analysedMatches";
import { LOOK_MS } from "../../api/followTrials";
import type { PlayerNumbers } from "../../lib/namedPlayer";
import { read } from "../analysed/matchPlayers";

/* Spec 1890: working a match's players out takes the browser seconds a match, so the server keeps the numbers. */

/** `numbers`: the last worked out, null for none yet. `current`: nothing has changed since, or the match has no numbered
 *  players. `overdue`: the server should have had them by now. */
export type Kept = { current: boolean; overdue: boolean; numbers: (PlayerNumbers & { share: number }) | null };
const LOOK_AGAIN_MS = 4_000;

async function load(match: TrialMatch): Promise<Kept> {
  const data = await read(`${analysedBase(match.record.id)}/players/numbers`) as Partial<Kept> | null;
  if (typeof data?.current !== "boolean") throw new Error("numbers unreadable");
  return { current: data.current, overdue: data.overdue === true, numbers: data.numbers ?? null };
}
export const savedNumbersQuery = (match: TrialMatch) => ({ queryKey: ["player-numbers", match.id], queryFn: () => load(match), retry: false, staleTime: 30_000,
  refetchInterval: ({ state: { data } }: Query<Kept>) => !data ? false as const : data.current || data.overdue ? LOOK_MS : LOOK_AGAIN_MS });
/** The server has none and is not about to: an older gateway, or one whose service is not running. */
export const missing = (saved: UseQueryResult<Kept> | undefined): boolean => !!saved && (saved.isError || (!!saved.data?.overdue && !saved.data.numbers));
