/**
 * Spec 1130: the guessed ball place through a gap (worker `ball_fill.json`).
 *
 * Where no ball was seen at all for half a second or more, the worker's particle filter carries on
 * from the ball it was following, on physics, who looks to have the ball and where players face,
 * until its guess spreads too wide. It is a guess, not a sighting, so the Lab draws it only:
 * - where its own path shows no ball (no sighting, no straight line, no ball carried by a player);
 * - when the gap starts on the Lab's own ball (the filter follows whatever the detections showed,
 *   which can be a spare the Lab left alone);
 * - as a hollow ring sized by the guess's spread, never the ball marker; and never in the analytics.
 * Measured on held-out frames: 2 to 3 s into a long gap, typically 2 to 4 m off.
 */
import { ballAt, type BallPoint } from "./ball";

/** `chain`: the ball chain whose end the guess starts from (worker 1130 second build; gaps then overlap). */
export type BallFillGap = { from: [number, number, number]; to: [number, number, number]; points: [number, number, number, number][]; chain?: number };
export type BallFill = { version: 1; gaps: BallFillGap[] };
export type BallGuess = { time_s: number; x: number; y: number; spread: number };

const START_S = 0.3;    // the Lab's ball this close in time to where the gap starts...
const START_W = 0.03;   // ...and this close (share of the picture's width): the same ball
const BRIDGE_S = 0.4;   // two guesses this close are joined by a straight line
const HOLD_S = 0.2;     // a guess is held this long past its last point

const nums = (v: unknown, n: number) => Array.isArray(v) && v.length === n && v.every(x => typeof x === "number" && Number.isFinite(x));

export function isBallFill(value: unknown): value is BallFill {
  if (!value || typeof value !== "object") return false;
  const v = value as { version?: unknown; gaps?: unknown };
  return v.version === 1 && Array.isArray(v.gaps) && v.gaps.every(g => !!g && typeof g === "object"
    && nums((g as BallFillGap).from, 3) && nums((g as BallFillGap).to, 3)
    && Array.isArray((g as BallFillGap).points) && (g as BallFillGap).points.every(p => nums(p, 4)));
}

/** The Lab's path starts the gap: a point of it near the gap's start in time and place. */
function startsOnPath(gap: BallFillGap, path: BallPoint[], aspect: number): boolean {
  const [t, x, y] = gap.from;
  return path.some(p => Math.abs(p.time_s - t) <= START_S && Math.hypot(p.x - x, (p.y - y) / aspect) <= START_W);
}

/** The guessed place at `at`, or null: inside a gap, where the Lab's path shows no ball. */
export function guessAt(fill: BallFill | undefined, path: BallPoint[], at: number, aspect: number): BallGuess | null {
  if (!fill || ballAt(path, at)) return null;
  // The latest guess that holds `at` and starts on the Lab's own ball (guesses from several chain
  // ends overlap; only the chain the Lab chose leads to its gap).
  const gap = fill.gaps
    .filter(g => g.from[0] < at && at <= g.to[0] + HOLD_S && g.points.length && startsOnPath(g, path, aspect))
    .sort((a, b) => b.from[0] - a.from[0])[0];
  if (!gap) return null;
  const pts = gap.points;
  let i = -1;
  for (let k = 0; k < pts.length && pts[k][0] <= at; k++) i = k;
  const a = pts[i], b = pts[i + 1];
  if (a && b && b[0] - a[0] <= BRIDGE_S) {
    const f = (at - a[0]) / (b[0] - a[0]);
    return { time_s: at, x: a[1] + (b[1] - a[1]) * f, y: a[2] + (b[2] - a[2]) * f, spread: a[3] + (b[3] - a[3]) * f };
  }
  const near = a && at - a[0] <= HOLD_S ? a : b && b[0] - at <= HOLD_S ? b : null;
  return near ? { time_s: at, x: near[1], y: near[2], spread: near[3] } : null;
}
