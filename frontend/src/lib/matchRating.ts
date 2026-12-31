import type { AppTag } from "./appMatch";
import type { Movement } from "./playerMovement";
import { KEEPER } from "../components/videoLab/squadNumbers";

/* Spec 2550 (owner, 31 December 2026): a match rating out of 10 for each of our players, judged against the position
 * they played, with every step of the sum shown. Design from reports/Position aware player match ratings.md:
 *  1. each counted moment earns points by position (FPL's shape: goals and assists large, passes small; a defender is
 *     paid more for winning the ball back and loses more for goals let in while on the pitch);
 *  2. each stat is multiplied by how often the app's film checks found it right, and one the checks call rough, or
 *     that has not been checked, moves the rating by half a point at most;
 *  3. points a minute seen are compared with the average for the position over the published matches, and pulled
 *     towards it when somebody was seen for little of the match;
 *  4. 6.5 is an average game for the position; above it a spread is a point, below it half a point; 5 to 10.
 * Distance covered is left out: it says more about how old and how grown a child is than how well they played. */

export const POSITIONS = ["goalkeeper", "centre_back", "full_back", "midfielder", "winger", "striker"] as const;
export type Position = typeof POSITIONS[number];
/** The few letters beside a player's number on the video. */
export const POSITION_SHORT: Record<Position, string> = { goalkeeper: "GK", centre_back: "CB", full_back: "FB", midfielder: "MF", winger: "W", striker: "ST" };
export const POSITION_LABEL: Record<Position, string> = {
  goalkeeper: "Goalkeeper", centre_back: "Centre-back", full_back: "Full-back", midfielder: "Midfielder", winger: "Winger", striker: "Striker" };

export const STATS = ["goals", "assists", "chances", "shots", "onTarget", "passes", "received", "finalThird", "crosses", "won", "saves", "for", "against"] as const;
export type Stat = typeof STATS[number];
export type Counts = Record<Stat, number>;
export const NO_COUNTS: Counts = Object.fromEntries(STATS.map(s => [s, 0])) as Counts;
/** One player's match: minutes the app saw him, and what it counted for him. */
export type PlayerGame = { minutes: number; counts: Counts };

export const STAT_LABEL: Record<Stat, string> = {
  goals: "Goals", assists: "Assists", chances: "Chances made", shots: "Shots", onTarget: "Shots on target", passes: "Passes",
  received: "Passes received", finalThird: "Into the final third", crosses: "Crosses", won: "Balls won", saves: "Saves",
  for: "Team goals while on", against: "Goals let in while on" };
export type Group = "Scoring" | "Creating" | "Passing" | "Defending" | "Goalkeeping";
export const GROUP: Record<Stat, Group> = {
  goals: "Scoring", shots: "Scoring", onTarget: "Scoring", assists: "Creating", chances: "Creating", crosses: "Creating", finalThird: "Creating",
  passes: "Passing", received: "Passing", for: "Passing", won: "Defending", against: "Defending", saves: "Goalkeeping" };

//                                    GK     CB     FB     MF     W      ST
const P = (gk: number, cb: number, fb: number, mf: number, w: number, st: number): Record<Position, number> =>
  ({ goalkeeper: gk, centre_back: cb, full_back: fb, midfielder: mf, winger: w, striker: st });
/** Points for one of a stat, by position (report, step 1). A goal is the same for everybody: the comparison with the
 *  position's average already makes a defender's goal move his rating more than a striker's. */
export const POINTS: Record<Stat, Record<Position, number>> = {
  goals: P(6, 6, 6, 6, 6, 6), assists: P(4, 4, 4, 4, 4, 4), chances: P(2, 2, 2, 2, 2, 2),
  shots: P(0.5, 0.5, 0.5, 0.5, 1, 1), onTarget: P(0.5, 0.5, 0.5, 0.5, 1, 1),
  passes: P(0.15, 0.15, 0.1, 0.15, 0.1, 0.05), received: P(0.05, 0.05, 0.1, 0.1, 0.15, 0.15),
  finalThird: P(0, 0.5, 0.75, 0.75, 0.75, 0.25), crosses: P(0, 0.25, 0.75, 0.25, 0.75, 0.25),
  won: P(0.5, 1.5, 1.5, 1.5, 1, 1), saves: P(2, 0, 0, 0, 0, 0),
  for: P(0.25, 0.25, 0.25, 0.5, 0.5, 0.5), against: P(-2, -1.5, -1, -0.5, 0, 0),
};

