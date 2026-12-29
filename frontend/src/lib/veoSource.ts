import type { TrialMatch } from "../api/analysedMatches";
import type { HudlMatch } from "../api/hudl";
import type { AppTag } from "./appMatch";
import { latestFirst, titleAndDate } from "./hudlFixture";
import { nameKey } from "./matchPlayerNames";
import { type Counted, OWN_KEYS, sameName } from "./namedPlayer";
import type { CreditKey } from "./playerCredits";
import type { KindChoice, ReelSource, SourceGroup } from "./reelSource";
import { trialFootage } from "./trialFootage";
import { clips, HIGHLIGHTS, LABELS } from "./veoPlayerReel";

/* Spec 2100 (owner request 29 December 2026): players in the Reel Studio's Veo footage. Veo names nobody, but the app
 * numbers the players of a match it analysed: each is listed by the name somebody gave the number, otherwise by the shirt. */

/** A picked game's players: who did what in it, and the names given to them. */
export type VeoSquad = { match: TrialMatch; found: Counted; names: Record<string, string> };
/** The picked games the app analysed: picked as the analysed match, or as the Veo match it was made from. Newest first. */
export const analysedOf = (trials: TrialMatch[], picked: string[]): TrialMatch[] => latestFirst(trials.filter((t) => picked.includes(t.id) || picked.includes(t.record.veo_match_id)));

const NAMED = "n:";
const shirtKey = (match: string, player: string) => `${match}#${player}`;
/** Picked players the games now picked can still have; a shirt belongs to its own game. */
export const stillPicked = (players: string[], games: TrialMatch[]) => !games.length ? [] : players.filter((p) => p.startsWith(NAMED) || games.some((g) => p.startsWith(`${g.id}#`)));

type Moments = Record<CreditKey, AppTag[]>;
type Entry = { key: string; label: string; /** The one game a shirt nobody has named belongs to. */ group?: string; games: { match: TrialMatch; moments: Moments }[] };
/** A pass received is the passer's moment, so it is a kind to ask for and not part of everything the player did. */
const OWN = OWN_KEYS.filter((k) => k !== "received");

const shirtLabel = (player: string, found?: Counted) => player === "gk" ? "Goalkeeper" : !player.startsWith("x") ? `Shirt ${player}` : found?.tags.has(player) ? `Player ${found.tags.get(player)}, shirt not read` : "Shirt not read";

function entries(squads: VeoSquad[]): Entry[] {
  const all: Entry[] = [];
  for (const { match, found, names } of squads) {
    // Only what the match's footage lists can be cut.
    const there = new Set(trialFootage(match).map((m) => m.id));
    for (const line of found.credits.lines) {
      const moments = Object.fromEntries(OWN_KEYS.map((k) => [k, line[k].filter((t) => there.has(t.id))])) as Moments;
      const name = (names[nameKey(line.player, found.run)] ?? "").trim();
      let entry = name ? all.find((e) => e.key.startsWith(NAMED) && sameName(e.label, name)) : undefined;
      if (!entry) {
        entry = name ? { key: `${NAMED}${name}`, label: name, games: [] }
          : { key: shirtKey(match.id, line.player), label: shirtLabel(line.player, found), ...(squads.length > 1 ? { group: titleAndDate(match.title) } : {}), games: [] };
        all.push(entry);
      }
      const same = entry.games.find((g) => g.match.id === match.id);
      // One player the app followed as two numbers, both given the name.
      if (same) for (const k of OWN_KEYS) same.moments[k] = [...same.moments[k], ...moments[k]];
      else entry.games.push({ match, moments });
    }
  }
  return all;
}

const idsOf = (game: Entry["games"][number], kinds: string[]) => new Set((kinds.length ? kinds : OWN).flatMap((k) => clips(game, k).map((t) => t.id)));
const chosen = (all: Entry[], picked: string[]) => all.filter((e) => picked.some((p) => p === e.key || (p.startsWith(NAMED) && e.key.startsWith(NAMED) && sameName(p.slice(NAMED.length), e.label))));

/** What to show for a picked player's key. */
export const playerLabel = (key: string, players: KindChoice[]): string => players.find((p) => p.key === key)?.label ?? (key.startsWith(NAMED) ? key.slice(NAMED.length) : shirtLabel(key.slice(key.indexOf("#") + 1)));

/** Named players, those with the most moments first; then each game's shirts in order, the goalkeeper first and the unread last. */
export function veoPlayers(squads: VeoSquad[], picked: string[]): KindChoice[] {
  const list = entries(squads).map((e): KindChoice => ({ key: picked.find((p) => chosen([e], [p]).length) ?? e.key, label: e.label, count: e.games.reduce((n, g) => n + idsOf(g, []).size, 0), ...(e.group ? { group: e.group } : {}) }));
  for (const key of picked) if (!list.some((p) => p.key === key)) list.push({ key, label: playerLabel(key, []), count: 0 });
  const shown = list.filter((p) => p.count > 0 || picked.includes(p.key)), games = [...new Set(shown.map((p) => p.group))];
  const named = (p: KindChoice) => p.key.startsWith(NAMED), place = (p: KindChoice) => p.label === "Goalkeeper" ? 0 : p.label.startsWith("Shirt ") ? 1 : 2;
  return shown.sort((a, b) => Number(named(b)) - Number(named(a)) || (named(a) ? b.count - a.count : games.indexOf(a.group) - games.indexOf(b.group) || place(a) - place(b))
    || a.label.localeCompare(b.label, undefined, { numeric: true }));
}

/** What the picked players did, each moment once. */
export function veoPlayerKinds(squads: VeoSquad[], picked: string[]): KindChoice[] {
  const mine = chosen(entries(squads), picked);
  return [HIGHLIGHTS, ...OWN_KEYS].map((key) => ({ key, label: LABELS[key], count: new Set(mine.flatMap((e) => e.games.flatMap((g) => [...idsOf(g, [key])].map((id) => `${g.match.id}/${id}`)))).size }))
    .filter((k) => k.count > 0);
}

/** The picked players' moments of the picked kinds, oldest match first; no kind picked is everything they did. */
export function veoPlayerGroups(library: HudlMatch[], squads: VeoSquad[], source: ReelSource): SourceGroup[] {
  const mine = chosen(entries(squads), source.players), wanted = new Map<string, Set<string>>();
  for (const e of mine) for (const g of e.games) wanted.set(g.match.id, new Set([...(wanted.get(g.match.id) ?? []), ...idsOf(g, source.kinds)]));
  return latestFirst(library.filter((m) => wanted.has(m.id))).reverse()
    .map((match) => ({ match, moments: (match.moments ?? []).filter((t) => wanted.get(match.id)!.has(t.id)).sort((a, b) => a.time_s - b.time_s) }))
    .filter((g) => g.moments.length > 0);
}
