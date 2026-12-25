import type { VeoMatch } from "../api/veo";
import { sameClub } from "./clubs";
import { fixtureDate, fixtureParts } from "./hudlFixture";
import { type Corrections, type Score, matchScore } from "./matchScore";
import type { MatchCount } from "./records";
import { veoAsHudl } from "./veoAsHudl";
import { veoClubNames, veoClubOf } from "./veoClubs";

/* Spec 1670: what a Veo library can say about a player typed in by hand. Veo does not say whose
 * moment it is, so everything here is the club's: games, results and Veo's own moments. */

export type VeoGame = { id: string; title: string; opponent: string; date: string | null; season: string; score: Score | null;
  /** Veo's moments in the match: the team's. */ moments: number; poster: string | null; href: string };
export type VeoTeam = { club: string | null; /** Fixtures, newest first. */ games: VeoGame[]; played: number; /** Games with a score. */ scored: number;
  won: number; drawn: number; lost: number; goalsFor: number; goalsAgainst: number; moments: number;
  /** Dated games, oldest first, in the shape the hub's charts read. */ series: MatchCount[] };

// Hub series ids: imported matches are positive and Hudl ones count down from -1, so Veo's start far below.
const SERIES_BASE = -1_000_000;

function iso(date: Date | null): string | null {
  if (!date) return null;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** Each match's club (as the Stats page reads it), and the clubs most filmed first. The player's own club is a
 *  known name too, so titles that write it as initials ("RJ vs Town") are its matches. */
function clubsOf(veo: VeoMatch[], veoTeam: string | null, playsFor?: string | null): { of: Map<string, string>; clubs: string[] } {
  const learnt = veoClubNames(veo, veoTeam), own = playsFor?.trim().replace(/\s+/g, " ");
  const known = own && !learnt.some((c) => sameClub(c, own)) ? [own, ...learnt] : learnt;
  const of = new Map(veo.map((m) => [m.id, veoClubOf(m, known)]));
  const counts = new Map<string, number>();
  for (const c of of.values()) if (c !== "Other") counts.set(c, (counts.get(c) ?? 0) + 1);
  return { of, clubs: [...counts.keys()].sort((a, b) => counts.get(b)! - counts.get(a)! || a.localeCompare(b)) };
}

/** Clubs to offer for "Plays for": the ones the library films, most filmed first, and the Veo team. */
export function veoClubChoices(veo: VeoMatch[] | undefined, veoTeam: string | null): string[] {
  const { clubs } = clubsOf(veo ?? [], veoTeam);
  return veoTeam && !clubs.some((c) => sameClub(c, veoTeam)) ? [veoTeam, ...clubs] : clubs;
}

/** The player's club on Veo: "Plays for" when the library films it, else the Veo team, else the club
 *  filmed most; and that club's fixtures. A match with no score is played but not a result. */
export function veoTeamOf(veo: VeoMatch[] | undefined, playsFor: string | null | undefined, veoTeam: string | null, corrections: Corrections | undefined): VeoTeam {
  const all = veo ?? [], { of, clubs } = clubsOf(all, veoTeam, playsFor);
  const named = (name: string | null | undefined) => (name?.trim() ? clubs.find((c) => sameClub(c, name)) : undefined);
  const club = named(playsFor) ?? named(veoTeam) ?? clubs[0] ?? null;
  const team: VeoTeam = { club, games: [], played: 0, scored: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, moments: 0, series: [] };
  if (!club) return team;
  for (const m of all) {
    const opponent = of.get(m.id) === club ? fixtureParts(m.title, club)?.opponent : undefined;
    if (!opponent) continue;
    const found = matchScore(veoAsHudl(m), club, corrections), score = found && { ours: found.ours, theirs: found.theirs };
    team.games.push({ id: m.id, title: m.title, opponent, date: iso(fixtureDate(m.title)), season: m.season_label || "Unclassified", score,
      moments: m.moments?.length ?? 0, poster: m.poster_url ?? null, href: `/veo/${encodeURIComponent(m.id)}` });
    team.played += 1; team.moments += m.moments?.length ?? 0;
    if (!score) continue;
    team.scored += 1; team.goalsFor += score.ours; team.goalsAgainst += score.theirs;
    if (score.ours > score.theirs) team.won += 1; else if (score.ours < score.theirs) team.lost += 1; else team.drawn += 1;
  }
  team.games.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "") || a.title.localeCompare(b.title));
  team.series = team.games.filter((g) => g.date).reverse()
    .map((g, i) => ({ match_id: SERIES_BASE - i, match_date: g.date!, opponent: g.opponent, moments: g.moments, href: g.href }));
  return team;
}
