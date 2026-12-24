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

export async function writeCommentary(matchId: string, facts: CommentaryFacts): Promise<void> {
  const response = await fetch("/api/commentary", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ match_id: matchId, facts }) });
  if (!response.ok) throw new Error("The commentary could not be started. Please try again.");
}