/** What each position is there to do (owner: "a defender wouldn't be expected to score goals but to tackle, defend and
 *  take possession ... a striker would be scored on goals, assists"). Doing less than the average at one of these
 *  costs; anything else only counts when somebody does more than the average, as a bonus. */
export const JOB: Record<Position, readonly Stat[]> = {
  goalkeeper: ["saves", "against", "passes"],
  centre_back: ["won", "against", "passes", "received"],
  full_back: ["won", "against", "passes", "received", "crosses", "finalThird"],
  midfielder: ["passes", "received", "won", "chances", "finalThird", "assists"],
  winger: ["crosses", "finalThird", "chances", "assists", "shots", "goals", "received"],
  striker: ["goals", "shots", "onTarget", "assists", "chances", "received"],
};

export type Sure = "Sure" | "Mostly right" | "Rough" | "Not checked yet";
/** How much of each stat is real, from the film checks (held out where there were weights). */
export const RELIABILITY: Record<Stat, { share: number; sure: Sure; basis: string }> = {
  goals: { share: 0.92, sure: "Sure", basis: "The scorer was right for 46 of 50 goals checked on film" },
  shots: { share: 0.77, sure: "Mostly right", basis: "The shooter was right for 81 of 105 shots checked on film" },
  passes: { share: 0.72, sure: "Mostly right", basis: "72 in 100 passes shown were real passes on film" },
  saves: { share: 0.6, sure: "Rough", basis: "About 6 in 10 saves shown were right on film" },
  won: { share: 0.56, sure: "Rough", basis: "56 in 100 balls won shown were real on film" },
  crosses: { share: 0.54, sure: "Rough", basis: "54 in 100 crosses shown were real on film" },
  for: { share: 0.92, sure: "Sure", basis: "Goals are found and checked against Veo's score" },
  against: { share: 0.92, sure: "Sure", basis: "Goals are found and checked against Veo's score" },
  assists: { share: 0.5, sure: "Not checked yet", basis: "Not checked on film yet" },
  chances: { share: 0.5, sure: "Not checked yet", basis: "Not checked on film yet" },
  onTarget: { share: 0.5, sure: "Not checked yet", basis: "An estimate, not checked on film yet" },
  received: { share: 0.5, sure: "Not checked yet", basis: "Not checked on film yet" },
  finalThird: { share: 0.5, sure: "Not checked yet", basis: "Not checked on film yet" },
};

/** Under this many minutes seen there is too little to rate. */
export const LEAST_MINUTES = 10;
/** Minutes seen that count for half of the difference from an average game (report, step 3). */
export const HALF_MINUTES = 30;
/** Fewer games than this at a position and it is compared with all outfield players. */
export const LEAST_GAMES = 8;
const BASELINE = 6.5, ROUGH_CAP = 0.5, UP = 1, DOWN = 0.5, LOW = 5, HIGH = 10;

/** The published matches' games the ratings are compared with: counts, minutes and a position, nobody's name or number. */
export type Baselines = { version: number; built: string; note: string;
  /** `format` is how many a side the game was (7 for 7v7), where known. */
  games: { position: Position; minutes: number; counts: Counts; format?: number }[] };

export function baselinesFrom(games: { position: Position; game: PlayerGame; format?: number }[], built = "", note = ""): Baselines {
  return { version: 1, built, note, games: games.filter(g => g.game.minutes >= LEAST_MINUTES).map(g => ({ position: g.position, minutes: g.game.minutes, counts: { ...g.game.counts }, ...(g.format ? { format: g.format } : {}) })) };
}

const counted = (stat: Stat) => (RELIABILITY[stat].share);
/** Points a minute from each stat, for a position's table. */
const perMinute = (counts: Counts, minutes: number, position: Position) =>
  Object.fromEntries(STATS.map(s => [s, POINTS[s][position] * counted(s) * counts[s] / minutes])) as Record<Stat, number>;
