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
 *
 * Spec 1140: a gap filled from both ends (`bridges`). The worker joins each chain's end to every
 * later chain that could have carried its ball on, from both ends, with the story that fits
 * (carried, passed, rolled, lofted, or "smooth": the clouds alone). The Lab draws a bridge only
 * between two chains of its own path: from where its ball was last seen to where it is seen next.
 * A bridge wins over the forward guess. No guess at all while the Lab reads the ball as out of play
 * (`outOfPlay`), and no bridge across such a stoppage: the restart is a sighting of its own.
 */
import { ballAt, type BallPoint } from "./ball";

/** `chain`: the ball chain whose end the guess starts from (worker 1130 second build; gaps then overlap). */
export type BallFillGap = { from: [number, number, number]; to: [number, number, number]; points: [number, number, number, number][]; chain?: number };
export type BallStory = "carry" | "pass" | "roll" | "loft" | "smooth";
export type BallBridge = { from_chain: number; to_chain: number; from: [number, number, number]; to: [number, number, number]; story: BallStory; points: [number, number, number, number][] };
export type BallFill = { version: 1; gaps: BallFillGap[]; bridges?: BallBridge[] };
export type BallGuess = { time_s: number; x: number; y: number; spread: number; story?: BallStory };
/** Spans [start, end] (s) the Lab reads as the ball out of play. */
export type OutOfPlay = [number, number][];

const START_S = 0.3;    // the Lab's ball this close in time to where the gap starts...
const START_W = 0.03;   // ...and this close (share of the picture's width): the same ball
const BRIDGE_S = 0.4;   // two guesses this close are joined by a straight line
const HOLD_S = 0.2;     // a guess is held this long past its last point

const nums = (v: unknown, n: number) => Array.isArray(v) && v.length === n && v.every(x => typeof x === "number" && Number.isFinite(x));

const STORIES = new Set(["carry", "pass", "roll", "loft", "smooth"]);
const isSpan = (g: unknown) => !!g && typeof g === "object"
  && nums((g as BallFillGap).from, 3) && nums((g as BallFillGap).to, 3)
  && Array.isArray((g as BallFillGap).points) && (g as BallFillGap).points.every(p => nums(p, 4));

export function isBallFill(value: unknown): value is BallFill {
  if (!value || typeof value !== "object") return false;
  const v = value as { version?: unknown; gaps?: unknown; bridges?: unknown };
  return v.version === 1 && Array.isArray(v.gaps) && v.gaps.every(isSpan)
    && (v.bridges === undefined || (Array.isArray(v.bridges) && v.bridges.every(b => isSpan(b)
      && STORIES.has((b as BallBridge).story))));
}

/** The Lab's path starts the gap: a point of it near the gap's start in time and place. */
function startsOnPath(gap: { from: [number, number, number] }, path: BallPoint[], aspect: number): boolean {
  const [t, x, y] = gap.from;
  return path.some(p => Math.abs(p.time_s - t) <= START_S && Math.hypot(p.x - x, (p.y - y) / aspect) <= START_W);
}

/** The Lab's path ends the gap: a point of it near the bridge's end in time and place. */
function endsOnPath(bridge: BallBridge, path: BallPoint[], aspect: number): boolean {
  const [t, x, y] = bridge.to;
  return path.some(p => Math.abs(p.time_s - t) <= START_S && Math.hypot(p.x - x, (p.y - y) / aspect) <= START_W);
}

const during = (spans: OutOfPlay, a: number, b: number) => spans.some(([s, e]) => s < b && e > a);

/** The bridge's place at `at`: its points joined by straight lines, from its start to its end. */
function onBridge(bridge: BallBridge, at: number): BallGuess {
  const pts: [number, number, number, number][] = [[...bridge.from, 0], ...bridge.points, [...bridge.to, 0]];
  let i = 0;
  while (i + 2 < pts.length && pts[i + 1][0] <= at) i++;
  const a = pts[i], b = pts[i + 1];
  const f = b[0] > a[0] ? Math.min(Math.max((at - a[0]) / (b[0] - a[0]), 0), 1) : 0;
  return { time_s: at, x: a[1] + (b[1] - a[1]) * f, y: a[2] + (b[2] - a[2]) * f, spread: a[3] + (b[3] - a[3]) * f, story: bridge.story };
}

/** The guessed place at `at`, or null: inside a gap, where the Lab's path shows no ball. */
export function guessAt(fill: BallFill | undefined, path: BallPoint[], at: number, aspect: number, outOfPlay: OutOfPlay = []): BallGuess | null {
  if (!fill || ballAt(path, at)) return null;
  if (during(outOfPlay, at, at)) return null;
  const bridge = (fill.bridges ?? [])
    .filter(b => b.from[0] < at && at < b.to[0] && b.points.length && !during(outOfPlay, b.from[0], b.to[0])
      && startsOnPath(b, path, aspect) && endsOnPath(b, path, aspect))
    .sort((a, b) => b.from[0] - a.from[0] || a.to[0] - b.to[0])[0];
  if (bridge) return onBridge(bridge, at);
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
