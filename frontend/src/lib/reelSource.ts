import type { HudlMatch, HudlMoment } from "../api/hudl";
import { codeKey, sameCode } from "./codes";
import type { GoalsEntries } from "./goals";
import { fixtureDate, latestFirst } from "./hudlFixture";
import { looksLikePlayer } from "./hudlPlayer";
import { ALL_TAGGED, playerClips, playerReelMoments, playerReelRows } from "./playerReel";

/** Spec 1360 (owner request 2026-12-17): the footage of a reel, chosen in the Reel Studio.
 *  Matches, players and kinds narrow each other; several of one join. An empty list means
 *  "every": every match, every moment (or, with players, each player's own tagged moments).
 *  `left_out` holds `match/moment` ids unticked by hand. Hudl only. */
export type ReelSource = { matches: string[]; players: string[]; kinds: string[]; left_out: string[];
  /** Spec 1370: a reel is Hudl or Veo footage (the helper makes them apart). Unset is Hudl. */
  footage?: "hudl" | "veo" };
/** The helper cuts at most this many highlights from one Veo match. */
export const VEO_MATCH_LIMIT = 150;
export const EMPTY_SOURCE: ReelSource = { matches: [], players: [], kinds: [], left_out: [] };

export type KindChoice = { key: string; label: string; count: number; /** Spec 2100: the heading it is listed under, when there is one. */ group?: string };
export type SourceGroup = { match: HudlMatch; moments: HudlMoment[] };

export const leftOutKey = (matchId: string, momentId: string) => `${matchId}/${momentId}`;

/** Anything chosen at all: a reel of the whole library is never one click away. */
export const anyChoice = (s: ReelSource) => s.matches.length + s.players.length + s.kinds.length > 0;

function chosenMatches(library: HudlMatch[], source: ReelSource): HudlMatch[] {
  return source.matches.length ? library.filter((m) => source.matches.includes(m.id)) : library;
}

/** Tagged players in the chosen matches, with how many moments each is tagged in. */
export function sourcePlayers(library: HudlMatch[], source: ReelSource): KindChoice[] {
  const found = new Map<string, KindChoice>();
  for (const m of chosenMatches(library, source)) for (const t of m.moments ?? []) {
    if (!looksLikePlayer(t.category)) continue;
    const key = codeKey(t.category);
    const seen = found.get(key) ?? { key: t.category, label: t.category, count: 0 };
    seen.count += 1;
    found.set(key, seen);
  }
  // A player picked earlier stays on the list (with 0) so it can be unpicked.
  for (const p of source.players) if (!found.has(codeKey(p))) found.set(codeKey(p), { key: p, label: p, count: 0 });
  return [...found.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

/** Kinds of moment: with players, Player Lab's kinds (spec 1310); without, the matches' own codes. */
export function sourceKinds(library: HudlMatch[], source: ReelSource, club: string | null, entries: GoalsEntries = {}): KindChoice[] {
  const matches = chosenMatches(library, source);
  if (source.players.length) {
    const counts = new Map<string, KindChoice>();
    for (const p of source.players) for (const k of playerReelMoments(playerReelRows(matches, p, club, entries), p, 0)) {
      const seen = counts.get(k.key) ?? { ...k, count: 0 };
      seen.count += k.count;
      counts.set(k.key, seen);
    }
    return [...counts.values()];
  }
  const counts = new Map<string, KindChoice>();
  for (const m of matches) for (const t of m.moments ?? []) {
    if (looksLikePlayer(t.category)) continue;
    const key = codeKey(t.category);
    const seen = counts.get(key) ?? { key, label: t.category, count: 0 };
    seen.count += 1;
    counts.set(key, seen);
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

/** The moments the choice takes, match by match, oldest match first, before any is left out. */
export function sourceGroups(library: HudlMatch[], source: ReelSource, club: string | null, entries: GoalsEntries = {}): SourceGroup[] {
  if (!anyChoice(source)) return [];
  const matches = chosenMatches(library, source);
  const wanted = new Map<string, Set<string>>();
  if (source.players.length) {
    const kinds = source.kinds.length ? source.kinds : [ALL_TAGGED];
    for (const p of source.players) for (const row of playerReelRows(matches, p, club, entries)) {
      const ids = wanted.get(row.match.id) ?? new Set<string>();
      for (const k of kinds) for (const id of playerClips(row, k, p).ids) ids.add(id);
      wanted.set(row.match.id, ids);
    }
  } else {
    for (const m of matches) wanted.set(m.id, new Set((m.moments ?? [])
      .filter((t) => !source.kinds.length || source.kinds.some((k) => sameCode(k, t.category))).map((t) => t.id)));
  }
  return latestFirst(matches).reverse()
    .map((match) => ({ match, moments: (match.moments ?? []).filter((t) => wanted.get(match.id)?.has(t.id)).sort((a, b) => a.time_s - b.time_s) }))
    .filter((g) => g.moments.length > 0);
}

/** What the studio sends: each match's moments still ticked. */
export function sourceItems(groups: SourceGroup[], source: ReelSource): { match_id: string; moment_ids: string[] }[] {
  return groups
    .map((g) => ({ match_id: g.match.id, moment_ids: g.moments.filter((t) => !source.left_out.includes(leftOutKey(g.match.id, t.id))).map((t) => t.id) }))
    .filter((i) => i.moment_ids.length > 0);
}

/** "Sam Example & Alex Sample: goals, last 5 games" style names. */
export function sourceName(source: ReelSource, kinds: KindChoice[], games: number): string {
  const who = source.players.length ? [...new Set(source.players)].join(" & ") : "Highlights";
  const what = source.kinds.map((k) => kinds.find((c) => c.key === k)?.label ?? k).join(", ").toLowerCase();
  const scope = source.matches.length ? `${games} ${games === 1 ? "match" : "matches"}` : "every match";
  return [who, [what, scope].filter(Boolean).join(", ")].join(": ");
}

export function matchDate(match: HudlMatch): string {
  return fixtureDate(match.title)?.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) ?? "";
}

export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
