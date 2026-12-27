import type { AppTag } from "../../lib/appMatch";
import { nameKey } from "../../lib/matchPlayerNames";
import { KEEPER } from "../videoLab/squadNumbers";
import type { MatchPlayers } from "./matchPlayers";

/* Spec 1870 (owner, 27 December 2026: "above this like hudl the player names and if those names are not available use
 * their shirt numbers"): the match page's list of players, each with the moments the app is sure are his. */
type Found = Pick<MatchPlayers, "tags" | "run" | "by">;
export type RailPlayer = { player: string; label: string; /** His shirt, beside a name. */ shirt: string; count: number };

const place = (player: string) => player === KEEPER ? 0 : Number(player) || 1000;

export function railPlayers(found: Found | null | undefined, tags: Pick<AppTag, "id">[], names: Record<string, string> = {}): RailPlayer[] {
  if (!found) return [];
  const counts = new Map<string, number>();
  for (const t of tags) { const player = found.by.get(t.id); if (player) counts.set(player, (counts.get(player) ?? 0) + 1); }
  const read = (player: string) => player !== KEEPER && !player.startsWith("x");
  return [...found.tags].sort(([a, m], [b, n]) => place(a) - place(b) || m - n).map(([player, number]) => {
    const name = names[nameKey(player, found.run)];
    return { player, label: name || (player === KEEPER ? "Goalkeeper" : read(player) ? `Shirt ${player}` : `Player ${number}`), shirt: name && read(player) ? player : "", count: counts.get(player) ?? 0 };
  });
}

/** The moments of any of the players picked; all of them when none is. */
export function ofPlayers<T extends { id: string }>(tags: T[], picked: string[], found: Pick<Found, "by"> | null | undefined): T[] {
  return picked.length && found ? tags.filter(t => picked.includes(found.by.get(t.id) ?? "")) : tags;
}
