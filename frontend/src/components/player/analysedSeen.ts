import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { api } from "../../api/client";
import { momentsIn } from "../../lib/namedPlayer";
import type { NamedNumbers } from "./useNamedNumbers";

/* Spec 1910: "new" on the Library's player card is what the app has added since My Player was last opened. Kept with
 * the account, because every hosted library shares one browser address. */
type Rows = NamedNumbers["rows"];
const useSeen = (playerId: number | undefined, wanted: boolean) =>
  useQuery({ queryKey: ["analysed-seen", playerId], queryFn: () => api.analysedSeen(playerId!), enabled: playerId !== undefined && wanted, retry: false }).data?.counts;

/** How many of the player's moments were added since; undefined until it is known. */
export function useNewMoments(playerId: number | undefined, rows: Rows): number | undefined {
  const seen = useSeen(playerId, rows.length > 0);
  if (!rows.length) return 0;
  return seen && rows.reduce((n, r) => n + Math.max(0, momentsIn(r.line) - (seen[r.match.id] ?? 0)), 0);
}

/** The player's page is showing these: none of them is new any more. */
export function useMarkSeen(playerId: number | undefined, rows: Rows): void {
  const client = useQueryClient(), seen = useSeen(playerId, rows.length > 0);
  const fresh = seen ? rows.flatMap(r => seen[r.match.id] === momentsIn(r.line) ? [] : [[r.match.id, momentsIn(r.line)] as const]) : [];
  const counts = fresh.length ? JSON.stringify(Object.fromEntries(fresh)) : "";
  useEffect(() => {
    if (playerId === undefined || !counts) return;
    api.saveAnalysedSeen(playerId, JSON.parse(counts) as Record<string, number>).then(saved => client.setQueryData(["analysed-seen", playerId], saved), () => undefined);
  }, [playerId, counts, client]);
}
