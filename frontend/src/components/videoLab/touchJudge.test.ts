import { describe, expect, it } from "vitest";
import type { BallPoint } from "./ball";
import { labAnalytics } from "./decisions";
import type { Assignment, Observation } from "./labTypes";
import type { PitchSource } from "./livePitch";
import { judgedTouch, WON_FEATURES, type TouchModel } from "./touchJudge";

/* Spec 2530: balls won judged by trained weights. Read on film, 212 of 359 balls won the rule showed were wrong, most of
 * them no change of possession at all. */

const SIZE = { length_m: 60, width_m: 40 };
const VEO: PitchSource = { exact: true, project: (_t, [u, v]) => [u * 60, v * 40] };
const at = (x: number, y: number) => [x / 60 - 0.005, y / 40 - 0.05, x / 60 + 0.005, y / 40];
function standing(track: number, x: number, y: number, until = 6): Observation[] {
  const out: Observation[] = [];
  for (let t = 0; t <= until + 1e-9; t += 0.2) out.push({ track_id: track, time_s: Math.round(t * 100) / 100, team_id: null, role: "player", image_box: at(x, y) });
  return out;
}
function ballFrom(legs: [t0: number, t1: number, x0: number, x1: number][], carried = false): BallPoint[] {
  const out: BallPoint[] = [];
  for (const [t0, t1, x0, x1] of legs)
    for (let t = t0; t <= t1 + 1e-9; t += 0.2) {
      const f = t1 > t0 ? (t - t0) / (t1 - t0) : 0;
      out.push({ time_s: Math.round(t * 100) / 100, x: (x0 + (x1 - x0) * f) / 60, y: 20 / 40, r: 0, ...(carried ? { carried: true } : {}) });
    }
  return out;
}
const roles: Record<number, Assignment> = {
  1: { team: "own", role: "goalkeeper", source: "you", confidence: 1 }, 2: { team: "opponent", role: "goalkeeper", source: "you", confidence: 1 },
  3: { team: "own", role: "player", source: "you", confidence: 1 }, 6: { team: "opponent", role: "player", source: "you", confidence: 1 },
};
const timeline = { at: (track: number) => roles[track], tracks: new Map(Object.entries(roles).map(([k, v]) => [Number(k), v])) };
const rows = [...standing(1, 2, 20), ...standing(2, 58, 20), ...standing(6, 30, 20.4), ...standing(3, 34, 20.4)];
const won = (ball: BallPoint[], wonModel?: null) => labAnalytics({ rows, camera: undefined, source: VEO, marks: [], size: SIZE, ball, frame: { w: 1920, h: 1080 }, timeline, ...(wonModel === null ? { wonModel } : {}) }).filter(t => t.type === "ball_won");
const legs: [number, number, number, number][] = [[0, 2, 30, 30], [2.2, 2.6, 31, 34], [2.8, 6, 34, 34]];

describe("balls won judged by trained weights", () => {
  it("the rule alone calls both of these a ball won by our player", () => {
    expect(won(ballFrom(legs), null)).toMatchObject([{ team: "own", track_id: 3 }]);
    expect(won(ballFrom(legs, true), null)).toMatchObject([{ team: "own", track_id: 3 }]);
  });

  it("keeps one the picture shows: the ball seen leaving their player and reaching ours", () => {
    expect(won(ballFrom(legs))).toMatchObject([{ team: "own", track_id: 3 }]);
  });

  it("drops one the ball was never seen making: only placed at whoever seemed to have it", () => {
    expect(won(ballFrom(legs, true))).toEqual([]);
  });

  it("refuses weights trained on other measures", () => {
    const model: TouchModel = { nets: [], features: WON_FEATURES.slice(1), cut: 0 };
    expect(() => judgedTouch(model, WON_FEATURES, WON_FEATURES.map(() => 0))).toThrow(/other measures/);
  });
});
