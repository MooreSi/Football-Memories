import { nameKey } from "./matchPlayerNames";
import { CREDIT_KEYS, type CreditKey, type Credits } from "./playerCredits";

/* Spec 1680: My Player's own numbers in a match the app analysed. The app numbers the players and never
 * names one; somebody types a name for a number in the match's Player Stats (spec 1630), and a number
 * carrying My Player's name is theirs. The counts are the match page's own, added up and nothing more. */

/** What is needed of a match's players (`MatchPlayers`) to count for one of them. */
export type Counted = { credits: Credits; tags: Map<string, number>; seconds: Map<string, number>; run: string };
/** One match for the named player: the numbers that carry the name, the time on the pitch and each count. */
export type OwnLine = { players: string[]; seconds: number; counts: Record<CreditKey, number> };
/** In the order Player Stats lists them. */
export const OWN_KEYS: CreditKey[] = ["goals", "shots", "onTarget", "assists", "chances", ...CREDIT_KEYS, "won", "saves"];

const fold = (name: string) => name.normalize("NFKC").trim().split(/\s+/).join(" ").toLocaleLowerCase();
/** The same name whatever its case or spacing. Part of a name is not the name: two boys can share a first name. */
export const sameName = (a: string, b: string): boolean => fold(a) !== "" && fold(a) === fold(b);
const sum = (values: number[]) => values.reduce((all, v) => all + v, 0);

/** The named player's line in a match, or null when nobody in it carries the name. Two numbers given the
 *  same name (one player the app followed as two) are added together. */
export function ownLine(found: Counted, names: Record<string, string>, name: string): OwnLine | null {
  const players = [...found.tags.keys()].filter(p => sameName(names[nameKey(p, found.run)] ?? "", name));
  if (!players.length) return null;
  const lines = found.credits.lines.filter(l => players.includes(l.player));
  return { players, seconds: sum(players.map(p => found.seconds.get(p) ?? 0)),
    counts: Object.fromEntries(OWN_KEYS.map(k => [k, sum(lines.map(l => l[k].length))])) as Record<CreditKey, number> };
}

export function ownTotals(lines: OwnLine[]): Record<CreditKey, number> {
  return Object.fromEntries(OWN_KEYS.map(k => [k, sum(lines.map(l => l.counts[k]))])) as Record<CreditKey, number>;
}
