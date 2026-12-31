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
