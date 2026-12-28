import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { ANALYSED_BASE, type AnalysedRecord, getJson, type TrialMatch } from "./analysedMatches";
import { HOSTED } from "./hostedFlag";

/** How often an open page looks for newly analysed matches, new counts and new names (spec 1910). */
export const LOOK_MS = 2 * 60_000;
const partsOf = (records: AnalysedRecord[]) => records.map(r => [r.id, ...r.windows.map(w => w.job_id)].join()).sort().join("|");
/** Keeps `useTrialMatches` up to date on a page left open: the list alone is small, so it is looked at, and the
 *  matches' files are read again only when a match or a part of one is new or gone. */
export function useFollowTrials(shown: TrialMatch[] | undefined): void {
  const client = useQueryClient();
  const list = useQuery({ queryKey: ["analysed-list"], enabled: HOSTED && !!shown, retry: false, refetchInterval: LOOK_MS,
    queryFn: async () => { const v = await getJson(ANALYSED_BASE); if (!Array.isArray(v)) throw new Error("list unreadable"); return v as AnalysedRecord[]; } });
  const changed = !!list.data && !!shown && partsOf(list.data) !== partsOf(shown.map(m => m.record));
  // Once a look: a list that cannot be read in full is tried again at the next one, not at once.
  useEffect(() => { if (changed) void client.invalidateQueries({ queryKey: ["analysed-matches"] }); }, [changed, list.dataUpdatedAt, client]);
}
