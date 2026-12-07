import { describe, expect, it } from "vitest";
import type { AnalyticsTag } from "./analyticsTags";
import type { BallPoint } from "./ball";
import { labAnalytics } from "./decisions";
import type { Assignment, Observation } from "./labTypes";
import type { PitchSource } from "./livePitch";
import { withReaderPlay } from "./matchMoments";

/* A whole-pitch Veo run takes its events from the match moments model, which names no player, so the
 * pass arrows and the ring on the player on the ball (the pitch reader's tags) went missing from its
 * video. The reader runs there too, through Veo's own follow-cam calibration, and its play tags join
 * the model's events. */

const SIZE = { length_m: 60, width_m: 40 };
/** Veo's calibration stand-in: follow-cam frame fractions straight onto a 60 x 40 m pitch. */
const VEO: PitchSource = { exact: true, project: (_t, [u, v]) => [u * 60, v * 40] };
const at = (x: number, y: number) => [x / 60 - 0.005, y / 40 - 0.05, x / 60 + 0.005, y / 40];

function standing(track: number, x: number, y: number, until = 6): Observation[] {
  const out: Observation[] = [];
  for (let t = 0; t <= until + 1e-9; t += 0.2) out.push({ track_id: track, time_s: Math.round(t * 100) / 100, team_id: null, role: "player", image_box: at(x, y) });
  return out;
}
function ballFrom(legs: [t0: number, t1: number, x0: number, x1: number][]): BallPoint[] {
  const out: BallPoint[] = [];
  for (const [t0, t1, x0, x1] of legs)
    for (let t = t0; t <= t1 + 1e-9; t += 0.2) {
      const f = t1 > t0 ? (t - t0) / (t1 - t0) : 0;
      out.push({ time_s: Math.round(t * 100) / 100, x: (x0 + (x1 - x0) * f) / 60, y: 20 / 40, r: 0 });
    }
  return out;
}
const roles: Record<number, Assignment> = {
  1: { team: "own", role: "goalkeeper", source: "you", confidence: 1 }, 2: { team: "opponent", role: "goalkeeper", source: "you", confidence: 1 },
  3: { team: "own", role: "player", source: "you", confidence: 1 }, 5: { team: "own", role: "player", source: "you", confidence: 1 },
};
const timeline = { at: (track: number) => roles[track], tracks: new Map(Object.entries(roles).map(([k, v]) => [Number(k), v])) };

describe("pass arrows on a whole-pitch run", () => {
  it("the pitch reader reads play through Veo's calibration when the run has no camera of its own", () => {
    const rows = [...standing(1, 2, 20), ...standing(2, 58, 20), ...standing(3, 20, 20.4), ...standing(5, 35, 20.4)];
    const ball = ballFrom([[0, 2, 20, 20], [2.2, 3, 22, 35], [3.2, 6, 35, 35]]);
    const tags = labAnalytics({ rows, camera: undefined, source: VEO, marks: [], size: SIZE, ball, frame: { w: 1920, h: 1080 }, timeline });
    const passes = tags.filter(t => t.type === "pass");
    expect(passes).toHaveLength(1);
    expect(passes[0]).toMatchObject({ team: "own", track_id: 3, to_track_id: 5 });
    expect(tags.some(t => t.type === "possession" && t.track_id !== null)).toBe(true);
  });

  it("without a camera or a calibration there is still nothing to read", () => {
    expect(labAnalytics({ rows: standing(3, 20, 20), camera: undefined, marks: [], size: SIZE, ball: ballFrom([[0, 2, 20, 20]]), frame: { w: 1920, h: 1080 }, timeline })).toEqual([]);
  });

  // Owner, 7 December 2026: a Veo match should get the Hudl-style analytics in its moments too (the
  // reader's thirds and box entries and chances), not only its passes. The model's own kinds stay its alone.
  it("the model's events stay; the reader adds every Hudl-style tag the model never names", () => {
    const tag = (type: AnalyticsTag["type"], time_s: number, id = `${type}-${time_s}`): AnalyticsTag => ({ id, type, team: "own", time_s, end_s: time_s + 1, track_id: null, evidence: "" });
    const model = [tag("shot", 10, "m-shot"), tag("throw", 30, "m-throw")];
    const reader = [tag("possession", 2), tag("pass", 5), tag("cross", 12), tag("contested_possession", 14), tag("shot", 10.2), tag("throw", 30.4), tag("ball_out_of_play", 29), tag("attacking_third_entry", 8),
      tag("midfield_third_entry", 6), tag("defensive_third_entry", 4), tag("penalty_area_entry", 9), tag("chance", 9.5), tag("on_target", 9.8), tag("goal", 10.5), tag("corner", 31), tag("goal_kick", 33), tag("free_kick", 35)];
    expect(withReaderPlay(model, reader).map(t => [t.type, t.time_s])).toEqual([
      ["possession", 2], ["defensive_third_entry", 4], ["pass", 5], ["midfield_third_entry", 6], ["attacking_third_entry", 8], ["penalty_area_entry", 9],
      ["chance", 9.5], ["on_target", 9.8], ["shot", 10], ["cross", 12], ["contested_possession", 14], ["throw", 30],
    ]);
  });
});