const total = (r: Record<Stat, number>) => STATS.reduce((sum, s) => sum + r[s], 0);

type Versus = { games: Baselines["games"]; versus: "position" | "outfield"; format: number | null };
/** Goalkeepers are compared with goalkeepers only: with fewer than this there is nothing to compare. */
const LEAST_KEEPERS = 3;
/** Owner: a game is 5v5, 7v7, 9v9 or 11v11. Fewer players a side means more of the ball each, so a game is compared
 *  with games of the same size where there are enough of them at the position, and with all sizes otherwise. */
function against(base: Baselines, position: Position, format?: number | null): Versus {
  const same = format ? base.games.filter(g => g.format === format) : [];
  const enough = same.filter(g => g.position === position).length >= (position === "goalkeeper" ? LEAST_KEEPERS : LEAST_GAMES);
  return { ...within(enough ? { ...base, games: same } : base, position), format: enough ? format! : null };
}
function within(base: Baselines, position: Position): Omit<Versus, "format"> {
  const own = base.games.filter(g => g.position === position);
  if (position === "goalkeeper") return { games: own.length >= LEAST_KEEPERS ? own : [], versus: "position" };
  if (own.length >= LEAST_GAMES) return { games: own, versus: "position" };
  return { games: base.games.filter(g => g.position !== "goalkeeper"), versus: "outfield" };
}

export type Row = { stat: Stat | "limit"; label: string; group: Group | null; count: number; average: number; points: number;
  /** What it does to the rating, and the same rounded so the rows add up to the rating shown. */ effect: number; shown: number;
  sure: Sure | null; basis: string; capped: boolean };
export type Part = { position: Position; minutes: number; versus: "position" | "outfield"; games: number; format: number | null };
export type Rated = { rating: number; /** The position played longest. */ position: Position; versus: "position" | "outfield"; games: number; minutes: number;
  /** How many a side the games compared with were, when only games of this match's size were. */ format: number | null;
  /** The share of the difference from an average game that counts, from the minutes seen. */ weight: number; rows: Row[]; parts: Part[] };
export type Rating = Rated | { none: "short" | "nothing" };

export const rate = (game: PlayerGame, position: Position, base: Baselines, format?: number | null): Rating => rateStretches([{ position, game }], base, format);

/** The average a minute of each stat for a position, and how far apart its games' totals are. */
function compared(base: Baselines, position: Position, format?: number | null) {
  const { games, versus, format: size } = against(base, position, format);
  const minutes = games.reduce((sum, g) => sum + g.minutes, 0);
  const mean = Object.fromEntries(STATS.map(s => [s, minutes ? games.reduce((sum, g) => sum + g.counts[s], 0) / minutes : 0])) as Counts;
  const totals = games.map(g => total(perMinute(g.counts, g.minutes, position))), avg = totals.reduce((a, b) => a + b, 0) / Math.max(1, totals.length);
  const spread = Math.max(0.01, Math.sqrt(totals.reduce((sum, t) => sum + (t - avg) ** 2, 0) / Math.max(1, totals.length - 1)));
  return { games: games.length, versus, format: size, mean, meanPoints: perMinute(mean, 1, position), spread };
}

