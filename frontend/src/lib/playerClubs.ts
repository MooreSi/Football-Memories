import type { PlayerProfile } from "../api/types";

/** Spec 1840: how many teams a player can have (the API's limit too). */
export const MOST_CLUBS = 4;
/** The player's teams, "Plays for" first. */
export const playerClubs = (p: Pick<PlayerProfile, "club_name" | "clubs">): string[] => (p.clubs?.length ? p.clubs : p.club_name ? [p.club_name] : []);
/** What a save sends: the first team is "Plays for", which the rest of the app reads. */
export function clubsToSave(typed: string[]): { club_name: string; clubs: string[] } {
  const clubs = typed.map((c) => c.trim()).filter(Boolean);
  return { club_name: clubs[0] ?? "", clubs };
}
