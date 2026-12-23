import type { MatchGoals } from "./goals";
import { ON_TARGET_ESTIMATED } from "./onTargetEstimate";
import type { TeamRow } from "./veoTeamSplit";

/* Spec 1450 (owner, 22 December 2026): "shots saved, shots faced etc. for both teams". One place works
 * out a match's goalkeeping, so the report, Goals & Keepers, Match stats and the season agree. Shots
 * faced are saves plus goals conceded, as on My Player; one team's shots on target are the shots the
 * other's keeper faced. */

export type TeamKeeping = { saves: number | null; conceded: number; faced: number | null; pct: number | null };
export type MatchKeeping = { ours: TeamKeeping; theirs: TeamKeeping; estimated: boolean;
  /** Spec 1460: the shots were read on film; only then are the saves listed. */
  film?: true };
export type SeasonKeeping = MatchKeeping & { matches: number; of: number };

export const SAVES_ESTIMATED = "Saves (estimate)";
export const KEEPING_ESTIMATE_NOTE = "Saves are estimated from what followed each shot (the ball going out, a corner, a goal kick or play going on): no one saw or tagged them. Once the app has analysed a match, its saves can be listed and watched.";
export const KEEPING_FILM_NOTE = "Saves were read on the film by the app; no one tagged them.";
export const keepingNote = (k: { film?: true }): string => k.film ? KEEPING_FILM_NOTE : KEEPING_ESTIMATE_NOTE;

function team(saves: number | null, conceded: number): TeamKeeping {
  const faced = saves === null ? null : saves + conceded;
  return { saves, conceded, faced, pct: faced ? Math.round((saves! / faced) * 100) : null };
}

/** Both teams' goalkeeping, whoever was in goal. The owner's counts win for our keepers; where one of
 *  them has no count, the match's own number stands if it is the larger. */
export function keepingOf(m: MatchGoals): MatchKeeping {
  const conceded = m.goals.filter(g => g.side === "theirs").length, scored = m.goals.length - conceded;
  const known = m.keepers.filter(k => k.saves !== null);
  const counted = known.length ? known.reduce((n, k) => n + k.saves!, 0) : null;
  const match = m.saves?.ours?.length ?? null;
  const partial = match !== null && m.keepers.some(k => k.name !== null && k.saves === null);
  const ours = partial ? Math.max(counted ?? 0, match) : counted;
  const theirs = m.saves?.theirs?.length ?? null;
  return { ours: team(ours, conceded), theirs: team(theirs, scored), estimated: Boolean(m.saves?.estimated) && (ours !== null || theirs !== null), ...(m.saves?.film ? { film: true as const } : {}) };
}

export const bothKnown = (k: MatchKeeping | null | undefined): k is MatchKeeping => Boolean(k && k.ours.saves !== null && k.theirs.saves !== null);

/** Veo's team stats with on target and saves after its attempts, where the match has an estimate. */
export function withKeepingRows(rows: TeamRow[], k: MatchKeeping, saves = true): TeamRow[] {
  if (!k.estimated || !bothKnown(k) || !rows.length) return rows;
  const at = rows.findIndex(r => r.label === "Attempts" || r.label === "Chances") + 1 || rows.length;
  const onTarget = rows.some(r => r.label === ON_TARGET_ESTIMATED) ? [] : [{ label: ON_TARGET_ESTIMATED, own: k.theirs.faced!, opponent: k.ours.faced! }];
  return [...rows.slice(0, at), ...onTarget, ...(saves ? [{ label: SAVES_ESTIMATED, own: k.ours.saves!, opponent: k.theirs.saves! }] : []), ...rows.slice(at)];
}

/** Several matches together, from those where both keepers' saves are known; null when none is. */
export function seasonKeeping(matches: MatchGoals[]): SeasonKeeping | null {
  const known = matches.map(keepingOf).filter(bothKnown);
  if (!known.length) return null;
  const sum = (side: "ours" | "theirs") => team(known.reduce((n, k) => n + k[side].saves!, 0), known.reduce((n, k) => n + k[side].conceded, 0));
  return { matches: known.length, of: matches.length, estimated: known.some(k => k.estimated), ours: sum("ours"), theirs: sum("theirs") };
}
