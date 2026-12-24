import { describe, expect, it } from "vitest";
import { analyticsTags } from "./analyticsTags";
import type { PitchPoint } from "./livePitch";
import type { Assignment, Team } from "./labTypes";

/* Spec 1530: what is not a pass, though the ball went from one track of a team to another. Every scene
 * is one of the wrong passes found on film, beside the real pass it must not take with it. */
const size = { length_m: 60, width_m: 40 };
const line = (from: [number, number], to: [number, number], t0: number, t1: number, step = 0.2): PitchPoint[] =>
  Array.from({ length: Math.round((t1 - t0) / step) + 1 }, (_, i) => { const f = i * step / (t1 - t0); return { time_s: Math.round((t0 + i * step) * 100) / 100, x: from[0] + f * (to[0] - from[0]), y: from[1] + f * (to[1] - from[1]) }; });
const still = (at: [number, number], t0: number, t1: number) => line(at, at, t0, t1);
const passes = (tracks: Record<number, [Team, PitchPoint[]]>, ball: PitchPoint[]) => {
  const paths = new Map(Object.entries(tracks).map(([k, v]) => [Number(k), v[1]]));
  const teamAt = (k: number): Assignment => ({ team: tracks[k][0], role: "player", source: "kit" } as unknown as Assignment);
  return analyticsTags({ paths, ball, size, teamAt, params: { slow_s: 0 } }).filter(t => t.type === "pass").map(t => [t.track_id, t.to_track_id]);
};
const far: [Team, PitchPoint[]] = ["opponent", still([50, 35], 0, 8)];

describe("the same player, his track broken", () => {
  // He runs 8 m with the ball in 1.6 s; the tracker loses him and takes him up again as somebody new.
  const ball = [...still([20, 20], 0, 2), ...line([20, 20], [28, 20], 2, 3.6).slice(1), ...still([28, 20], 3.8, 6)];
  it("is not a pass to himself", () => {
    expect(passes({ 1: ["own", still([20, 20], 0, 2)], 2: ["own", still([28, 20], 3.6, 6)], 9: far }, ball)).toEqual([]);
  });
  it("is a pass when the receiver was there all along", () => {
    expect(passes({ 1: ["own", still([20, 20], 0, 2)], 2: ["own", still([28, 20], 0, 6)], 9: far }, ball)).toEqual([[1, 2]]);
  });
  it("is a pass when the passer is still seen where he was: two players", () => {
    expect(passes({ 1: ["own", still([20, 20], 0, 6)], 2: ["own", still([28, 20], 3.6, 6)], 9: far }, ball)).toEqual([[1, 2]]);
  });
  it("is a pass when nobody could have run there with it", () => {
    const kick = [...still([20, 20], 0, 2), ...line([20, 20], [42, 20], 2, 3.2).slice(1), ...still([42, 20], 3.4, 6)];
    expect(passes({ 1: ["own", still([20, 20], 0, 2)], 2: ["own", still([42, 20], 3.2, 6)], 9: far }, kick)).toEqual([[1, 2]]);
  });
});

describe("a tackle", () => {
  // Two of one team close on the ball carrier and the ball runs on with all of them.
  const ball = [...still([20, 20], 0, 2), ...line([20, 20], [27, 20], 2, 3).slice(1), ...still([27, 20], 3.2, 6)];
  // He trails the ball by a stride until it arrives.
  const chaser = [...still([20, 20], 0, 2), ...line([19.7, 20], [23.9, 20], 2.2, 2.8), ...still([25.4, 20], 3, 6)];
  it("is not a pass between two players side by side as it arrives", () => {
    expect(passes({ 1: ["own", chaser], 2: ["own", [...still([27, 25], 0, 2), ...line([27, 25], [27, 20.2], 2, 3).slice(1), ...still([27, 20.2], 3.2, 6)]], 9: far }, ball)).toEqual([]);
  });
  it("is a pass when the passer stays behind", () => {
    expect(passes({ 1: ["own", still([20, 20], 0, 6)], 2: ["own", still([27, 20.2], 0, 6)], 9: far }, ball)).toEqual([[1, 2]]);
  });
});
