import type { HudlMatch, HudlStatus } from "../api/hudl";

/** What to start when the app opens: record missing tags, or nothing. Owner request
 *  2026-12-01: automatic match refreshes were causing Hudl account restrictions, so the app
 *  never looks for new matches on its own (it did when the list was six hours old, owner
 *  decision 003); families press Refresh. Tags for matches never indexed are still recorded
 *  (owner decision 012). */
export function autoCheck(status: HudlStatus | undefined, library: HudlMatch[] | undefined, now: number): "sync_tags" | null {
  if (!status?.configured || status.busy || status.syncing) return null;
  if ((library ?? []).some((m) => !m.tag_status && !m.moments?.length)) return "sync_tags";
  // Owner report 2026-11-11: indexed matches still showing Hudl's small thumbnail.
  const week = 7 * 86400 * 1000;
  if ((library ?? []).some((m) => m.tag_status && m.tag_status !== "unavailable" && !m.poster_url
    && !(m.poster_checked_at && now - m.poster_checked_at * 1000 < week))) return "sync_tags";
  return null;
}
