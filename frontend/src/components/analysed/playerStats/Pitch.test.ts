import { expect, it } from "vitest";
import { apart, PITCH_W } from "./Pitch";

it("sets overlapping marks apart and leaves the others where they are", () => {
  const [a, b, c] = apart([[50, 30], [50, 30], [80, 30]], 5);
  expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(4.9);
  expect(c[0]).toBeCloseTo(80, 1);
});
it("keeps a mark on the pitch", () => { expect(apart([[100, 33]], 5)[0][0]).toBeCloseTo(PITCH_W, 0); });
