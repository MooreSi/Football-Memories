import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { analysedBase } from "../api/analysedMatches";
import { csrfToken } from "../components/videoLab/useLabData";
import type { Saved, Settled, Stretch } from "./playerPositions";

/* Spec 2550: the positions our players played in a match and the position questions answered, one set a match on the
 * gateway, for accounts with the Player Tags switch (the admin and Lambro). Keys are the names' keys (`nameKey`). */

/** `format`: how many a side somebody said the match was (7 for 7v7); null until somebody says. */
export type MatchPositions = { positions: Saved; settled: Settled; format: number | null };
export const NO_POSITIONS: MatchPositions = { positions: {}, settled: {}, format: null };
export type PositionChange = { positions?: Record<string, Stretch[]>; remove?: string[]; settled?: Settled; format?: number | null };

const url = (recordId: string) => `${analysedBase(recordId)}/player-positions`;
const key = (recordId: string) => ["match-positions", recordId];

async function call(recordId: string, change?: PositionChange): Promise<MatchPositions> {
  const headers: Record<string, string> = change ? { "Content-Type": "application/json", "X-CSRF-Token": await csrfToken() } : {};
  const response = await fetch(url(recordId), { credentials: "same-origin", cache: "no-store", headers,
    ...(change ? { method: "PUT", body: JSON.stringify({ positions: {}, ...change }) } : {}) });
  if (response.status === 401 || response.status === 403) throw new Error("Positions are for accounts with Player Tags switched on. Sign in again, then reload the page.");
  if (!response.ok) throw new Error("The positions could not be saved. Check your connection and try again.");
  const got = await response.json() as Partial<MatchPositions>;
  return { positions: got.positions ?? {}, settled: got.settled ?? {}, format: got.format ?? null };
}

/** `wanted` false (no Player Tags switch, or a Hudl match) asks for nothing. */
export const positionsQuery = (recordId: string, wanted = true) =>
  ({ queryKey: key(recordId), queryFn: () => call(recordId), enabled: wanted, retry: false, staleTime: 60_000 });
export const useMatchPositions = (recordId: string, wanted = true) => useQuery(positionsQuery(recordId, wanted));

export function useSavePositions(recordId: string) {
  const cache = useQueryClient();
  return useMutation({ mutationFn: (change: PositionChange) => call(recordId, change), onSuccess: saved => cache.setQueryData(key(recordId), saved) });
}
