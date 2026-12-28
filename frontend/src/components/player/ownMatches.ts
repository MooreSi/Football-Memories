import { fixtureDate, fixtureParts } from "../../lib/hudlFixture";
import { teamOfMatch } from "../../lib/ownByTeam";
import type { OwnMatchMoments } from "../../lib/ownMoments";
import { iso, seasonOf } from "../../lib/veoPlayer";
import type { NamedNumbers } from "./useNamedNumbers";

/** Spec 1920: the player's analysed matches with their moments, newest first; a match whose numbers were kept without moments is left out. */
export function ownMatchesOf(rows: NamedNumbers["rows"], clubs: string[]): OwnMatchMoments[] {
  return rows.flatMap(({ match, line, moments, names, run }) => {
    if (!moments) return [];
    const club = teamOfMatch(match, clubs), date = iso(fixtureDate(match.title)) ?? "";
    return [{ id: match.id, record: match.record.id, date, season: seasonOf(match.season_label, date || null), club, opponent: fixtureParts(match.title, club)?.opponent ?? match.title,
      poster: match.poster_url, seconds: line.seconds, moments, names, run }];
  });
}
