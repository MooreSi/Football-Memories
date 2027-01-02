import { describe, expect, it } from "vitest";
import type { BallPoint } from "./ball";
import { ballAt } from "./ball";
import { CARRY_REACH_S, carryBall, type CarrierRow } from "./ballCarrier";

// Fractions of the picture, 16:9. A person 0.2 of the height tall, feet at (x, y).
const ASPECT = 16 / 9;
const person = (track: number, time_s: number, x: number, y: number, h = 0.2): CarrierRow =>
  ({ track_id: track, time_s, image_box: [x - 0.02, y - h, x + 0.02, y] });
const pt = (time_s: number, x: number, y: number): BallPoint => ({ time_s, x, y, r: 0.005 });
const times = (from: number, to: number, step = 1 / 3) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);

describe("carryBall", () => {
  it("keeps a ball hidden at one player's feet with that player through the gap, not on a line across the grass", () => {
    // Player 7 dribbles in an arc: out to x 0.6 and back while the ball is unseen for 3 s.
    const rows = times(0, 3).map(t => person(7, t, 0.4 + 0.2 * Math.sin(Math.PI * t / 3), 0.6));
    const path = [pt(0, 0.4, 0.6), pt(3, 0.4, 0.6)];
    const carried = carryBall(path, rows, ASPECT);
    const mid = ballAt(carried, 1.5)!;
    expect(mid).not.toBeNull();
    expect(mid.x).toBeCloseTo(0.6, 2);
    expect(carried.filter(p => p.carried).length).toBeGreaterThan(5);
    expect(carried[0]).toEqual(path[0]);
    expect(carried.at(-1)).toEqual(path[1]);
  });

  it("leaves the path alone when nobody is beside the ball at either end (a long pass in the air)", () => {
    const rows = times(0, 2).map(t => person(3, t, 0.1, 0.9));
    const path = [pt(0, 0.4, 0.5), pt(2, 0.8, 0.5)];
    expect(carryBall(path, rows, ASPECT)).toEqual(path);
  });

  it("ignores people who are not beside the ball even when they are the nearest", () => {
    const rows = times(0, 2).map(t => person(3, t, 0.5, 0.95)); // 0.35 of the height below the ball
    const path = [pt(0, 0.5, 0.6), pt(2, 0.5, 0.6)];
    expect(carryBall(path, rows, ASPECT)).toEqual(path);
  });

  it("stays with the player who had it, then travels in a line to where it is seen again (a pass the camera missed)", () => {
    const rows = [...times(0, 4).map(t => person(5, t, 0.3, 0.6)), ...times(0, 4).map(t => person(9, t, 0.7, 0.6))];
    const path = [pt(0, 0.3, 0.6), pt(4, 0.7, 0.6)];
    const carried = carryBall(path, rows, ASPECT);
    expect(ballAt(carried, 2)!.x).toBeCloseTo(0.3, 2);    // still with player 5 halfway
    const late = ballAt(carried, 3.5)!;                  // moving across in the last second
    expect(late.x).toBeGreaterThan(0.3);
    expect(late.x).toBeLessThan(0.7);
  });

  it("goes in a line to a player who picks it up unseen, then stays at their feet", () => {
    const rows = times(0, 4).map(t => person(9, t, 0.7 - 0.05 * t, 0.6));
    const path = [pt(0, 0.2, 0.4), pt(4, 0.5, 0.6)];
    const carried = carryBall(path, rows, ASPECT);
    expect(ballAt(carried, 3)!.x).toBeCloseTo(0.55, 2);   // at player 9's feet before it is seen
  });

  it("does not carry across gaps longer than eight seconds or shorter than the sampling", () => {
    const rows = times(0, 12).map(t => person(7, t, 0.4, 0.6));
    expect(carryBall([pt(0, 0.4, 0.6), pt(10, 0.4, 0.6)], rows, ASPECT)).toHaveLength(2);
    expect(carryBall([pt(0, 0.4, 0.6), pt(0.3, 0.4, 0.6)], rows, ASPECT)).toHaveLength(2);
  });

  it("stops carrying where the player drops out of the samples", () => {
    const rows = times(0, 1).map(t => person(7, t, 0.4 + 0.05 * t, 0.6)); // seen only for the first second
    const carried = carryBall([pt(0, 0.4, 0.6), pt(3, 0.4, 0.6)], [...rows, person(7, 3, 0.4, 0.6)], ASPECT);
    expect(carried.filter(p => p.carried).every(p => p.time_s <= 1 + 1e-9)).toBe(true);
  });

  it("returns a path ordered in time with nothing doubled", () => {
    const rows = times(0, 3).map(t => person(7, t, 0.4, 0.6));
    const carried = carryBall([pt(0, 0.4, 0.6), pt(1, 0.4, 0.6), pt(3, 0.4, 0.6)], rows, ASPECT);
    for (let i = 1; i < carried.length; i++) expect(carried[i].time_s).toBeGreaterThan(carried[i - 1].time_s);
  });

  it("with a reach, carries only within that time of a real sighting and draws nothing in the middle of a long gap (spec 2660)", () => {
    // Spec 2660: on 360 frames read by eye the carried ball was right 21 times and wrong 82; near a real
    // sighting it was mostly right, a second or more away mostly wrong.
    const rows = times(0, 3).map(t => person(7, t, 0.4 + 0.2 * Math.sin(Math.PI * t / 3), 0.6));
    const path = [pt(0, 0.4, 0.6), pt(3, 0.4, 0.6)];
    const carried = carryBall(path, rows, ASPECT, CARRY_REACH_S);
    const inside = carried.filter(p => p.carried).map(p => p.time_s);
    expect(inside.length).toBeGreaterThan(0);
    expect(inside.every(t => t <= CARRY_REACH_S + 1e-9 || t >= 3 - CARRY_REACH_S - 1e-9)).toBe(true);
    expect(ballAt(carried, 1.5)).toBeNull();
    expect(CARRY_REACH_S).toBe(0.5);
  });
});

