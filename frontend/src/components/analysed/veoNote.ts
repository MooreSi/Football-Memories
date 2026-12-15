/** App spec 1290: the line under a Trial match giving Veo's own score. When Veo had the two teams
 *  the wrong way round (the record's copy of Veo's figures was swapped to the real result,
 *  `veo_sides_swapped`), it says so and gives what Veo showed. Spec 1320: when Veo saw no half-time and
 *  its sides flipped at the break, the second half was corrected (`veo_sides_fixed`) and `veo_score`
 *  keeps what Veo showed. */
type Score = { ours: number; theirs: number };
/** Spec 1330: the helper marks a match where Veo missed half-time (`{from_s, reason}`); a Trial
 *  record corrected by hand says it in words. */
export type VeoSidesFixed = string | { from_s: number; reason: string };
export type VeoScoreSource = { score?: Score | null; veo_sides_swapped?: boolean; veo_sides_fixed?: VeoSidesFixed | null; veo_score?: Score | null };

export function veoScoreNote(match: VeoScoreSource): string | null {
  const s = match.score;
  if (!s) return null;
  const v = match.veo_score;
  if (match.veo_sides_fixed && v) return `Veo had the two teams the wrong way round in the second half, so its figures here are corrected: ${s.ours}–${s.theirs} (Veo showed ${v.ours}–${v.theirs}).`;
  if (match.veo_sides_swapped) return `Veo had the two teams the wrong way round for this match, so its figures here are swapped: ${s.ours}–${s.theirs} (Veo showed ${s.theirs}–${s.ours}).`;
  return `Veo's own score for the whole match: ${s.ours}–${s.theirs}.`;
}

/** Spec 1330: under a Veo match's score, when Veo missed half-time and the helper turned its second
 *  half round: what Veo showed. */
export function veoFixNote(match: VeoScoreSource): string | null {
  const v = match.veo_score;
  if (!match.veo_sides_fixed || !v) return null;
  return `Veo missed half-time and had the teams the wrong way round after it; Veo showed ${v.ours}–${v.theirs}.`;
}
