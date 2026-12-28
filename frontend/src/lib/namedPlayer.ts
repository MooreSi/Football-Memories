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

/** Spec 1890: each number's time and counts in a match, which is all My Player needs and what the server keeps. No names. */
export type PlayerNumbers = { run: string; players: Record<string, { seconds: number; counts: Record<CreditKey, number> }> };
export function numbersOf(found: Counted): PlayerNumbers {
  const lines = new Map(found.credits.lines.map(l => [l.player, l]));
  return { run: found.run, players: Object.fromEntries([...found.tags.keys()].map(p => [p, { seconds: found.seconds.get(p) ?? 0,
    counts: Object.fromEntries(OWN_KEYS.map(k => [k, lines.get(p)?.[k].length ?? 0])) as Record<CreditKey, number> }])) };
}

/** The named player's line in a match, or null when nobody in it carries the name. Two numbers given the
 *  same name (one player the app followed as two) are added together. */
export function ownFrom(found: PlayerNumbers, names: Record<string, string>, name: string): OwnLine | null {
  const players = Object.keys(found.players).filter(p => sameName(names[nameKey(p, found.run)] ?? "", name));
  if (!players.length) return null;
  const theirs = players.map(p => found.players[p]);
  return { players, seconds: sum(theirs.map(t => t.seconds)),
    counts: Object.fromEntries(OWN_KEYS.map(k => [k, sum(theirs.map(t => t.counts[k]))])) as Record<CreditKey, number> };
}

export const ownLine = (found: Counted, names: Record<string, string>, name: string): OwnLine | null => ownFrom(numbersOf(found), names, name);

/** Spec 1910: the player's own moments, each once. A pass received is the passer's moment and a shot on target is
 *  already among the shots, as in the match page's list of players. */
export const momentsIn = (line: OwnLine): number => sum(OWN_KEYS.filter(k => k !== "received" && k !== "onTarget").map(k => line.counts[k]));

export function ownTotals(lines: OwnLine[]): Record<CreditKey, number> {
  return Object.fromEntries(OWN_KEYS.map(k => [k, sum(lines.map(l => l.counts[k]))])) as Record<CreditKey, number>;
}
