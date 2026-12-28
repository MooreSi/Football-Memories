import { useQuery } from "@tanstack/react-query";
import type { PublishCheck } from "../components/videoLab/publishChecks";
import type { PlanWindow } from "../components/videoLab/matchIdentities";
import { BASE, csrfToken } from "../components/videoLab/useLabData";
import { HOSTED } from "./hostedFlag";

/** Spec 2000: a whole match analysed in the Video Lab, checked and put in the library. The page says
 *  which match and which parts; the gateway finds the runs, the sides and Veo's figures itself. */
export type PublishAsk = { match_id: string; windows: PlanWindow[]; swap: boolean; team?: string; age_group?: string };

async function post<T>(path: string, body: PublishAsk): Promise<T> {
  const res = await fetch(BASE + path, { method: "POST", credentials: "same-origin", cache: "no-store",
    headers: { "Content-Type": "application/json", "X-CSRF-Token": await csrfToken() }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => null) as { detail?: unknown } | null;
  if (!res.ok) throw new Error(typeof data?.detail === "string" ? data.detail : "That did not work. Try again.");
  return data as T;
}
export const checkMatch = (ask: PublishAsk) => post<PublishCheck>("/publish/check", ask);
export const publishMatch = (ask: PublishAsk) => post<{ id: string; title: string }>("/publish", ask);

/** Whether the person signed in is the admin: only they can publish. */
export function useIsAdmin(): boolean {
  const me = useQuery({ queryKey: ["portal-role"], enabled: HOSTED, retry: false, staleTime: Infinity,
    queryFn: async () => { const r = await fetch("/_portal/api/me", { credentials: "same-origin" }); return { role: r.ok ? ((await r.json()) as { role?: string }).role ?? "" : "" }; } });
  return me.data?.role === "admin";
}
