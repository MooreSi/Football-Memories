import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HOSTED } from "./hostedFlag";

/** Spec 1940: a family asks for one of its Veo matches to be analysed; the admin answers in the Video Lab. The gateway keeps
 *  the requests and says how far each has got. Only a hosted library has a gateway. */
const URL_ = "/_portal/api/analysis-requests", MINE = ["analysis-requests"], ALL = ["analysis-requests-all"], LOOK_MS = 60_000;
export type AnalysisRequest = { id: string; match_id: string; title: string; asked_at: string;
  state: "asked" | "approved" | "declined" | "analysing" | "finishing" | "ready"; part?: number; parts?: number; record?: string };
export type AskedRequest = AnalysisRequest & { asked_by: string };

async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (method !== "GET") {
    const me = await fetch("/_portal/api/me", { credentials: "same-origin" });
    if (!me.ok) throw new Error("Sign in again to do that.");
    headers["X-CSRF-Token"] = ((await me.json()) as { csrf_token: string }).csrf_token;
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(URL_ + path, { method, credentials: "same-origin", headers, body: body === undefined ? undefined : JSON.stringify(body) });
  if (!res.ok) throw new Error(((await res.json().catch(() => null)) as { detail?: string } | null)?.detail || "That did not work. Try again.");
  return (res.status === 204 ? null : await res.json()) as T;
}

export function useMyRequests(on = true) {
  return useQuery({ queryKey: MINE, queryFn: () => call<{ requests: AnalysisRequest[]; may_ask: boolean }>(""), enabled: HOSTED && on, retry: false,
    refetchInterval: q => q.state.data?.requests?.some(r => !["ready", "declined"].includes(r.state)) ? LOOK_MS : false });
}
export function useAskForAnalysis() {
  const client = useQueryClient(), settled = () => client.invalidateQueries({ queryKey: MINE });
  return { ask: useMutation({ mutationFn: (match_id: string) => call<AnalysisRequest>("", "POST", { match_id }), onSettled: settled }),
    withdraw: useMutation({ mutationFn: (id: string) => call<null>(`/${id}`, "DELETE"), onSettled: settled }) };
}
/** Everybody's requests, newest first: for the admin only, and nothing for anybody else. */
export function useAllRequests() {
  const me = useQuery({ queryKey: ["portal-role"], queryFn: async () => { const r = await fetch("/_portal/api/me", { credentials: "same-origin" }); return { role: r.ok ? ((await r.json()) as { role?: string }).role ?? "" : "" }; }, enabled: HOSTED, retry: false, staleTime: Infinity });
  return useQuery({ queryKey: ALL, queryFn: () => call<AskedRequest[]>("/all"), enabled: me.data?.role === "admin", retry: false, refetchInterval: LOOK_MS, select: d => Array.isArray(d) ? d : [] });
}
export function useAnswerRequest() {
  const client = useQueryClient();
  return useMutation({ mutationFn: ({ id, answer }: { id: string; answer: "approved" | "declined" }) => call<AskedRequest>(`/all/${id}`, "PUT", { answer }), onSettled: () => client.invalidateQueries({ queryKey: ALL }) });
}
