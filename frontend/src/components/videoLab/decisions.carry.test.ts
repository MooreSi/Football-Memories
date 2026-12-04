import { describe, expect, it } from "vitest";
import { ballAt } from "./ball";
import { labBall } from "./decisions";
import type { Observation } from "./labTypes";

const W = 1920, H = 1080;
// Track 4 dribbles right from x 800 to 1100 px over 3 s; the ball is seen at its feet for the first
// and last second only (hidden among players in between).
const feetX = (t: number) => 800 + 100 * t;
const rows = Array.from({ length: 13 }, (_, i) => i / 3).map(t =>
  ({ time_s: t, track_id: 4, image_box: [(feetX(t) - 25) / W, 450 / H, (feetX(t) + 25) / W, 650 / H] })) as unknown as Observation[];
const assignments = { image_width: W, image_height: H, observations: rows } as never;
const seen = [0, 1 / 3, 2 / 3, 1, 3, 10 / 3, 11 / 3, 4];
const detections = seen.map(t => JSON.stringify({ time_s: t, detections: [{ kind: "ball", box: [feetX(t) - 15, 625, feetX(t) + 15, 655], score: 0.8 }] })).join("\n");

describe("labBall: the ball stays with its player (spec 1080)", () => {
  it("is on by default: the unseen ball is drawn at the dribbling player's feet", () => {
    const path = labBall(undefined, detections, assignments, undefined);
    const mid = ballAt(path, 2);
    expect(mid).not.toBeNull();
    expect(mid!.x * W).toBeCloseTo(feetX(2), -1);
    expect(path.some(p => p.carried)).toBe(true);
  });
  it("can be turned off, leaving the path as it was", () => {
    const path = labBall(undefined, detections, assignments, undefined, undefined, undefined, undefined, { carry: false });
    expect(path.some(p => p.carried)).toBe(false);
    expect(ballAt(path, 2)).toBeNull();
  });
});
