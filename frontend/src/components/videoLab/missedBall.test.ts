import { describe, expect, it } from "vitest";
import { BATCH, batchOf, missedBallMoments } from "./missedBall";

// Spec 970: the moments of a clip the ball path has no ball at, in the order they are worth labelling.
const seen = (...times: number[]) => times.map(time_s => ({ time_s, x: 0.5, y: 0.5, r: 0.005 }));

describe("moments the path has no ball at", () => {
  it("has none where sightings are under a second and a half apart", () => {
    expect(missedBallMoments(seen(0, 0.4, 1.8, 3.2, 4.6))).toEqual([]);
    expect(missedBallMoments(seen(30))).toEqual([]);
    expect(missedBallMoments([])).toEqual([]);
  });

  it("takes the middle of a stretch that holds one moment", () => {
    expect(missedBallMoments(seen(10, 11.5))).toEqual([10.75]);
    expect(missedBallMoments(seen(10, 11.9))).toEqual([10.95]);
  });

  it("spaces moments a second apart, centred, and takes them from the ends inward", () => {
    expect(missedBallMoments(seen(10, 14.5))).toEqual([10.75, 13.75, 11.75, 12.75]);
    expect(missedBallMoments(seen(10, 12))).toEqual([10.5, 11.5]);
  });

  it("takes one from every stretch before a second from any, shortest stretches first", () => {
    expect(missedBallMoments(seen(0, 6, 8, 9.6))).toEqual([8.8, 6.5, 0.5, 7.5, 5.5, 1.5, 4.5, 2.5, 3.5]);
  });

  it("takes equal stretches in time order, whatever order the path came in", () => {
    const inOrder = missedBallMoments(seen(0, 2, 20, 22, 24));
    expect(inOrder.slice(0, 8)).toEqual([0.5, 20.5, 22.5, 2.5, 1.5, 21.5, 23.5, 19.5]);
    expect(missedBallMoments(seen(24, 20, 0, 2, 22))).toEqual(inOrder);
  });

  it("looks no further than the first and last sighting", () => {
    const moments = missedBallMoments(seen(30, 33));
    expect(Math.min(...moments)).toBeGreaterThan(30);
    expect(Math.max(...moments)).toBeLessThan(33);
  });

  it("counts a ball carried across unseen seconds as unseen in between", () => {
    const path = [{ time_s: 5, x: 0.5, y: 0.5, r: 0.005 }, { time_s: 8, x: 0.5, y: 0.5, r: 0.005, held: true }];
    expect(missedBallMoments(path)).toEqual([5.5, 7.5, 6.5]);
  });
});

describe("a batch of moments", () => {
  const moments = missedBallMoments(seen(0, 150)); // 150 moments, ends inward
  it("is the next sixty in the order they are worth, sent in time order", () => {
    expect(BATCH).toBe(60);
    expect(moments).toHaveLength(150);
    const first = batchOf(moments, 0);
    expect(first).toHaveLength(60);
    expect(first).toEqual([...first].sort((a, b) => a - b));
    expect(new Set(first)).toEqual(new Set(moments.slice(0, 60)));
    expect(new Set(batchOf(moments, 1))).toEqual(new Set(moments.slice(60, 120)));
    expect(batchOf(moments, 2)).toHaveLength(30);
    expect(batchOf(moments, 3)).toEqual([]);
  });
});
