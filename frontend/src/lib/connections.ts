import { HOSTED } from "../api/hostedFlag";
import { hostedAllows } from "../api/hostedPermissions";
// Owner request 2026-11-13: show or hide the Hudl and Veo connections. Spec 1790 (27 December 2026): the account's
// choice, saved in its own library. It was this browser's, and every hosted library shares one address, so one
// account's choice applied to every other account signed in there.
export const HIDDEN_KEY = "fm.connections.hidden";
const ACCOUNT_URL = "/api/settings/hidden-connections";
const WAIT_MS = 2000;

/** The account's choice, once read or made on this page; null until then, or where none was ever made. */
let chosen: string[] | null = null;
let used = false;

const isList = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");

/** Read before the first draw (main.tsx), so no page shows the wrong matches first. Waits two seconds at most. */
export async function loadHiddenConnections(): Promise<void> {
  const read = async () => {
    try {
      const res = await fetch(ACCOUNT_URL);
      if (!res.ok) return;
      const { hidden } = (await res.json()) as { hidden?: unknown };
      if (isList(hidden) && !used) chosen = hidden;
    } catch { /* no answer: as if no choice was made */ }
  };
  await Promise.race([read(), new Promise<void>((r) => { setTimeout(r, WAIT_MS); })]);
}

/** Applies at once, then saves to the account. False when it could not be saved (it stands for this visit). */
export async function saveHidden(hidden: string[]): Promise<boolean> {
  chosen = hidden; used = true;
  if (!HOSTED) try { localStorage.setItem(HIDDEN_KEY, JSON.stringify(hidden)); } catch { /* a convenience only */ }
  try {
    const res = await fetch(ACCOUNT_URL, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hidden }) });
    return res.ok;
  } catch { return false; }
}

export function readHidden(): string[] {
  if (chosen) return chosen;
  // Whose choice the browser kept cannot be told on a hosted library; the owner's own install has one account.
  if (HOSTED) return [];
  try { const v = JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; }
}

/** Hosted copies (decision 011, phase 2): only a service whose permission the user confirmed. */
export function connectionAllowed(id: string): boolean {
  return !HOSTED || hostedAllows(id === "veo" ? "veo" : "hudl");
}

export function connectionShown(id: string): boolean {
  return connectionAllowed(id) && !readHidden().includes(id);
}

/** Hudl hidden (or, hosted, never allowed) and Veo shown: pages read the Veo matches instead
 *  (owner request 2026-11-15, as the Stats page does). */
export function veoOnly(): boolean {
  return !connectionShown("hudl") && connectionShown("veo");
}
