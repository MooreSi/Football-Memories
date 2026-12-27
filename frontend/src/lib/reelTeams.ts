import { useMemo } from "react";
import { TRIAL_PREFIX } from "../api/analysedMatches";
import { useVeoLibrary } from "../api/veo";
import { resolveClub, sameClub } from "./clubs";
import { ageSide } from "./hudlFixture";
import { useVeoTeam } from "./useHomeTeams";
import { knownClub, titleSides, veoClubNames } from "./veoClubs";

/* Spec 1850 (owner request 27 December 2026): the Reel Studio reads both teams from a Veo match's own name. The
 * side named first is the home team, and either may be ours: the score and the stats follow it. */

export type ReelTeams = { home: string; away: string; /** Which of the two is ours. */ ours: "home" | "away" };
type Titled = { id?: string; title: string; team?: unknown };

/** The two teams of a match's title, home first; null when the title names no fixture. `known`: the account's
 *  clubs; `setting`: the saved Veo team, for a side written only as an age group. */
export function titleTeams(match: Titled, known: string[], setting: string | null): ReelTeams | null {
  const pair = titleSides(match.title);
  if (!pair) return null;
  const club = (side: string) => ageSide(side) ? setting ?? "Home" : knownClub(side, known) ?? resolveClub(side);
  const [home, away] = [club(pair[0]), club(pair[1])];
  // A match the app analysed says which team is ours; otherwise a known club is, the first side before the second.
  const own = match.id?.startsWith(TRIAL_PREFIX) && typeof match.team === "string" ? match.team : null;
  if (own) return { home, away, ours: sameClub(own, away) && !sameClub(own, home) ? "away" : "home" };
  const first = ageSide(pair[0]) || knownClub(pair[0], known) !== null;
  return { home, away, ours: !first && knownClub(pair[1], known) !== null ? "away" : "home" };
}

export function useTitleTeams(): (match: Titled | undefined | null) => ReelTeams | null {
  const library = useVeoLibrary(), setting = useVeoTeam();
  const known = useMemo(() => veoClubNames(library.data ?? [], setting), [library.data, setting]);
  return match => match ? titleTeams(match, known, setting) : null;
}

/** The names typed for this reel, by the name the match gave; a blank one is as it was. */
export type TeamNames = Record<string, string>;
export const calledIn = (names: TeamNames) => (team: string): string => names[team]?.trim() || team;
