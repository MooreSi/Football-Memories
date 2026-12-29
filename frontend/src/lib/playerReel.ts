import type { HudlMatch } from "../api/hudl";
import { sameCode } from "./codes";
import { type GoalsEntries, matchGoals, saveTimesBySide } from "./goals";
import { codeSides } from "./matchProfile";
import { EMPTY_BOOK, type LabRow, labRows } from "./playerLab";
import { PLAYER_METRICS } from "./playerStats";

/** Spec 1310 (owner request 2026-12-15): a highlight reel of one player's moments of one
 *  kind (goals, tackles...) from their last N games. The moments are the ones Player Lab
 *  counts (labRows): goals are the owner's scorer, else the likely one; other kinds are the
 *  player's own labels or team tags during the player's tags. "Last N games" are the games
 *  the player played, newest first (owner decision 034, provisional). Hudl only. */

export const ALL_TAGGED = "tagged";
/** 0 is every game. */
export const GAME_CHOICES = [1, 3, 5, 10, 20, 0] as const;
const KINDS: { key: string; label: string }[] = [
  { key: ALL_TAGGED, label: "All their tagged moments" },
  ...PLAYER_METRICS.map((m) => ({ key: m.key as string, label: m.label })),
  { key: "saves", label: "Saves" },
  { key: "penaltiesSaved", label: "Penalties stopped" },
];

export type PlayerReelMoment = { key: string; label: string; count: number };
export type PlayerReel = {
  items: { match_id: string; moment_ids: string[] }[];
  name: string; moments: number; games: number;
  /** Moments with no clip to cut (a goal the owner added by hand). */
  unclipped: number;
};

/** A game the player played, and the clips of their saves in it (keepers only). */
export type ReelRow = LabRow & { saveIds: string[] };

export function playerReelRows(library: HudlMatch[] | undefined, name: string, club: string | null, entries: GoalsEntries = {}): ReelRow[] {
  if (!name) return [];
  return labRows(library ?? [], name, null, club, EMPTY_BOOK, entries).map((row) => ({ ...row, saveIds: saveIds(row, name, club, entries) }));
}

/** The opposition's shots on target the player saved: the save times the goals module
 *  works out (shots on target that were not goals), in the player's spells in goal, or all
 *  of them when the owner named the player the match's one keeper. */
function saveIds(row: LabRow, name: string, club: string | null, entries: GoalsEntries): string[] {
  const moments = row.match.moments ?? [];
  const times = saveTimesBySide(moments, club).ours ?? [];
  if (!times.length) return [];
  const goals = matchGoals(row.match, club, entries[row.match.id]);
  const spells = goals.spells.filter((s) => sameCode(s.name, name));
  const named = goals.keepers.filter((k) => k.name);
  const onlyKeeper = named.length === 1 && sameCode(named[0].name!, name);
  const mine = times.filter((at) => spells.length ? spells.some((s) => at >= s.from_s && (s.to_s === null || at < s.to_s)) : onlyKeeper);
  const place = codeSides(moments, club);
  const shots = moments.filter((m) => { const p = place(m.category); return p.side === "theirs" && p.stem === "ON TARGET"; });
  return [...new Set(mine.flatMap((at) => shots.filter((m) => m.time_s <= at && at <= m.time_s + Math.max(0, m.duration_s)).map((m) => m.id)))];
}

const window = (rows: ReelRow[], games: number) => (games > 0 ? rows.slice(0, games) : rows);

/** The match's own moments for one kind, in match order; and how many had no clip. */
export function playerClips(row: ReelRow, kind: string, name: string): { ids: string[]; unclipped: number } {
  const moments = row.match.moments ?? [];
  if (kind === "saves") {
    const at = new Map(moments.map((m) => [m.id, m.time_s]));
    return { ids: [...row.saveIds].sort((a, b) => at.get(a)! - at.get(b)!), unclipped: 0 };
  }
  if (kind === ALL_TAGGED) {
    return { ids: moments.filter((m) => sameCode(m.category, name)).sort((a, b) => a.time_s - b.time_s).map((m) => m.id), unclipped: 0 };
  }
  const byId = new Map(moments.map((m) => [m.id, m]));
  const wanted = (row.stats[kind]?.clips ?? []).map((c) => c.id.replace(/#\d+$/, ""));
  // A label repeated on one clip is one action each time, but the clip plays once.
  const ids = [...new Set(wanted.filter((id) => byId.has(id)))].sort((a, b) => byId.get(a)!.time_s - byId.get(b)!.time_s);
  return { ids, unclipped: new Set(wanted.filter((id) => !byId.has(id))).size };
}

export function playerReelMoments(rows: ReelRow[], name: string, games: number): PlayerReelMoment[] {
  const chosen = window(rows, games);
  return KINDS.map((k) => ({ ...k, count: chosen.reduce((n, r) => n + playerClips(r, k.key, name).ids.length, 0) }))
    .filter((k) => k.count > 0);
}

export function playerReel(rows: ReelRow[], name: string, kind: string, games: number, /** For one game picked by name. */ only?: string): PlayerReel {
  const chosen = window(rows, games);
  const items: PlayerReel["items"] = [];
  let unclipped = 0;
  for (const row of [...chosen].reverse()) {
    const found = playerClips(row, kind, name);
    unclipped += found.unclipped;
    if (found.ids.length) items.push({ match_id: row.match.id, moment_ids: found.ids });
  }
  const label = (KINDS.find((k) => k.key === kind)?.label ?? kind).toLowerCase();
  const scope = only ?? (games === 1 ? "last game" : games > 1 ? `last ${games} games` : "every game");
  return { items, name: `${name}: ${kind === ALL_TAGGED ? "highlights" : label}, ${scope}`, moments: items.reduce((n, i) => n + i.moment_ids.length, 0), games: chosen.length, unclipped };
}
