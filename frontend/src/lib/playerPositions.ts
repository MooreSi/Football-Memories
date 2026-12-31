import { KEEPER } from "../components/videoLab/squadNumbers";
import type { Movement } from "./playerMovement";
import { suggestPosition, type Position } from "./matchRating";

/* Spec 2550 (owner, 31 December 2026): "use the position they start off with at the first kick-off, while still
 * allowing the user to correct this ... the coach may change a player's position during the game, which can be
 * settled as a question in the app for the user to settle". A player's positions are stretches from kick-off; the
 * app guesses the first from where he played in the opening minutes, and asks, never decides, about a move later. */

export type Stretch = { from_s: number; position: Position };
export type Saved = Record<string, Stretch[]>;
export type Settled = Record<string, number[]>;
export type Question = { player: string; at_s: number; from: Position; to: Position };
/** Where our players were, in match time: `where` for a stretch of it, `whole` for all of it. */
export type Seen = { kickOff: number; end: number; where: (from: number, to: number) => Map<string, Movement>; whole: Map<string, Movement> };

/** The opening minutes read for the kick-off position, and the least seen in them to trust it. */
const OPENING_S = 300, LEAST_S = 60;
/** Stretches of play compared for a move: this long, this far apart, this many in a row to ask. */
const LOOK_S = 480, STEP_S = 240, IN_A_ROW = 3, LEAST_LOOK_S = 120;
/** An answer near a question settles it. */
const NEAR_S = 240;

/** Our outfield players' positions from where each stood against the others then: how deep each was between the
 *  team's deepest and most advanced (the back third are defenders, the front sixth forwards, the rest midfield),
 *  and width for a full-back or winger. Against the team, not the pitch, so a side camped in the other half still has
 *  a back line; and no quota, so a striker dropped into defence does not push a defender into midfield. */
export function teamPositions(at: Map<string, Movement>, least: number): Map<string, Position> {
  const out = new Map<string, Position>(), field = [...at].filter(([p, m]) => p !== KEEPER && m.at && m.seconds >= least);
  if (at.has(KEEPER)) out.set(KEEPER, "goalkeeper");
  if (field.length < 3) { for (const [p, m] of field) { const g = suggestPosition(p, m); if (g) out.set(p, g); } return out; }
  const xs = field.map(([, m]) => m.at![0]), low = Math.min(...xs), range = Math.max(0.05, Math.max(...xs) - low);
  for (const [p, m] of field) {
    const deep = (m.at![0] - low) / range, wide = Math.abs(m.at![1] - 0.5);
    out.set(p, deep < BACK ? (wide > 0.2 ? "full_back" : "centre_back") : deep > FRONT ? (wide > 0.22 ? "winger" : "striker") : (wide > 0.25 ? "winger" : "midfielder"));
  }
  return out;
}
const BACK = 0.35, FRONT = 0.85;

/** A question is about dropping into defence or leaving it, for about 16 minutes: over the eight published matches
 *  that asked 12 times, where moves between midfield and attack (youth players swap there all game) would ask 20 to 63. */
const line = (p: Position) => p === "goalkeeper" ? 0 : p === "centre_back" || p === "full_back" ? 1 : 2;

/** Each player's position at the first kick-off: the opening minutes, else the whole match. */
export function kickOffPositions(seen: Seen): Map<string, Position | null> {
  const opening = teamPositions(seen.where(seen.kickOff, seen.kickOff + OPENING_S), LEAST_S), whole = teamPositions(seen.whole, 0);
  return new Map([...new Set([...seen.whole.keys(), ...opening.keys()])].map(p => [p, opening.get(p) ?? whole.get(p) ?? null]));
}

/** A player's stretches: the saved ones, else the kick-off guess for the whole match. */
export function stretchesOf(player: string, saved: Saved, start: Map<string, Position | null>): { stretches: Stretch[]; chosen: boolean } {
  if (saved[player]?.length) return { stretches: saved[player], chosen: true };
  const guess = start.get(player) ?? (player === KEEPER ? "goalkeeper" : null);
  return { stretches: guess ? [{ from_s: 0, position: guess }] : [], chosen: false };
}

