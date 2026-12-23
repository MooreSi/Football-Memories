import { expect, it } from "vitest";
import { headInView, heightInView, tagPlace } from "./NumberTag";

const view = { width: 4096, height: 1128, pitch_lines: [], camera_m: [0, -6, 30], focal: 1300, phi0: -0.05 };
/** The owner could not see who a player was: the tag sat on their head. A tall child is 1.75 m. */
const headOf = (foot: number) => foot - heightInView(view, foot) * 1.75 / 1.55;

it("leaves the whole head clear, near and far, close up or not", () => {
  for (const foot of [260, 400, 700, 1100]) for (const r of [10, 20, 51]) {
    const { y, stem } = tagPlace(headOf(foot), foot, r);
    if (stem) { expect(y + r * 1.1).toBeLessThan(headOf(foot)); expect(stem[1]).toBeLessThanOrEqual(headOf(foot)); expect(stem[0]).toBeCloseTo(y + r, 1); }
    else expect(y - r * 1.1).toBeGreaterThan(foot + r * 0.6); // below the boots and the ring round them
  }
});
it("takes a player for a tall one, so their hair is in the open too", () => {
  for (const foot of [260, 700, 1100]) expect(headInView(view, foot)).toBeLessThanOrEqual(headOf(foot));
});
it("goes under the feet only where there is no room above", () => {
  expect(tagPlace(10, 60, 20).y).toBeGreaterThan(60);
  expect(tagPlace(500, 700, 20).y).toBeLessThan(500);
});
