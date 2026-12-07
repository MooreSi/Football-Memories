import { expect, it } from "vitest";
import type { BallPoint } from "./ball";
import { guessAt, isBallFill, type BallFill } from "./ballFill";
import { overlayAt, indexObservations } from "./LabVideo";

/* Spec 1130: the worker's guessed ball place through a gap (ball_fill.json), drawn only where the
   Lab's own path shows no ball, and only when the guess started on the Lab's ball. */

const p = (time_s: number, x: number, y: number): BallPoint => ({ time_s, x, y, r: 0.005 });

// Seen up to 1.0 s at (0.30, 0.50), seen again at 4.0 s: the Lab shows nothing in between
// (longer than its straight line, nobody beside the ball).
const path = [p(0.6, 0.28, 0.5), p(0.8, 0.29, 0.5), p(1.0, 0.3, 0.5), p(4.0, 0.6, 0.5), p(4.2, 0.61, 0.5)];
const fill: BallFill = {
  version: 1,
  gaps: [{ from: [1.0, 0.3, 0.5], to: [4.0, 0.6, 0.5], points: [[1.2, 0.32, 0.5, 0.004], [1.4, 0.34, 0.5, 0.006], [1.6, 0.36, 0.5, 0.01]] }],
};
const aspect = 16 / 9;

it("shows the guess inside a gap where the Lab's path shows no ball", () => {
  const g = guessAt(fill, path, 1.3, aspect);
  expect(g).not.toBeNull();
  expect(g!.x).toBeCloseTo(0.33);
  expect(g!.spread).toBeCloseTo(0.005);
});

it("never shows a guess where the Lab shows the ball", () => {
  // the Lab's straight line covers a short stretch; a carried ball is a path point too
  const seen = [...path.slice(0, 3), { ...p(1.3, 0.4, 0.6), carried: true }, ...path.slice(3)];
  expect(guessAt(fill, seen, 1.3, aspect)).toBeNull();
  expect(guessAt(fill, path, 0.9, aspect)).toBeNull();
});

it("shows nothing after the guess was lost", () => {
  expect(guessAt(fill, path, 1.7, aspect)).not.toBeNull(); // held briefly after its last point
  expect(guessAt(fill, path, 2.5, aspect)).toBeNull();
});

it("shows nothing when the guess started on another ball than the Lab's", () => {
  const other = path.map(q => (q.time_s <= 1.0 ? { ...q, x: q.x + 0.3 } : q));
  expect(guessAt(fill, other, 1.3, aspect)).toBeNull();
});

it("reads only a well-formed file", () => {
  expect(isBallFill(fill)).toBe(true);
  expect(isBallFill({ version: 1, gaps: [{ from: [1, 0.3], to: [4, 0.6, 0.5], points: [] }] })).toBe(false);
  expect(isBallFill({ version: 2, gaps: [] })).toBe(false);
  expect(isBallFill(null)).toBe(false);
});

it("the overlay carries the guess only with the switch on, and leaves the ball as it was", () => {
  const base = { w: 1920, h: 1080, index: indexObservations([]), teams: [], teamAt: () => undefined, selected: null, showBoxes: false, everyone: false, ball: path, showBall: true, camera: undefined } as unknown as Parameters<typeof overlayAt>[0];
  const off = overlayAt({ ...base, fill, showGuess: false }, 1.3);
  const on = overlayAt({ ...base, fill, showGuess: true }, 1.3);
  expect(off.guess).toBeNull();
  expect(on.guess).not.toBeNull();
  expect(on.ball).toEqual(off.ball);
  expect(on.ball).toBeNull();
});

it("with a guess from each chain's end, shows the one that starts on the Lab's ball", () => {
  // The worker guesses from every ball chain's end; guesses overlap. The Lab's path ends at 1.0 s
  // on (0.30, 0.50); a rejected spare chain ended at 0.9 s elsewhere and its guess runs on.
  const spare = { from: [0.9, 0.7, 0.2] as [number, number, number], to: [1.6, 0.72, 0.2] as [number, number, number], chain: 7, points: [[1.0, 0.7, 0.2, 0.004], [1.2, 0.71, 0.2, 0.005], [1.4, 0.71, 0.2, 0.006], [1.6, 0.72, 0.2, 0.007]] as [number, number, number, number][] };
  const both: BallFill = { version: 1, gaps: [spare, { ...fill.gaps[0], to: [1.6, 0.36, 0.5] }] };
  const g = guessAt(both, path, 1.3, aspect);
  expect(g).not.toBeNull();
  expect(g!.x).toBeCloseTo(0.33);
  expect(isBallFill(both)).toBe(true);
});
