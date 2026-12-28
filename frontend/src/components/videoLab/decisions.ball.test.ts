import { describe, expect, it } from "vitest";
import { labBall } from "./decisions";
import type { BallChains } from "./ballChains";
import type { TeamTimeline } from "./kits";
import type { Assignment, Observation } from "./labTypes";

const W = 1920, H = 1080, STEP = 1 / 15;
const chain = (id: number, at: (i: number) => [number, number], score: number) => ({ id, shot: 0, points: Array.from({ length: 45 }, (_, i) => {
  const [x, y] = at(i);
  return [i * STEP, x / W, y / H, 30 / W, 30 / H, score, x / W, y / H];
}) });
const chains: BallChains = { version: 1, step_s: STEP, chains: [chain(1, i => [400 + i * 10, 200], 0.9), chain(2, i => [900 + i * 8, 700], 0.6)] };
// Track 1 stands where the first ball is kicked about, track 2 where the second one is played.
const rows = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap(i => [
  { time_s: i / 3, track_id: 1, image_box: [(380 + i * 50) / W, 60 / H, (430 + i * 50) / W, 210 / H] },
  { time_s: i / 3, track_id: 2, image_box: [(880 + i * 40) / W, 555 / H, (930 + i * 40) / W, 705 / H] },
]) as unknown as Observation[];
const assignments = { image_width: W, image_height: H, observations: rows } as never;
const timeline = (roles: Record<number, Assignment["role"]>): TeamTimeline => {
  const tracks = new Map(Object.entries(roles).map(([id, role]) => [Number(id), { team: null, role, source: "model", confidence: 1 } as Assignment]));
  return { tracks, at: id => tracks.get(id) };
};
const who = (roles: Record<number, Assignment["role"]>, offPitch: number[] = []) => ({ rows, timeline: timeline(roles), offPitch: new Set(offPitch), marks: [], size: null });

describe("labBall with ball chains (spec 940)", () => {
  it("takes the match ball from the chains when the run has them", () => {
    const path = labBall(undefined, undefined, assignments, undefined, chains, who({ 1: "player", 2: "player" }));
    expect(path).toHaveLength(45);
  });
  it("leaves out the ball beside someone the lab has as a sideline person", () => {
    const path = labBall(undefined, undefined, assignments, undefined, chains, who({ 1: "other", 2: "player" }));
    expect(path).toHaveLength(45);
    expect(path.every(p => p.y > 0.5)).toBe(true);
  });
  it("leaves out the ball beside someone standing off the pitch", () => {
    const path = labBall(undefined, undefined, assignments, undefined, chains, who({ 1: "player", 2: "player" }, [1]));
    expect(path.every(p => p.y > 0.5)).toBe(true);
  });
  it("keeps the old path for a run without chains", () => {
    const detections = Array.from({ length: 12 }, (_, i) => JSON.stringify({ time_s: i / 3, detections: [{ kind: "ball", box: [800 + i * 20, 585, 830 + i * 20, 615], score: 0.8 }] })).join("\n");
    expect(labBall(undefined, detections, assignments, undefined, undefined, who({}))).toHaveLength(12);
  });
});

describe("labBall and the path's gaps (spec 1300)", () => {
  // The ball rolls until 3 s and again from 5 s; at 4 s it is seen twice.
  const roll = (id: number, t0: number, x0: number, n: number) => ({ id, shot: 0, points: Array.from({ length: n }, (_, i) => [t0 + i * STEP, (x0 + i * 8) / W, 700 / H, 30 / W, 30 / H, 0.8, (x0 + i * 8) / W, 700 / H]) });
  const run: BallChains = { version: 1, step_s: STEP, chains: [roll(1, 0, 600, 45), roll(2, 5, 1000, 45), roll(3, 4, 975, 2)] };
  const at4 = (options: Parameters<typeof labBall>[7]) => labBall(undefined, undefined, assignments, undefined, run, who({ 1: "player", 2: "player" }), undefined, { carry: false, ...options }).filter(p => p.time_s >= 4 && p.time_s < 5);
  it("takes a real sighting in a gap on a run that asks for it (whole-pitch Veo)", () => expect(at4({ gaps: {} })).toHaveLength(2));
  it("leaves a Hudl run's path as it was: half of what it added there was cones and spares", () => expect(at4({})).toEqual([]));
});
