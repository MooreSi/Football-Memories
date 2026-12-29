import { expect, it } from "vitest";
import { boxesAt, indexObservations } from "./LabVideo";
import type { Observation } from "./labTypes";
import { buildCamera } from "./pitch";
import { ringCarry } from "./ringCarry";
import type { VeoGeometry } from "./veoPitch";

/* Owner request 29 December 2026: while the camera swings, a ring stays with its player. People are looked at three
 * times a second; between looks a ring is moved as the camera moved. Synthetic data only. */
const FPS = 30, row = (track_id: number, time_s: number, x: number, y = 0.6): Observation => ({ track_id, time_s, team_id: null, role: "unknown", image_box: [x - 0.01, y - 0.1, x + 0.01, y] });
const feet = (o: Observation) => (o.image_box![0] + o.image_box![2]) / 2;
/** A camera whose picture slides left by `at(t)`: somebody at pitch metre 10x stands at x - at(t) in the picture. */
const sliding = (at: (t: number) => number): VeoGeometry => ({ version: 1, pitch: { length_m: 60, width_m: 40 }, first_frame: 0, frames: 61, fps: FPS,
  follow: { width: 1920, height: 1080, ground: Array.from({ length: 61 }, (_, i) => [0.1, 0, -at(i / FPS), 0, 0.1, 0, 0, 0, 1]) }, view: { width: 4096, height: 900, pitch_lines: [] } } as unknown as VeoGeometry);
/** Still until 0.4 s, then a quick swing. */
const swing = (t: number) => t < 0.4 ? 0 : (t - 0.4) * 0.9;

it("moves a player the tracker lost with the camera, not left where he was in the picture", () => {
  const still = [row(1, 0, 0.6), row(1, 0.3333, 0.6), row(2, 0.6667, 0.3)];
  expect(feet(boxesAt(indexObservations(still, ringCarry(sliding(swing))), 0.6)[0])).toBeCloseTo(0.6 - swing(0.6), 3);
  expect(feet(boxesAt(indexObservations(still), 0.6)[0])).toBeCloseTo(0.6, 3); // no camera record: as before
});

it("keeps a lost player running as he was", () => {
  const index = indexObservations([row(1, 0, 0.5), row(1, 0.3333, 0.52), row(2, 0.6667, 0.3)], ringCarry(sliding(() => 0)));
  expect(feet(boxesAt(index, 0.5)[0])).toBeCloseTo(0.53, 3);
});

it("follows a swing that starts between two looks, and lands on both looks", () => {
  const at = (t: number) => 0.6 - swing(t), index = indexObservations([row(1, 0.3333, at(0.3333)), row(1, 0.6667, at(0.6667))], ringCarry(sliding(swing)));
  for (const t of [0.3333, 0.4, 0.5, 0.6]) expect(feet(boxesAt(index, t)[0])).toBeCloseTo(at(t), 2);
});

it("takes the ring away once the camera has left a lost player behind", () => {
  const index = indexObservations([row(1, 0, 0.05), row(1, 0.3333, 0.05), row(2, 0.6667, 0.3)], ringCarry(sliding(swing)));
  expect(boxesAt(index, 0.35).map(o => o.track_id)).toEqual([1]);
  expect(boxesAt(index, 0.6)).toEqual([]);
});

it("keeps to people when the tracker hands a number to a neighbour in a swing, never the grass between them", () => {
  const index = indexObservations([row(1, 0, 0.5), row(1, 0.3333, 0.5), row(1, 0.6667, 0.7)], ringCarry(sliding(() => 0)));
  expect(feet(boxesAt(index, 0.4)[0])).toBeCloseTo(0.5, 3);
  expect(feet(boxesAt(index, 0.6)[0])).toBeCloseTo(0.7, 3);
  const sprint = indexObservations([row(1, 0, 0.5), row(1, 0.3333, 0.53), row(1, 0.6667, 0.57)], ringCarry(sliding(() => 0)));
  expect(feet(boxesAt(sprint, 0.5)[0])).toBeCloseTo(0.55, 2); // a fast run still glides
});

it("does not throw a ring across the picture for one bad camera frame", () => {
  const bad = sliding(() => 0); bad.follow.ground[15] = [0.1, 0, 3, 0, 0.1, 0, 0, 0, 1];
  const index = indexObservations([row(1, 0.3333, 0.6), row(1, 0.6667, 0.6)], ringCarry(bad));
  expect(feet(boxesAt(index, 0.5)[0])).toBeCloseTo(0.6, 3);
});

it("follows a Hudl run's measured camera motion, and never across a cut", () => {
  const step = [1, 0, -0.1, 0, 1, 0, 0, 0, 1], times = [0, 0.3333, 0.6667], rows = [row(1, 0, 0.7), row(1, 0.3333, 0.6), row(2, 0.6667, 0.3)];
  const camera = (cuts: boolean[]) => ringCarry(undefined, buildCamera({ times, steps: [step, step], cuts }));
  expect(feet(boxesAt(indexObservations(rows, camera([false, false])), 0.5)[0])).toBeCloseTo(0.55, 2);
  expect(feet(boxesAt(indexObservations(rows, camera([false, true])), 0.5)[0])).toBeCloseTo(0.6, 3);
});

it("has nothing to follow without a camera record", () => { expect(ringCarry(undefined, undefined)).toBeUndefined(); });
