import type { VeoMatch } from "../api/veo";
import { sameClub } from "./clubs";
import { fixtureDate, fixtureParts } from "./hudlFixture";
import { type Corrections, type Score, matchScore } from "./matchScore";
import type { MatchCount } from "./records";
import { veoAsHudl } from "./veoAsHudl";
import { veoClubNames, veoClubOf } from "./veoClubs";

/* Spec 1670: what a Veo library can say about a player typed in by hand. Veo does not say whose
 * moment it is, so everything here is the club's: games, results and Veo's own moments.
 * Spec 1840: a player can have more than one team, and a season at a time is counted. */

export type VeoGame = { id: string; title: string; opponent: string; date: string | null; season: string; score: Score | null;
  /** Veo's moments in the match: the team's. */ moments: number; poster: string | null; href: string };
export type VeoTeam = { club: string | null; /** Fixtures, newest first. */ games: VeoGame[]; played: number; /** Games with a score. */ scored: number;
  won: number; drawn: number; lost: number; goalsFor: number; goalsAgainst: number; moments: number;
  /** Dated games, oldest first, in the shape the hub's charts read. */ series: MatchCount[] };

// Hub series ids: imported matches are positive and Hudl ones count down from -1, so Veo's start far below.
const SERIES_BASE = -1_000_000;

export function iso(date: Date | null): string | null {
  if (!date) return null;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** A Veo match's season: its label, else worked out from its date (a season starts in July). */
export function seasonOf(label: string | undefined, date: string | null): string {
  if (label && /^\d{4}/.test(label)) return label;
  if (!date) return label || "Unclassified";
  const [year, month] = date.split("-").map(Number), start = month >= 7 ? year : year - 1;
  return `${start}/${String((start + 1) % 100).padStart(2, "0")}`;
}
const tidy = (name: string) => name.trim().replace(/\s+/g, " ");
/** The names given, once each: "NL" and "Norton Lindsey" are one team. */
export function distinctClubs(names: (string | null | undefined)[]): string[] {
  return names.reduce<string[]>((kept, n) => (n?.trim() && !kept.some((k) => sameClub(k, n)) ? [...kept, tidy(n)] : kept), []);
}

/** Each match's club (as the Stats page reads it), and the clubs most filmed first. The player's own clubs are
 *  known names too, so titles that write one as initials ("RJ vs Town") are its matches. */
function clubsOf(veo: VeoMatch[], veoTeam: string | null, playsFor: string[] = []): { of: Map<string, string>; clubs: string[] } {
  const learnt = veoClubNames(veo, veoTeam), own = distinctClubs(playsFor).filter((c) => !learnt.some((l) => sameClub(l, c)));
  const known = [...own, ...learnt];
  const of = new Map(veo.map((m) => [m.id, veoClubOf(m, known)]));
  return { of, clubs: mostFilmed([...of.values()]) };
}
function mostFilmed(of: string[]): string[] {
  const counts = new Map<string, number>();
  for (const c of of) if (c !== "Other") counts.set(c, (counts.get(c) ?? 0) + 1);
  return [...counts.keys()].sort((a, b) => counts.get(b)! - counts.get(a)! || a.localeCompare(b));
}

/** Clubs to offer for "Plays for": the ones the library films, most filmed first, and the Veo team. */
export function veoClubChoices(veo: VeoMatch[] | undefined, veoTeam: string | null): string[] {
  const { clubs } = clubsOf(veo ?? [], veoTeam);
  return veoTeam && !clubs.some((c) => sameClub(c, veoTeam)) ? [veoTeam, ...clubs] : clubs;
}

/** The hub's dated games, oldest first, of one team or several. */
export function seriesOf(teams: { games: VeoGame[] }[]): MatchCount[] {
  return teams.flatMap((t) => t.games).filter((g) => g.date).sort((a, b) => a.date!.localeCompare(b.date!) || b.title.localeCompare(a.title))
    .map((g, i) => ({ match_id: SERIES_BASE - i, match_date: g.date!, opponent: g.opponent, moments: g.moments, href: g.href }));
}

/** A team's totals from its games. A match with no score is played but not a result. */
function teamFrom(club: string | null, games: VeoGame[]): VeoTeam {
  const team: VeoTeam = { club, games, played: games.length, scored: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, moments: 0, series: seriesOf([{ games }]) };
  for (const { score, moments } of games) {
    team.moments += moments;
    if (!score) continue;
    team.scored += 1; team.goalsFor += score.ours; team.goalsAgainst += score.theirs;
    if (score.ours > score.theirs) team.won += 1; else if (score.ours < score.theirs) team.lost += 1; else team.drawn += 1;
  }
  return team;
}

function gamesOf(veo: VeoMatch[], of: Map<string, string>, club: string, corrections: Corrections | undefined): VeoGame[] {
  return veo.flatMap((m): VeoGame[] => {
    const opponent = of.get(m.id) === club ? fixtureParts(m.title, club)?.opponent : undefined;
    if (!opponent) return [];
    const found = matchScore(veoAsHudl(m), club, corrections), date = iso(fixtureDate(m.title));
    return [{ id: m.id, title: m.title, opponent, date, season: seasonOf(m.season_label, date), score: found && { ours: found.ours, theirs: found.theirs },
      moments: m.moments?.length ?? 0, poster: m.poster_url ?? null, href: `/veo/${encodeURIComponent(m.id)}` }];
  }).sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "") || a.title.localeCompare(b.title));
}

