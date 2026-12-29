import type { TrialMatch } from "../api/analysedMatches";
import type { AppTag } from "./appMatch";
import { nameKey } from "./matchPlayerNames";
import { OWN_KEYS, sameName, type Counted } from "./namedPlayer";
import type { CreditKey } from "./playerCredits";
import type { PlayerReel, PlayerReelMoment } from "./playerReel";
import { VEO_MATCH_LIMIT } from "./reelSource";

/* Spec 1850 (owner request 27 December 2026): the player reel from Veo matches. Veo names nobody; the app numbers the
 * players of a match it analysed, somebody names a number, and each moment the app credits to that number is theirs. */

/** The best of it: goals, shots and what led to them. */
export const HIGHLIGHTS = "highlights";
type Moments = Record<CreditKey, AppTag[]>;
export type PlayerGame = { match: TrialMatch; moments: Moments };

/** What the named player did in a match, or null when nobody in it carries the name. */
export function playerMoments(found: Counted, names: Record<string, string>, name: string): Moments | null {
  const players = [...found.tags.keys()].filter(p => sameName(names[nameKey(p, found.run)] ?? "", name));
  if (!players.length) return null;
  const lines = found.credits.lines.filter(l => players.includes(l.player));
  return Object.fromEntries(OWN_KEYS.map(k => [k, lines.flatMap(l => l[k])])) as Moments;
}

/** One attack is one clip: the goal, not its shot and its pass as well. */
const SAME_MOVE_S = 8;
export function clips(game: Pick<PlayerGame, "moments">, kind: string): AppTag[] {
  const { moments: m } = game, out: AppTag[] = [];
  const wanted = kind === HIGHLIGHTS ? [...m.goals, ...m.assists, ...m.shots, ...m.chances] : m[kind as CreditKey] ?? [];
  for (const tag of wanted) if (!out.some(o => o.id === tag.id || (kind === HIGHLIGHTS && Math.abs(o.time_s - tag.time_s) <= SAME_MOVE_S))) out.push(tag);
  return out.sort((a, b) => a.time_s - b.time_s);
}

export const LABELS: Record<string, string> = { [HIGHLIGHTS]: "Highlights", goals: "Goals", shots: "Shots", onTarget: "On target", assists: "Assists", chances: "Chances made", passes: "Passes",
  received: "Passes received", crosses: "Crosses", finalThird: "Into the final third", won: "Ball won", saves: "Saves" };
const last = (games: PlayerGame[], n: number) => n > 0 ? games.slice(0, n) : games;

/** `games`: newest first. */
export function veoReelMoments(games: PlayerGame[], n: number): PlayerReelMoment[] {
  return [HIGHLIGHTS, ...OWN_KEYS].map(key => ({ key, label: LABELS[key], count: last(games, n).reduce((all, g) => all + clips(g, key).length, 0) })).filter(k => k.count > 0);
}
/** The reel, oldest game first; `unclipped`: moments over what the helper cuts from one match. */
export function veoPlayerReel(games: PlayerGame[], name: string, kind: string, n: number, /** For one game picked by name. */ only?: string): PlayerReel {
  const chosen = last(games, n), items: PlayerReel["items"] = [];
  let unclipped = 0;
  for (const game of [...chosen].reverse()) {
    const ids = clips(game, kind).map(t => t.id);
    unclipped += Math.max(0, ids.length - VEO_MATCH_LIMIT);
    if (ids.length) items.push({ match_id: game.match.id, moment_ids: ids.slice(0, VEO_MATCH_LIMIT) });
  }
  const scope = only ?? (n === 1 ? "last game" : n > 1 ? `last ${n} games` : "every game");
  return { items, name: `${name}: ${(LABELS[kind] ?? kind).toLowerCase()}, ${scope}`, moments: items.reduce((all, i) => all + i.moment_ids.length, 0), games: chosen.length, unclipped };
}
