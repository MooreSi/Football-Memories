import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { analysedBase, type TrialMatch } from "../api/analysedMatches";

/* Spec 1630: names you give a match's numbered players; nothing guesses one.
 * Spec 1760 (owner decision 041): one set of names a match, kept by the gateway for everybody who can see the match; any of them
 * can add, change or take one away. This library keeps a copy, which shows when the gateway cannot be reached.
 * Spec 1780: a shirt nobody named here shows the name typed for it in the team's other matches; `carried` says which.
 * Spec 1830: the gateway also compares what the players look like, and holds a name back from somebody who looks different. */
export type MatchNames = { names: Record<string, string>; used: string[]; /** Who else sees the names, told to the match's owner. */ seen_by: string[]; /** The names are the match's own set, not only this library's copy. */ shared: boolean;
  /** Names nobody typed in this match, by the title of the match each comes from; "" for one this account cannot open. */ carried: Record<string, string>;
  /** Carried names whose player looks the same too. */ alike: string[];
  /** Names held back: the shirt had this name in the match `from`, but its player here looks different. */ doubted: Record<string, Doubt> };
export type Doubt = { name: string; from: string };
export const NO_NAMES: MatchNames = { names: {}, used: [], seen_by: [], shared: false, carried: {}, alike: [], doubted: {} };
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
/** A corrected name's old one, and the team's other matches where that shirt still has it. `now`: the correction, "" for taken off. */
export type Elsewhere = { player: string; was: string; now: string; matches: string[] };
type Shared = Pick<MatchNames, "names" | "seen_by" | "carried" | "alike" | "doubted"> & { elsewhere: Omit<Elsewhere, "now">[] };
type Change = { names: Record<string, string>; remove?: string[]; /** Only where the match has no name and none was taken away. */ offer?: true;
  /** Make the same change in the team's other matches, wherever the shirt was given this old name. */ was?: Record<string, string> };
const doubts = (v: unknown): Record<string, Doubt> => Object.fromEntries(Object.entries(v && typeof v === "object" ? v as Record<string, Partial<Doubt> | null> : {})
  .flatMap(([k, d]) => typeof d?.name === "string" && typeof d.from === "string" ? [[k, { name: d.name, from: d.from }]] : []));
async function shared(recordId: string, change?: Change): Promise<Shared> {
  const headers: Record<string, string> = {};
  if (change) {
    const me = await fetch("/_portal/api/me", { credentials: "same-origin", cache: "no-store" });
    if (!me.ok) throw new Error("Please sign in again.");
    headers["Content-Type"] = "application/json"; headers["X-CSRF-Token"] = ((await me.json()) as { csrf_token: string }).csrf_token;
  }
  const response = await fetch(`${analysedBase(recordId)}/player-names`, { credentials: "same-origin", cache: "no-store", headers, ...(change ? { method: "PUT", body: JSON.stringify(change) } : {}) });
  if (!response.ok) throw new Error(`${response.status}`);
  const data = await response.json() as Partial<Shared> | null;
  return { names: words(data?.names) ? data.names : {}, seen_by: Array.isArray(data?.seen_by) ? data.seen_by.filter(n => typeof n === "string") : [],
    carried: words(data?.carried) ? data.carried : {}, alike: Array.isArray(data?.alike) ? data.alike : [], doubted: doubts(data?.doubted), elsewhere: Array.isArray(data?.elsewhere) ? data.elsewhere : [] };
}

async function load({ id, record }: Named): Promise<MatchNames> {
  const [mine, theirs] = await Promise.all([local(id), shared(record.id).catch(() => null)]);
  if (!theirs) return { ...NO_NAMES, ...mine };
  // A name typed here is offered over one carried from another match; the gateway takes it unless somebody typed or removed one.
  // Names only this library has (typed before names were shared, or a save that was never passed on) are offered to the match.
  const left = Object.fromEntries(Object.entries(mine.names).filter(([k, v]) => v && (!(k in theirs.names) || (k in theirs.carried && theirs.names[k] !== v))));
  const now = Object.keys(left).length ? await shared(record.id, { names: left, offer: true }).catch(() => theirs) : theirs;
  return { names: now.names, used: mine.used, seen_by: now.seen_by, shared: true, carried: now.carried, alike: now.alike, doubted: now.doubted };
}
/** Who sees the names typed here, in a few words and as a sentence. `mine`: this account owns the match. */
export function whoSees(saved: MatchNames, mine: boolean): { short: string; note: string } {
  if (!saved.shared) return { short: "Only in your library", note: "Names are for this match and are only in your library." };
  const people = saved.seen_by.join(" and ");
  if (people) return { short: `Also shown to ${people}`, note: `Names are for this match. ${people} can see them too, and can change them.` };
  return mine ? { short: "Shown to everybody who has this match", note: "Names are for this match. Anybody you share it with, or who has the same Veo match in their library, sees them and can change them." }
    : { short: "Shown to everybody who can see this match", note: "Names are for this match. Everybody who can see the match sees them and can change them." };
}
/** One match's names as a query, so a page reading several matches shares what the match page keeps. */
export const matchNamesQuery = (match: Named | undefined) =>
  ({ enabled: !!match, queryKey: ["match-player-names", match?.id], queryFn: () => load(match!), retry: false, staleTime: 60_000 });
export const useMatchNames = (match: Named | undefined) => useQuery(matchNamesQuery(match));
export function useSaveMatchNames({ id, record }: Named) {
  const qc = useQueryClient();
  return useMutation({
    /** Answers where the names just corrected still stand in the team's other matches. */
    mutationFn: async (entries: { player: string; name: string; /** The old name, to change it in those matches too. */ was?: string }[]): Promise<Elsewhere[]> => {
      for (const { player, name } of entries) await local(id, { player, name });
      if (!entries.length) return [];
      const old = Object.fromEntries(entries.flatMap(e => e.was ? [[e.player, e.was]] : []));
      const change = { names: Object.fromEntries(entries.filter(e => e.name).map(e => [e.player, e.name])), remove: entries.filter(e => !e.name).map(e => e.player), ...(Object.keys(old).length ? { was: old } : {}) };
      const { elsewhere } = await shared(record.id, change).catch(() => { throw new Error("The names are saved in your library, but could not be passed on to the people who see this match. Save again to retry."); });
      return elsewhere.map(e => ({ ...e, now: change.names[e.player] ?? "" }));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["match-player-names"] }),
  });
}