/** One club for a player: "Plays for" when the library films it, else the Veo team, else the club filmed most in
 *  the newest season. Over every season it was a club the account last filmed a year ago (owner, 27 December 2026). */
export function veoTeamOf(veo: VeoMatch[] | undefined, playsFor: string | null | undefined, veoTeam: string | null, corrections: Corrections | undefined): VeoTeam {
  const all = veo ?? [], { of, clubs } = clubsOf(all, veoTeam, playsFor ? [playsFor] : []);
  const named = (name: string | null | undefined) => (name?.trim() ? clubs.find((c) => sameClub(c, name)) : undefined);
  const fixtures = all.filter((m) => fixtureParts(m.title)), season = (m: VeoMatch) => seasonOf(m.season_label, iso(fixtureDate(m.title)));
  const newest = fixtures.map(season).filter((s) => /^\d/.test(s)).sort().at(-1);
  const club = named(playsFor) ?? named(veoTeam) ?? mostFilmed(fixtures.filter((m) => season(m) === newest).map((m) => of.get(m.id)!))[0] ?? clubs[0] ?? null;
  return teamFrom(club, club ? gamesOf(all, of, club, corrections) : []);
}

/** Spec 1840: each of the player's teams, in their order. A team Veo has no match of is there with none, so no
 *  other club stands in for it; only a player whose one team is not filmed gets the Veo team, as before. */
export function veoTeamsOf(veo: VeoMatch[] | undefined, playsFor: string[], veoTeam: string | null, corrections: Corrections | undefined): VeoTeam[] {
  const all = veo ?? [], wanted = distinctClubs(playsFor), { of, clubs } = clubsOf(all, veoTeam, wanted);
  const filmed = (name: string) => clubs.find((c) => sameClub(c, name));
  const names = wanted.length === 1 && !filmed(wanted[0]) && veoTeam && filmed(veoTeam) ? [veoTeam] : wanted;
  return names.map((name) => { const club = filmed(name); return teamFrom(club ?? name, club ? gamesOf(all, of, club, corrections) : []); });
}

/** The seasons the teams have games in, newest first. */
export function seasonsOf(teams: VeoTeam[]): string[] {
  return [...new Set(teams.flatMap((t) => t.games.map((g) => g.season)))].sort((a, b) => Number(/^\d/.test(b)) - Number(/^\d/.test(a)) || b.localeCompare(a));
}
/** The team in one season; null is every season. */
export const inSeason = (team: VeoTeam, season: string | null): VeoTeam => (season ? teamFrom(team.club, team.games.filter((g) => g.season === season)) : team);

export type Outcome = { word: "Won" | "Drew" | "Lost"; letter: "W" | "D" | "L"; tone: string };
export function outcome(score: Score | null | undefined): Outcome | null {
  if (!score) return null;
  if (score.ours > score.theirs) return { word: "Won", letter: "W", tone: "border-ok/40 bg-ok/10 text-ok" };
  if (score.ours < score.theirs) return { word: "Lost", letter: "L", tone: "border-danger/40 bg-danger/10 text-danger" };
  return { word: "Drew", letter: "D", tone: "border-line bg-white/5 text-fg-muted" };
}
export type TeamForm = { /** The last five results, oldest first. */ last: (Outcome & { game: VeoGame })[]; cleanSheets: number; goalsAGame: number; biggestWin: VeoGame | null };
/** How a team is doing, from its games with a score; null with none. */
export function teamForm(team: VeoTeam): TeamForm | null {
  const played = team.games.filter((g) => g.score);
  if (!played.length) return null;
  const by = (g: VeoGame) => g.score!.ours - g.score!.theirs, best = played.reduce((a, b) => (by(b) > by(a) ? b : a));
  return { last: played.slice(0, 5).reverse().map((game) => ({ ...outcome(game.score)!, game })), cleanSheets: played.filter((g) => g.score!.theirs === 0).length,
    goalsAGame: Math.round((played.reduce((n, g) => n + g.score!.ours, 0) / played.length) * 10) / 10, biggestWin: by(best) > 0 ? best : null };
}
