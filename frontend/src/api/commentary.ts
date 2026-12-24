import type { CommentaryFacts, CommentarySource } from "../lib/commentaryFacts";

export type CommentaryPassage = { time_s: number | null; clock: string | null; kind: "goal" | "attempt" | "penalty" | "corner" | "save"; side: "ours" | "theirs"; text: string };
export type Commentary = { source: CommentarySource; headline: string; summary: string; passages: CommentaryPassage[]; numbers: string;
  players: { name: string; text: string }[]; written_at: string };
export type CommentaryState = { available: boolean; left_today: number; state: "none" | "writing" | "ready" | "failed"; error: string | null; commentary: Commentary | null };

export async function getCommentary(matchId: string): Promise<CommentaryState> {
  const response = await fetch(`/api/commentary?match_id=${encodeURIComponent(matchId)}`);
  if (!response.ok) throw new Error("The commentary could not be loaded.");
  return response.json();
}

async function post(matchId: string, facts: CommentaryFacts, how: { again?: true; auto?: true }): Promise<boolean> {
  const response = await fetch("/api/commentary", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ match_id: matchId, facts, ...how }) });
  if (!response.ok) throw new Error("The commentary could not be started. Please try again.");
  return Boolean((await response.json()).accepted);
}

/** Someone pressed the button. `again` writes a new one instead of giving the one already kept. */
export const writeCommentary = (matchId: string, facts: CommentaryFacts, again: boolean) => post(matchId, facts, again ? { again: true } : {});
/** Spec 1590: written by itself. False when this match has one, or is not to be tried again. */
export const askForCommentary = (matchId: string, facts: CommentaryFacts) => post(matchId, facts, { auto: true });

/** The matches that have a commentary. */
export async function getWritten(): Promise<{ available: boolean; left_today: number; written: string[] }> {
  const response = await fetch("/api/commentaries");
  if (!response.ok) throw new Error("The commentaries could not be listed.");
  return response.json();
}
