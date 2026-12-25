import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

/* Spec 1630: names you give a match's numbered players. They stay in your own library: a shared match never
 * carries them, and nothing guesses one (owner decision 033 is open). */
export type MatchNames = { names: Record<string, string>; used: string[] };
export const NO_NAMES: MatchNames = { names: {}, used: [] };

/** What a name is kept under: a shirt lasts, but the app's own number for an unread shirt is that run's alone. */
export const nameKey = (player: string, run: string): string => player.startsWith("x") ? `${player}@${run}` : player;

const words = (v: unknown): v is Record<string, string> => !!v && typeof v === "object" && !Array.isArray(v) && Object.values(v).every(x => typeof x === "string");
async function request(matchId: string, entry?: { player: string; name: string }): Promise<MatchNames> {
  const response = await fetch(entry ? "/api/match-player-names" : `/api/match-player-names?match_id=${encodeURIComponent(matchId)}`,
    entry ? { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ match_id: matchId, ...entry }) } : undefined);
  if (!response.ok) throw new Error(entry ? "The names could not be saved. Please try again." : "Saved names unavailable.");
  const data = await response.json() as Partial<MatchNames> | null;
  return { names: words(data?.names) ? data.names : {}, used: Array.isArray(data?.used) ? data.used.filter(n => typeof n === "string") : [] };
}
export const useMatchNames = (matchId: string | undefined) =>
  useQuery({ enabled: !!matchId, queryKey: ["match-player-names", matchId], queryFn: () => request(matchId!), retry: false, staleTime: 60_000 });
export function useSaveMatchNames(matchId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (entries: { player: string; name: string }[]) => { let last: MatchNames | null = null; for (const e of entries) last = await request(matchId, e); return last; },
    onSettled: () => qc.invalidateQueries({ queryKey: ["match-player-names"] }),
  });
}
