import { describe, expect, it } from "vitest";
import type { BallPoint } from "./ball";
import { labAnalytics } from "./decisions";
import type { Assignment, Observation } from "./labTypes";
import type { PitchSource } from "./livePitch";
import { judgedPass, PASS_FEATURES, type PassModel } from "./passJudge";

/* Spec 2520: passes judged by trained weights. Read on film, 199 of 359 passes the rule showed were wrong, most of them
 * the ball never seen going from one to the other. */

const SIZE = { length_m: 60, width_m: 40 };
const VEO: PitchSource = { exact: true, project: (_t, [u, v]) => [u * 60, v * 40] };
const at = (x: number, y: number) => [x / 60 - 0.005, y / 40 - 0.05, x / 60 + 0.005, y / 40];
function standing(track: number, x: number, y: number, until = 6): Observation[] {
  const out: Observation[] = [];
  for (let t = 0; t <= until + 1e-9; t += 0.2) out.push({ track_id: track, time_s: Math.round(t * 100) / 100, team_id: null, role: "player", image_box: at(x, y) });
  return out;
}
function ballFrom(legs: [t0: number, t1: number, x0: number, x1: number, carried?: boolean][]): BallPoint[] {
  const out: BallPoint[] = [];
  for (const [t0, t1, x0, x1, carried] of legs)
    for (let t = t0; t <= t1 + 1e-9; t += 0.2) {
      const f = t1 > t0 ? (t - t0) / (t1 - t0) : 0;
      out.push({ time_s: Math.round(t * 100) / 100, x: (x0 + (x1 - x0) * f) / 60, y: 20 / 40, r: 0, ...(carried ? { carried: true } : {}) });
    }
  return out;
}
const roles: Record<number, Assignment> = {
  1: { team: "own", role: "goalkeeper", source: "you", confidence: 1 }, 2: { team: "opponent", role: "goalkeeper", source: "you", confidence: 1 },
  3: { team: "own", role: "player", source: "you", confidence: 1 }, 5: { team: "own", role: "player", source: "you", confidence: 1 },
};
const timeline = { at: (track: number) => roles[track], tracks: new Map(Object.entries(roles).map(([k, v]) => [Number(k), v])) };
const rows = [...standing(1, 2, 20), ...standing(2, 58, 20), ...standing(3, 20, 20.4), ...standing(5, 35, 20.4)];
const passes = (ball: BallPoint[]) => labAnalytics({ rows, camera: undefined, source: VEO, marks: [], size: SIZE, ball, frame: { w: 1920, h: 1080 }, timeline }).filter(t => t.type === "pass");

describe("passes judged by trained weights", () => {
  it("keeps a pass the picture shows: the ball seen leaving one player's feet and reaching the other's", () => {
    expect(passes(ballFrom([[0, 2, 20, 20], [2.2, 3, 22, 35], [3.2, 6, 35, 35]]))).toMatchObject([{ team: "own", track_id: 3, to_track_id: 5 }]);
  });

  it("drops one the ball was never seen making: only placed at whoever seemed to have it", () => {
    expect(passes(ballFrom([[0, 2, 20, 20, true], [2.2, 3, 22, 35, true], [3.2, 6, 35, 35, true]]))).toEqual([]);
  });

  it("refuses weights trained on other measures rather than judge with them", () => {
    const model: PassModel = { nets: [], features: PASS_FEATURES.slice(1), cut: 0 };
    expect(() => judgedPass(model, PASS_FEATURES.map(() => 0))).toThrow(/other measures/);
  });
});
