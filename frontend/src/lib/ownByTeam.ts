import type { TrialMatch } from "../api/analysedMatches";
import { resolveClub, sameClub } from "./clubs";
import { fixtureParts } from "./hudlFixture";
import type { Corrections, Score } from "./matchScore";
import { type OwnLine, ownTotals } from "./namedPlayer";
import type { CreditKey } from "./playerCredits";
import { MOST_CLUBS } from "./playerClubs";
import { veoClubOf } from "./veoClubs";
import { distinctClubs, outcome } from "./veoPlayer";

/* Spec 1840: the player's own numbers split by the team they played for, with each match's final score. */

/** The team an analysed match is of, from its title: one of the player's teams, else the club in full. */
export function teamOfMatch(match: Pick<TrialMatch, "title" | "team">, clubs: string[]): string {
  const club = resolveClub(veoClubOf(match, clubs));
  return clubs.find((c) => sameClub(c, club)) ?? club;
}

/** The teams of the analysed matches a player is named in, newest first: theirs where none is saved. */
export const foundClubs = (mine: { match: Pick<TrialMatch, "title" | "team"> }[]): string[] => distinctClubs(mine.map(({ match }) => teamOfMatch(match, []))).slice(0, MOST_CLUBS);

/** `app`: what the app counted, where that is not the final score. `counted`: the app's count is all there is. */
export type FinalScore = Score & { app: Score | null; counted?: true };
/** The corrected score (given on either of the match's two pages), else Veo's, else the app's own count. */
export function finalScore(match: Pick<TrialMatch, "id" | "score" | "record">, corrections: Corrections | undefined): FinalScore | null {
  const app = match.score ? { ours: match.score.ours, theirs: match.score.theirs } : null;
  const known = corrections?.[match.id] ?? corrections?.[match.record.veo_match_id] ?? match.record.match.score;
  if (!known) return app && { ...app, app: null, counted: true };
  const { ours, theirs } = known;
  return { ours, theirs, app: app && (app.ours !== ours || app.theirs !== theirs) ? app : null };
}

export type OwnRow = { match: TrialMatch; line: OwnLine; carried?: string };
export type OwnMatch<R extends OwnRow = OwnRow> = R & { opponent: string; score: FinalScore | null };
export type OwnTeam<R extends OwnRow = OwnRow> = { club: string; rows: OwnMatch<R>[]; totals: Record<CreditKey, number>; seconds: number; won: number; drawn: number; lost: number };

/** The player's teams first, in their order; then any other team they were named in, newest first. */
export function ownByTeam<R extends OwnRow>(rows: R[], clubs: string[], corrections: Corrections | undefined): OwnTeam<R>[] {
  const teams = new Map<string, OwnMatch<R>[]>(clubs.map((c) => [c, []]));
  for (const row of rows) {
    const club = teamOfMatch(row.match, clubs);
    teams.set(club, [...(teams.get(club) ?? []), { ...row, opponent: fixtureParts(row.match.title, club)?.opponent ?? row.match.title, score: finalScore(row.match, corrections) }]);
  }
  return [...teams].filter(([, of]) => of.length).map(([club, of]) => {
    const results = of.map((r) => outcome(r.score)?.letter), count = (l: string) => results.filter((r) => r === l).length;
    return { club, rows: of, totals: ownTotals(of.map((r) => r.line)), seconds: of.reduce((n, r) => n + r.line.seconds, 0), won: count("W"), drawn: count("D"), lost: count("L") };
  });
}