/** A match played in one or more positions: each stretch against its own position's average, weighted by its minutes. */
export function rateStretches(parts: { position: Position; game: PlayerGame }[], base: Baselines, format?: number | null): Rating {
  const played = parts.filter(p => p.game.minutes > 0), minutes = played.reduce((sum, p) => sum + p.game.minutes, 0);
  if (minutes < LEAST_MINUTES) return { none: "short" };
  const each = played.map(p => ({ ...p, c: compared(base, p.position, format) }));
  if (each.some(p => !p.c.games)) return { none: "nothing" };
  const weight = minutes / (minutes + HALF_MINUTES);
  const raw = Object.fromEntries(STATS.map(s => [s, weight * each.reduce((sum, p) => {
    const mine = POINTS[s][p.position] * counted(s) * p.game.counts[s] / p.game.minutes;
    const gap = (mine - p.c.meanPoints[s]) / p.c.spread;
    // In points worse is always below the average, goals let in included (their points are negative).
    return sum + (p.game.minutes / minutes) * (gap < 0 && !JOB[p.position].includes(s) ? 0 : gap);
  }, 0)])) as Record<Stat, number>;
  const slope = total(raw) >= 0 ? UP : DOWN, longest = [...each].sort((a, b) => b.game.minutes - a.game.minutes)[0];
  const rows: Row[] = STATS.filter(s => each.some(p => POINTS[s][p.position] !== 0)).map(s => {
    const rough = RELIABILITY[s].sure === "Rough" || RELIABILITY[s].sure === "Not checked yet", free = slope * raw[s];
    const effect = rough ? Math.max(-ROUGH_CAP, Math.min(ROUGH_CAP, free)) : free;
    return { stat: s, label: STAT_LABEL[s], group: GROUP[s], count: each.reduce((n, p) => n + p.game.counts[s], 0),
      average: each.reduce((n, p) => n + p.c.mean[s] * p.game.minutes, 0), points: POINTS[s][longest.position],
      effect, shown: 0, sure: RELIABILITY[s].sure, basis: RELIABILITY[s].basis, capped: effect !== free };
  });
  const sum = rows.reduce((a, r) => a + r.effect, 0), kept = Math.max(LOW, Math.min(HIGH, BASELINE + sum));
  if (kept !== BASELINE + sum) rows.push({ stat: "limit", label: kept === HIGH ? "Kept at 10 at most" : "Kept at 5 at least", group: null, count: 0, average: 0, points: 0,
    effect: kept - BASELINE - sum, shown: 0, sure: null, basis: "", capped: false });
  const rating = Math.round(kept * 10) / 10;
  shownToSum(rows, Math.round((rating - BASELINE) * 10));
  return { rating, position: longest.position, versus: each.some(p => p.c.versus === "outfield") ? "outfield" : "position", games: longest.c.games, minutes, weight, rows,
    format: each.every(p => p.c.format) ? longest.c.format : null,
    parts: each.map(p => ({ position: p.position, minutes: p.game.minutes, versus: p.c.versus, games: p.c.games, format: p.c.format })) };
}

/** Rounds each row to a tenth so that together they make exactly `tenths` (largest remainders take the odd tenths). */
function shownToSum(rows: Row[], tenths: number) {
  const exact = rows.map(r => r.effect * 10), floor = exact.map(Math.floor);
  let left = tenths - floor.reduce((a, b) => a + b, 0);
  const order = exact.map((e, i) => [e - floor[i], i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) { if (left <= 0) break; floor[i]++; left--; }
  for (const [, i] of [...order].reverse()) { if (left >= 0) break; floor[i]--; left++; }
  rows.forEach((r, i) => { r.shown = floor[i] / 10; });
}

/** The position somebody seems to have played from where they stood on average (a pitch we attack to the right on).
 *  A suggestion for Player Tags and for the averages; the position somebody chooses there always wins. */
export function suggestPosition(player: string, movement: Movement | undefined): Position | null {
  if (player === KEEPER) return "goalkeeper";
  if (!movement?.at) return null;
  const [x, y] = movement.at, wide = Math.abs(y - 0.5);
  if (x < 0.38) return wide > 0.2 ? "full_back" : "centre_back";
  if (x < 0.58) return wide > 0.28 ? "winger" : "midfielder";
  return wide > 0.22 ? "winger" : "striker";
}

/** What the app counted for one of our players in a match, for the rating. `spells` are when the app saw him on the
 *  pitch, in match time: the team's goals in them are goals for and against while he was on. */
export function gameOf(line: Partial<Record<Exclude<Stat, "for" | "against">, AppTag[]>> | undefined, seconds: number, spells: [number, number][], analytics: AppTag[]): PlayerGame {
  const on = (t: number) => spells.some(([a, b]) => t >= a && t <= b);
  const goals = (team: "own" | "opponent") => analytics.filter(t => t.type === "goal" && t.team === team && on(t.time_s)).length;
  const counts = { ...NO_COUNTS, for: goals("own"), against: goals("opponent") };
  for (const s of STATS) if (s !== "for" && s !== "against") counts[s] = line?.[s]?.length ?? 0;
  return { minutes: seconds / 60, counts };
}
