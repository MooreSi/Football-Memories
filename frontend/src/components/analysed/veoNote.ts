/** App spec 1290: the line under a Trial match giving Veo's own score. When Veo had the two teams
 *  the wrong way round (the record's copy of Veo's figures was swapped to the real result,
 *  `veo_sides_swapped`), it says so and gives what Veo showed. */
export type VeoScoreSource = { score?: { ours: number; theirs: number } | null; veo_sides_swapped?: boolean };

export function veoScoreNote(match: VeoScoreSource): string | null {
  const s = match.score;
  if (!s) return null;
  if (match.veo_sides_swapped) return `Veo had the two teams the wrong way round for this match, so its figures here are swapped: ${s.ours}–${s.theirs} (Veo showed ${s.theirs}–${s.ours}).`;
  return `Veo's own score for the whole match: ${s.ours}–${s.theirs}.`;
}
