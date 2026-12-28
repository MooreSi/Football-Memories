import { nameKey } from "./matchPlayerNames";
import { CREDIT_KEYS, type CreditKey, type Credits, type PlayerLine } from "./playerCredits";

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

/** Spec 1920: one moment. `t`: match seconds. `id`: only for the kinds a reel is made of. `on`: a shot on target. `to`: the number a pass went to. */
export type KeptMoment = { k: CreditKey; t: number; id?: string; on?: true; to?: string };
/** Spec 1890: each number's time and counts in a match, which is all My Player needs and what the server keeps. No names.
 *  `moments` is missing from numbers kept before spec 1920. */
export type PlayerNumbers = { run: string; players: Record<string, { seconds: number; counts: Record<CreditKey, number>; moments?: KeptMoment[] }> };
/** A pass received is the passer's moment, and a shot on target is among the shots. */
const MOMENT_KEYS = OWN_KEYS.filter(k => k !== "received" && k !== "onTarget");
const IN_REELS: ReadonlySet<CreditKey> = new Set(["goals", "shots", "assists", "chances", "saves"]);
function momentsOf(line: PlayerLine, receiver: Map<string, string>): KeptMoment[] {
  const target = new Set(line.onTarget.map(t => t.id));
  return MOMENT_KEYS.flatMap(k => line[k].map((tag): KeptMoment => {
    const to = k === "passes" ? receiver.get(tag.id) : undefined;
    return { k, t: Math.round(tag.time_s * 10) / 10, ...(IN_REELS.has(k) ? { id: tag.id } : {}), ...(k === "shots" && target.has(tag.id) ? { on: true as const } : {}), ...(to ? { to } : {}) };
  })).sort((a, b) => a.t - b.t || a.k.localeCompare(b.k));
}
export function numbersOf(found: Counted): PlayerNumbers {
  const lines = new Map(found.credits.lines.map(l => [l.player, l]));
  const receiver = new Map(found.credits.lines.flatMap(l => l.received.map(t => [t.id, l.player] as const)));
  return { run: found.run, players: Object.fromEntries([...found.tags.keys()].map(p => { const line = lines.get(p); return [p, { seconds: found.seconds.get(p) ?? 0,
    counts: Object.fromEntries(OWN_KEYS.map(k => [k, line?.[k].length ?? 0])) as Record<CreditKey, number>, moments: line ? momentsOf(line, receiver) : [] }]; })) };
}

const carrying = (found: PlayerNumbers, names: Record<string, string>, name: string) => Object.keys(found.players).filter(p => sameName(names[nameKey(p, found.run)] ?? "", name));
/** The named player's moments, in time order; null when nobody carries the name or the numbers were kept without moments. */
export function keptMoments(found: PlayerNumbers, names: Record<string, string>, name: string): KeptMoment[] | null {
  const theirs = carrying(found, names, name).map(p => found.players[p].moments);
  return theirs.length && theirs.every(m => m !== undefined) ? theirs.flatMap(m => m!).sort((a, b) => a.t - b.t) : null;
}

/** The named player's line in a match, or null when nobody in it carries the name. Two numbers given the
 *  same name (one player the app followed as two) are added together. */
export function ownFrom(found: PlayerNumbers, names: Record<string, string>, name: string): OwnLine | null {
  const players = carrying(found, names, name);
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
