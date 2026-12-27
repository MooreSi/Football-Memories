import { describe, expect, it } from "vitest";
import { analyticsTags, type AnalyticsTag } from "./analyticsTags";
import type { Assignment, Team } from "./labTypes";
import type { PitchPoint } from "./livePitch";

/* Spec 1870: who won the ball, who carried it into a third or the box, and crosses nobody of ours met.
 * A synthetic 60 x 40 m pitch, sampled every 0.2 s; we attack towards x = 60. */
type Leg = [t0: number, t1: number, x0: number, y0: number, x1: number, y1: number];
const move = (...legs: Leg[]): PitchPoint[] => legs.flatMap(([t0, t1, x0, y0, x1, y1]) => Array.from({ length: Math.round((t1 - t0) / 0.2) + 1 }, (_, i) => {
  const f = t1 > t0 ? (i * 0.2) / (t1 - t0) : 0;
  return { time_s: Math.round((t0 + i * 0.2) * 100) / 100, x: x0 + (x1 - x0) * f, y: y0 + (y1 - y0) * f };
}));
const still = (t0: number, t1: number, x: number, y: number) => move([t0, t1, x, y, x, y]);
const roles: Record<number, [Team, Assignment["role"]]> = { 1: ["own", "goalkeeper"], 2: ["opponent", "goalkeeper"], 3: ["own", "player"], 4: ["opponent", "player"], 5: ["own", "player"], 6: ["opponent", "player"] };
const run = (players: Record<number, PitchPoint[]>, ball: PitchPoint[]): AnalyticsTag[] => analyticsTags({ ball, size: { length_m: 60, width_m: 40 },
  paths: new Map([[1, still(0, 20, 2, 20)], [2, still(0, 20, 58, 20)], ...Object.entries(players).map(([k, v]) => [Number(k), v] as [number, PitchPoint[]])]),
  teamAt: track => roles[track] && { team: roles[track][0], role: roles[track][1], source: "you", confidence: 1 } });
const of = (tags: AnalyticsTag[], type: string) => tags.filter(t => t.type === type);

describe("ball won", () => {
  it("is the player whose touch took the ball from the other team", () => {
    const tags = run({ 4: still(0, 12, 25, 20.4), 3: still(0, 12, 30, 20.4) }, [...still(0, 3, 25, 20), ...move([3.2, 4, 26, 20, 29.5, 20]), ...still(4.2, 8, 30, 20)]);
    expect(of(tags, "ball_won")).toMatchObject([{ team: "own", track_id: 3, time_s: expect.closeTo(3.8, 0) }]);
  });
  it("is not a touch that did not keep the ball for a second, nor one after a touch of theirs as short", () => {
    const tags = run({ 4: still(0, 12, 25, 20.4), 3: still(0, 12, 30, 20.4) }, [...still(0, 3, 25, 20), ...still(3.2, 3.8, 30, 20), ...still(4, 8, 25, 20)]);
    expect(of(tags, "ball_won")).toEqual([]);
  });
  it("is not the ball given to us by a restart", () => {
    const tags = run({ 4: still(0, 14, 25, 1), 3: still(0, 14, 30, 2) }, [...still(0, 3, 25, 0.8), ...move([3.2, 5, 25, -1, 25, -3]), ...still(6, 10, 30, 1.5)]);
    expect(of(tags, "ball_out_of_play")).toHaveLength(1);
    expect(of(tags, "ball_won")).toEqual([]);
  });
});

describe("who took it there", () => {
  it("a third the ball is carried into, and the box, name the last of ours on it", () => {
    const path = move([0, 12, 14, 20, 56, 20]), tags = run({ 3: path.map(p => ({ ...p, y: p.y + 0.4 })) }, path);
    expect(of(tags, "attacking_third_entry")).toMatchObject([{ track_id: 3 }]);
    expect(of(tags, "penalty_area_entry")).toMatchObject([{ track_id: 3 }]);
  });
});

describe("crosses", () => {
  const wide = still(0, 1, 50, 3), into = move([1.2, 2, 51, 6, 55, 19]);
  it("counts a ball from the wing into the box that one of theirs gets to first", () => {
    const tags = run({ 3: still(0, 8, 50, 3.4), 4: still(0, 8, 55, 20.4) }, [...wide, ...into, ...still(2.2, 6, 55, 20)]);
    expect(of(tags, "cross")).toMatchObject([{ team: "own", track_id: 3 }]);
  });
  it("counts one that nobody gets to", () => {
    const tags = run({ 3: still(0, 8, 50, 3.4) }, [...wide, ...into, ...move([2.2, 3, 55, 20, 55, 30])]);
    expect(of(tags, "cross")).toMatchObject([{ team: "own", track_id: 3 }]);
  });
  it("counts one ball once, met by one of ours or not", () => {
    const tags = run({ 3: still(0, 8, 50, 3.4), 5: still(0, 8, 55, 20.4) }, [...wide, ...into, ...still(2.2, 6, 55, 20)]);
    expect(of(tags, "cross")).toMatchObject([{ team: "own", track_id: 3, to_track_id: 5 }]);
  });
  it("is not a player running into the box with the ball, nor a ball rolled a few metres into its edge", () => {
    const dribble = move([0, 1, 48, 5, 49, 5], [1.2, 5, 49, 5, 55, 20]);
    expect(of(run({ 3: dribble.map(p => ({ ...p, y: p.y + 0.4 })) }, dribble), "cross")).toEqual([]);
    expect(of(run({ 3: still(0, 8, 53, 7) }, [...still(0, 1, 53, 6.8), ...move([1.2, 1.8, 53, 7.5, 53, 10])]), "cross")).toEqual([]);
  });
});
