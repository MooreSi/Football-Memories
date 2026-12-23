import { expect, it } from "vitest";
import { heightInView } from "./NumberTag";

const view = { width: 4096, height: 1128, pitch_lines: [], camera_m: [0, -6, 30], focal: 1300, phi0: -0.05 };
/** The picture row of a point `up` metres above the ground, `d` metres from the camera. */
const row = (d: number, up: number) => view.focal * (Math.atan2(6 - up, d) - view.phi0);

it("is as tall as a child is there: less, farther from the camera", () => {
  for (const d of [10, 30, 60]) expect(heightInView(view, row(d, 0))).toBeCloseTo(row(d, 0) - row(d, 1.55), 1);
  expect(heightInView(view, row(10, 0))).toBeGreaterThan(2 * heightInView(view, row(30, 0)));
});
it("falls back to a usual height when the view has no camera", () => {
  expect(heightInView({ width: 4096, height: 1128, pitch_lines: [] }, 500)).toBe(70);
});
