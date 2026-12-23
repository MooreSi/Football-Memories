import { expect, it } from "vitest";
import { closeUp } from "./NumberTag";

const view = { width: 4096, height: 1128, pitch_lines: [], camera_m: [0, -6, 30], focal: 1300, phi0: -0.05 };
it("never shows past the edge of the film, wherever the player is", () => {
  for (const x of [10, 2000, 4090]) for (const y of [20, 600, 1120]) {
    const c = closeUp(view, { x, y });
    expect(c.left).toBeGreaterThanOrEqual(0); expect(c.top).toBeGreaterThanOrEqual(0);
    expect(c.left + c.across).toBeLessThanOrEqual(4096.01); expect(c.top + c.across / 2).toBeLessThanOrEqual(1128.01);
    expect(x).toBeGreaterThanOrEqual(c.left); expect(x).toBeLessThanOrEqual(c.left + c.across);
    expect(y).toBeGreaterThanOrEqual(c.top); expect(y).toBeLessThanOrEqual(c.top + c.across / 2);
  }
});
it("goes in closer on a player farther away", () => {
  expect(closeUp(view, { x: 2000, y: 100 }).across).toBeLessThan(closeUp(view, { x: 2000, y: 700 }).across);
});
