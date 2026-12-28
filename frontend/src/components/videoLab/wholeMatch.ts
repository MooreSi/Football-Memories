import type { PlanWindow } from "./matchIdentities";
import { BASE, csrfToken } from "./useLabData";

/** App spec 1230: a whole match analysed window by window by the server, with no page open.
 *  Spec 1400: Hudl matches too (`source: "hudl"`); the server reconnects after a dropped transfer. */
export type WholeQueue = { match_id: string; title: string; windows: PlanWindow[]; next: number; phase: string; stop: boolean; message: string };
export const WHOLE_ACTIVE = ["waiting", "preparing", "analysing"];
export const WHOLE_KEY = ["video-lab-whole-match"];
export async function wholeRequest(path: string, body?: unknown): Promise<WholeQueue | null> {
  const init: RequestInit = { credentials: "same-origin", cache: "no-store" };
  if (body !== undefined) Object.assign(init, { method: "POST", headers: { "Content-Type": "application/json", "X-CSRF-Token": await csrfToken() }, body: JSON.stringify(body) });
  const response = await fetch(BASE + path, init);
  const data = await response.json().catch(() => ({})) as WholeQueue | { detail?: string } | null;
  if (!response.ok) throw new Error((data as { detail?: string } | null)?.detail || "The whole match could not be started.");
  const q = data as WholeQueue | null;
  return q && Array.isArray(q.windows) && typeof q.phase === "string" && typeof q.title === "string" ? q : null;
}
