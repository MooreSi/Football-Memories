import type { MatchPlayers } from "../components/analysed/matchPlayers";
import type { AppTag } from "./appMatch";
import { NO_COUNTS, rateStretches, STATS, type Baselines, type PlayerGame, type Position, type Rating } from "./matchRating";
import { guessFormat, kickOffPositions, positionQuestions, stretchesOf, type Question, type Saved, type Seen, type Settled, type Stretch } from "./playerPositions";

/* Spec 2550: every one of our players' rating for a match, from the positions saved in Player Tags (else the one each
 * took at the first kick-off), and the questions about a move the coach may have made. */

export type PlayerRating = { player: string; stretches: Stretch[]; /** Somebody chose the positions; else the kick-off guess. */ chosen: boolean; rating: Rating };
/** How many a side the match was: what somebody chose, else the app's count (`sure` false: it asks). */
export type MatchFormat = { players: number | null; chosen: boolean; sure: boolean; seen: number };
export type MatchRatings = { players: PlayerRating[]; questions: Question[]; start: Map<string, Position | null>; format: MatchFormat };

const overlap = (spells: [number, number][], from: number, to: number) => spells.reduce((sum, [a, b]) => sum + Math.max(0, Math.min(b, to) - Math.max(a, from)), 0);

/** One player's games, one a stretch: what was counted for him in it and the minutes the app saw him in it. */
export function stretchGames(found: MatchPlayers, analytics: AppTag[], player: string, stretches: Stretch[]): { position: Position; game: PlayerGame }[] {
  const line = found.credits.lines.find(l => l.player === player), spells = found.spells?.get(player) ?? [];
  const seen = spells.length ? spells : [];
  return stretches.map((s, i) => {
    const from = s.from_s === 0 ? -Infinity : s.from_s, to = stretches[i + 1]?.from_s ?? Infinity;
    const inside = (t: number) => t >= from && t < to, on = (t: number) => inside(t) && seen.some(([a, b]) => t >= a && t <= b);
    const counts = { ...NO_COUNTS };
    for (const k of STATS) if (k !== "for" && k !== "against") counts[k] = (line?.[k] ?? []).filter(t => inside(t.time_s)).length;
    counts.for = analytics.filter(t => t.type === "goal" && t.team === "own" && on(t.time_s)).length;
    counts.against = analytics.filter(t => t.type === "goal" && t.team === "opponent" && on(t.time_s)).length;
    const minutes = (stretches.length === 1 ? found.seconds.get(player) ?? 0 : overlap(seen, from, to)) / 60;
    return { position: s.position, game: { minutes, counts } };
  });
}

/** Where our players were, for the positions; null when the match has no whole-pitch view to read it from. */
export function seenOf(found: MatchPlayers): Seen | null {
  if (!found.where || found.kickOff === undefined || found.end === undefined) return null;
  return { kickOff: found.kickOff, end: found.end, where: found.where, whole: found.movement };
}

export function matchRatings(found: MatchPlayers, analytics: AppTag[], players: string[], saved: Saved, settled: Settled, base: Baselines, chosen: number | null = null): MatchRatings {
  const seen = seenOf(found), start = seen ? kickOffPositions(seen) : new Map<string, Position | null>();
  const guess = seen ? guessFormat(seen) : { players: null, sure: false, seen: 0 };
  const format: MatchFormat = chosen ? { players: chosen, chosen: true, sure: true, seen: guess.seen } : { ...guess, chosen: false };
  const out = players.map(player => {
    const { stretches, chosen } = stretchesOf(player, saved, start);
    const rating: Rating = stretches.length ? rateStretches(stretchGames(found, analytics, player, stretches), base, format.players) : { none: "nothing" };
    return { player, stretches, chosen, rating };
  });
  return { players: out, questions: seen ? positionQuestions(seen, saved, settled).filter(q => players.includes(q.player)) : [], start, format };
}

/** Spec 2570: one named player's rating for a game, as Player Tags rates him, every one of the app's numbers carrying
 *  his name in the match together. `player` is the number seen longest, whose positions the working shows. */
export type NamedRating = { rating: Rating; player: string; stretches: Stretch[]; /** Every number's positions were chosen or answered. */ chosen: boolean;
  format: number | null; /** Questions about a move of his still open in Player Tags. */ questions: number };
export function namedRating(found: MatchPlayers, analytics: AppTag[], ids: string[], saved: Saved, settled: Settled, base: Baselines, chosen: number | null = null): NamedRating {
  return namedFromKept(keptRatings(found, analytics, ids, saved, settled, chosen), ids, base);
}

/** Spec 2580 (owner, 1 January 2027): "work out the player ratings for every player for every match analysed and
 *  store this". What the server keeps of a match's ratings (`server/playerNumbers.ts`): each number's positions and
 *  what was counted for him in each, so a page rates him without working the match out again. */
export type KeptPlayer = { stretches: Stretch[]; chosen: boolean; /** Seconds the app saw him. */ seconds: number; games: { position: Position; game: PlayerGame }[] };
export type KeptRatings = { format: number | null; players: Record<string, KeptPlayer>; /** Moves still to settle in Player Tags. */ questions: { player: string; at_s: number }[] };

export function keptRatings(found: MatchPlayers, analytics: AppTag[], players: string[], saved: Saved, settled: Settled, chosen: number | null = null): KeptRatings {
  const seen = seenOf(found), start = seen ? kickOffPositions(seen) : new Map<string, Position | null>();
  const format = chosen ?? (seen ? guessFormat(seen).players : null);
  const kept = players.map(player => { const { stretches, chosen } = stretchesOf(player, saved, start);
    return [player, { stretches, chosen, seconds: found.seconds.get(player) ?? 0, games: stretches.length ? stretchGames(found, analytics, player, stretches) : [] }] as const; });
  const questions = seen ? positionQuestions(seen, saved, settled).filter(q => players.includes(q.player)).map(q => ({ player: q.player, at_s: q.at_s })) : [];
  return { format, players: Object.fromEntries(kept), questions };
}

/** One named player's rating for a game from what was kept: every number carrying his name together. */
export function namedFromKept(kept: KeptRatings, ids: string[], base: Baselines): NamedRating {
  const mine = ids.flatMap(id => kept.players[id] ? [{ id, ...kept.players[id] }] : []);
  const parts = mine.flatMap(p => p.games), longest = [...mine].sort((a, b) => b.seconds - a.seconds)[0];
  return { rating: parts.length ? rateStretches(parts, base, kept.format) : { none: "nothing" }, player: longest?.id ?? ids[0], stretches: longest?.stretches ?? [],
    chosen: mine.length > 0 && mine.every(p => p.chosen), format: kept.format, questions: kept.questions.filter(q => ids.includes(q.player)).length };
}

/** The games rated, their average and the best; a game too short to rate is not one of them. */
export function ratingSummary(ratings: Rating[]): { games: number; average: number | null; best: number | null } {
  const rated = ratings.flatMap(r => "rating" in r ? [r.rating] : []);
  if (!rated.length) return { games: 0, average: null, best: null };
  return { games: rated.length, average: Math.round(rated.reduce((a, b) => a + b, 0) / rated.length * 10) / 10, best: Math.max(...rated) };
}