/** Owner, 31 December 2026: "whether the game is 5v5, 7v7, 9v9, 11v11 ... by understanding how many players are on
 *  each team; if unsure ... a query in the app for the user to change". The formats asked about first. */
export const FORMATS = [5, 7, 9, 11] as const;
export type FormatGuess = { /** Players a side, the goalkeeper included. */ players: number | null; sure: boolean; /** The count it came from. */ seen: number };
/** How many of ours were on the pitch together most of the match: counted in each stretch of play, the count seen
 *  most often (a substitute coming on makes a stretch look one bigger; somebody out of the picture, one smaller).
 *  Sure when that count is a format and at least half the stretches show it; otherwise the next format up, to ask.
 *  Over the eight published matches: 7 a side on seven, unsure on one where one of ours was mostly out of shot. */
export function guessFormat(seen: Seen): FormatGuess {
  const counts: number[] = [];
  for (let from = seen.kickOff; from + LOOK_S <= seen.end + STEP_S; from += STEP_S) {
    const n = [...seen.where(from, from + LOOK_S).values()].filter(m => m.seconds >= LEAST_LOOK_S).length;
    if (n >= 3) counts.push(n);
  }
  if (!counts.length) return { players: null, sure: false, seen: 0 };
  const tally = new Map<number, number>();
  for (const n of counts) tally.set(n, (tally.get(n) ?? 0) + 1);
  const [most, times] = [...tally].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
  const players = FORMATS.find(f => f >= most) ?? Math.min(most, 11);
  return { players, sure: (FORMATS as readonly number[]).includes(most) && times * 2 >= counts.length, seen: most };
}

export const positionAt = (stretches: Stretch[], t: number): Position | null =>
  [...stretches].reverse().find(s => s.from_s === 0 || s.from_s <= t)?.position ?? null;

/** Where somebody seems to have moved for a while, against the position he is down for then. */
export function positionQuestions(seen: Seen, saved: Saved, settled: Settled): Question[] {
  const start = kickOffPositions(seen), looks: { from: number; at: Map<string, Position> }[] = [];
  for (let from = seen.kickOff + STEP_S; from + LOOK_S <= seen.end + STEP_S; from += STEP_S) looks.push({ from, at: teamPositions(seen.where(from, from + LOOK_S), LEAST_LOOK_S) });
  const out: Question[] = [];
  for (const player of start.keys()) {
    if (player === KEEPER) continue;
    const { stretches } = stretchesOf(player, saved, start);
    if (!stretches.length) continue;
    let run: { from: number; to: Position }[] = [], held: Position | null = null;
    for (const look of looks) {
      const now = look.at.get(player) ?? null;
      const down = held ?? positionAt(stretches, look.from);
      if (!now || !down) { run = []; continue; }
      if (line(now) === line(down)) { run = []; continue; }
      run.push({ from: look.from, to: now });
      if (run.length < IN_A_ROW) continue;
      const at = Math.round(run[0].from), answered = (settled[player] ?? []).some(t => Math.abs(t - at) <= NEAR_S)
        || stretches.some(s => s.from_s > 0 && Math.abs(s.from_s - at) <= NEAR_S);
      const to = teamPositions(seen.where(run[0].from, look.from + LOOK_S), LEAST_LOOK_S).get(player) ?? now;
      // Over the whole of those stretches he may still be where he was down for: then there is nothing to ask.
      if (line(to) === line(down)) { run = []; continue; }
      if (!answered) out.push({ player, at_s: at, from: down, to });
      // Whatever the answer, a later question is about moving again from there.
      held = to; run = [];
    }
  }
  return out.sort((a, b) => a.at_s - b.at_s);
}
