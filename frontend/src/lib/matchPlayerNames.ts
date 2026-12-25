import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { analysedBase, type TrialMatch } from "../api/analysedMatches";

/* Spec 1630: names you give a match's numbered players, kept in your own library; nothing guesses one.
 * Spec 1640: a match's owner also hands theirs to the gateway, which shows them only to the people the owner chose. */
export type MatchNames = { names: Record<string, string>; used: string[]; /** Who else sees your names, on your own match. */ seen_by: string[]; /** Whose names these are where you typed none. */ from: string | null };
export const NO_NAMES: MatchNames = { names: {}, used: [], seen_by: [], from: null };
export type Named = Pick<TrialMatch, "id" | "record">;

/** What a name is kept under: a shirt lasts, but the app's own number for an unread shirt is that run's alone. */
export const nameKey = (player: string, run: string): string => player.startsWith("x") ? `${player}@${run}` : player;

const words = (v: unknown): v is Record<string, string> => !!v && typeof v === "object" && !Array.isArray(v) && Object.values(v).every(x => typeof x === "string");
async function local(matchId: string, entry?: { player: string; name: string }): Promise<Pick<MatchNames, "names" | "used">> {
  const response = await fetch(entry ? "/api/match-player-names" : `/api/match-player-names?match_id=${encodeURIComponent(matchId)}`,
    entry ? { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ match_id: matchId, ...entry }) } : undefined);
  if (!response.ok) throw new Error(entry ? "The names could not be saved. Please try again." : "Saved names unavailable.");
  const data = await response.json() as Partial<MatchNames> | null;
  return { names: words(data?.names) ? data.names : {}, used: Array.isArray(data?.used) ? data.used.filter(n => typeof n === "string") : [] };
}
type Shared = Pick<MatchNames, "names" | "seen_by">;
async function shared(recordId: string, names?: Record<string, string>): Promise<Shared> {
  const headers: Record<string, string> = {};
  if (names) {
    const me = await fetch("/_portal/api/me", { credentials: "same-origin", cache: "no-store" });
    if (!me.ok) throw new Error("Please sign in again.");
    headers["Content-Type"] = "application/json"; headers["X-CSRF-Token"] = ((await me.json()) as { csrf_token: string }).csrf_token;
  }
  const response = await fetch(`${analysedBase(recordId)}/player-names`, { credentials: "same-origin", cache: "no-store", headers, ...(names ? { method: "PUT", body: JSON.stringify({ names }) } : {}) });
  if (!response.ok) throw new Error(`${response.status}`);
  const data = await response.json() as Partial<Shared> | null;
  return { names: words(data?.names) ? data.names : {}, seen_by: Array.isArray(data?.seen_by) ? data.seen_by.filter(n => typeof n === "string") : [] };
}
const same = (a: Record<string, string>, b: Record<string, string>) => Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([k, v]) => b[k] === v);

async function load({ id, record }: Named): Promise<MatchNames> {
  const [mine, theirs] = await Promise.all([local(id), shared(record.id).catch(() => null)]);
  if (!record.mine) return { names: { ...theirs?.names, ...mine.names }, used: mine.used, seen_by: [], from: theirs && Object.keys(theirs.names).length ? record.shared_by ?? "the match's owner" : null };
  // A hand-over that failed is made good here. An empty library never wipes the names: only a save does.
  const behind = theirs && Object.keys(mine.names).length > 0 && !same(mine.names, theirs.names);
  const now = behind ? await shared(record.id, mine.names).catch(() => theirs) : theirs;
  return { ...mine, seen_by: now?.seen_by ?? [], from: null };
}
/** One match's names as a query, so a page reading several matches shares what the match page keeps. */
export const matchNamesQuery = (match: Named | undefined) =>
  ({ enabled: !!match, queryKey: ["match-player-names", match?.id], queryFn: () => load(match!), retry: false, staleTime: 60_000 });
export const useMatchNames = (match: Named | undefined) => useQuery(matchNamesQuery(match));
export function useSaveMatchNames({ id, record }: Named) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (entries: { player: string; name: string }[]) => {
      for (const e of entries) await local(id, e);
      if (!record.mine) return;
      const { names } = await local(id);
      await shared(record.id, names).catch(() => { throw new Error("The names are saved in your library, but could not be passed on to the people who see them. Save again to retry."); });
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["match-player-names"] }),
  });
}
