import { shownAs } from "../videoLab/useSquadNumbers";

/** Owner decision 045 (30 December 2026): in a match where no shirt of ours was read, no number is drawn over our players,
 *  and this line says why. `tags`: the match's players as `matchPlayers` gives them. */
export function ShirtsNotRead({ tags }: { tags?: Map<string, number> }) {
  if (!tags?.size || shownAs("shirts", tags.keys()) === "shirts") return null;
  return <p role="note" className="px-1 text-xs text-fg-muted">No shirt number has been read in this match yet, so no numbers are shown over our players. They appear by themselves once the shirts are read.</p>;
}
