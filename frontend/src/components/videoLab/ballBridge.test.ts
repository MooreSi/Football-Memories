import { expect, it } from "vitest";
import type { BallPoint } from "./ball";
import { guessAt, isBallFill, type BallFill } from "./ballFill";
import { overlayAt, indexObservations } from "./LabVideo";

/* Spec 1140: a gap filled from both ends (ball_fill.json "bridges"). The Lab draws a bridge only
   between two chains of its own path: it starts where the Lab's ball was last seen and ends where
   the Lab's ball is seen next. No guess while the Lab reads the ball as out of play. */

const p = (time_s: number, x: number, y: number): BallPoint => ({ time_s, x, y, r: 0.005 });
const aspect = 16 / 9;

// Seen to 1.0 s at (0.30, 0.50), next seen at 4.0 s at (0.60, 0.40).
const path = [p(0.8, 0.29, 0.5), p(1.0, 0.3, 0.5), p(4.0, 0.6, 0.4), p(4.2, 0.61, 0.4)];
const bridged: BallFill = {
  version: 1,
  gaps: [{ from: [1.0, 0.3, 0.5], to: [1.6, 0.36, 0.5], points: [[1.2, 0.32, 0.5, 0.004], [1.4, 0.34, 0.5, 0.006], [1.6, 0.36, 0.5, 0.01]] }],
  bridges: [
    // to the Lab's next ball
    { from_chain: 1, to_chain: 2, from: [1.0, 0.3, 0.5], to: [4.0, 0.6, 0.4], story: "pass",
      points: [[1.2, 0.31, 0.49, 0.004], [2.0, 0.4, 0.47, 0.01], [3.0, 0.5, 0.43, 0.01], [3.8, 0.58, 0.41, 0.004]] },
    // to a ball the Lab did not choose
    { from_chain: 1, to_chain: 3, from: [1.0, 0.3, 0.5], to: [3.5, 0.9, 0.9], story: "roll",
      points: [[1.2, 0.35, 0.55, 0.004], [2.0, 0.6, 0.7, 0.01], [3.0, 0.8, 0.85, 0.01]] },
  ],
};

it("draws the bridge that runs from the Lab's last ball to its next ball", () => {
  const g = guessAt(bridged, path, 2.5, aspect);
  expect(g).not.toBeNull();
  expect(g!.x).toBeCloseTo(0.45);
  expect(g!.y).toBeCloseTo(0.45);
  expect(g!.story).toBe("pass");
});

it("prefers the bridge to the forward guess where both hold", () => {
  const g = guessAt(bridged, path, 1.4, aspect);
  expect(g!.story).toBe("pass");
  expect(g!.x).toBeCloseTo(0.3325, 3); // between the bridge's 1.2 s and 2.0 s points
});

it("never draws a bridge to a ball the Lab did not choose", () => {
  const other = [p(0.8, 0.29, 0.5), p(1.0, 0.3, 0.5), p(3.5, 0.9, 0.9)];
  const onlyThird = guessAt(bridged, other, 2.5, aspect);
  expect(onlyThird?.story).toBe("roll");
  const nowhere = [p(0.8, 0.29, 0.5), p(1.0, 0.3, 0.5), p(4.0, 0.1, 0.1)];
  expect(guessAt(bridged, nowhere, 2.5, aspect)).toBeNull(); // the forward guess ended at 1.6 s
});

it("draws no guess while the ball is out of play, and no bridge across a stoppage", () => {
  expect(guessAt(bridged, path, 2.5, aspect, [[2.2, 2.8]])).toBeNull();
  expect(guessAt(bridged, path, 3.5, aspect, [[2.2, 2.8]])).toBeNull(); // the bridge spans it
  expect(guessAt(bridged, path, 3.5, aspect, [[5.0, 6.0]])).not.toBeNull();
});

it("reads a file with bridges and still reads one without", () => {
  expect(isBallFill(bridged)).toBe(true);
  expect(isBallFill({ version: 1, gaps: [] })).toBe(true);
  expect(isBallFill({ version: 1, gaps: [], bridges: [{ from: [1, 0.3, 0.5], to: [2, 0.4], points: [] }] })).toBe(false);
});

it("the overlay leaves out a guess inside the Lab's out-of-play spans", () => {
  const base = { w: 1920, h: 1080, index: indexObservations([]), teams: [], teamAt: () => undefined, selected: null, showBoxes: false, everyone: false, ball: path, showBall: true, camera: undefined, fill: bridged, showGuess: true } as unknown as Parameters<typeof overlayAt>[0];
  expect(overlayAt(base, 2.5).guess).not.toBeNull();
  expect(overlayAt({ ...base, outOfPlay: [[2.0, 3.0]] }, 2.5).guess).toBeNull();
});
