import { describe, expect, it } from "vitest";
import { appMatchMoments, appScore, appTeamData, appTeamMoments, windowAt } from "./appMatch";
import type { MatchMoments } from "../components/videoLab/matchMoments";

const file = (moments: [string, "own" | "opponent", number][]): MatchMoments => ({
  version: 1, label_origin: "analytics_model", model_sha256: null, kits_ab: [[150, 160], [157, 79]], own_ref_ab: null,
  moments: moments.map(([type, side, time_s]) => ({ type, side, time_s, source_time_s: time_s, score: 0.9, rule: null, label_origin: "analytics_model", confirmed: false })),
});
const w = (job_id: string, offset_s: number, duration_s: number, own_kit_index: 0 | 1 | null = 0) => ({ job_id, offset_s, duration_s, own_kit_index });

describe("appMatchMoments (app spec 1280)", () => {
  it("places each window's moments in match time, sides by the kit that is ours", () => {
    const got = appMatchMoments([
      { window: w("a", 100, 600, 0), file: file([["SHOT", "own", 10], ["CORNER KICK", "opponent", 20]]) },
      { window: w("b", 1000, 600, 1), file: file([["GOAL", "own", 5]]) },
    ], null);
    expect(got.map(m => [m.type, m.side, m.time_s, m.job_id, m.run_time_s])).toEqual([
      ["SHOT", "own", 110, "a", 10], ["CORNER KICK", "opponent", 120, "a", 20], ["GOAL", "opponent", 1005, "b", 5],
    ]);
  });

  it("leaves the team unknown where no kit is known to be ours", () => {
    const got = appMatchMoments([{ window: w("a", 0, 600, null), file: file([["SHOT", "own", 10]]) }], null);
    expect(got[0].side).toBeNull();
  });

  it("counts an overlap once: each window keeps its side of the overlap's middle", () => {
    const got = appMatchMoments([
      { window: w("a", 0, 600), file: file([["THROW IN", "own", 590], ["FOUL", "own", 596]]) },
      { window: w("b", 588, 600), file: file([["THROW IN", "own", 2], ["FOUL", "own", 8]]) },
    ], null);
    // Overlap 588-600, middle 594: the first window's 590 and the second's 596 stay.
    expect(got.map(m => [m.type, m.time_s, m.job_id])).toEqual([["THROW IN", 590, "a"], ["FOUL", 596, "b"]]);
  });

  it("drops anything before kick-off and kinds it does not know", () => {
    const got = appMatchMoments([{ window: w("a", 500, 600), file: file([["SHOT", "own", 10], ["SHOT", "own", 80], ["DANCE", "own", 90]]) }], 568);
    expect(got.map(m => m.time_s)).toEqual([580]);
  });

  it("skips a window whose file is missing", () => {
    expect(appMatchMoments([{ window: w("a", 0, 600), file: null }], null)).toEqual([]);
  });
});

describe("the match as the library reads it", () => {
  const moments = appMatchMoments([{ window: w("a", 0, 3000), file: file([
    ["GOAL", "own", 100], ["GOAL", "opponent", 200], ["GOAL", "opponent", 2500], ["SHOT", "own", 90], ["CORNER KICK", "own", 300],
  ]) }], null);

  it("scores goals by side", () => {
    expect(appScore(moments)).toEqual({ ours: 1, theirs: 2 });
    expect(appScore([])).toBeNull();
  });

  it("gives Veo-shaped team data with each event's half", () => {
    const data = appTeamData(moments, [[0, 1500], [1600, 3000]]);
    expect(data.stats).toEqual({});
    expect(data.events.find(e => e.time_s === 2500)).toEqual({ type: "GOAL", side: "opponent", time_s: 2500, period: 2 });
    expect(data.events.find(e => e.time_s === 100)?.period).toBe(1);
  });

  it("names team moments as Veo's are named, from 10 s before", () => {
    const team = appTeamMoments(moments);
    const corner = team.find(m => m.category === "OUR CORNER")!;
    expect(corner).toMatchObject({ side: "own", time_s: 290, duration_s: 15, team: true });
    expect(team.find(m => m.category === "OPPONENT GOAL")).toBeTruthy();
  });
});

describe("windowAt", () => {
  const windows = [w("a", 100, 600), w("b", 688, 600)];
  it("finds the window that shows a match time, the later one past an overlap's middle", () => {
    expect(windowAt(windows, 150)?.job_id).toBe("a");
    expect(windowAt(windows, 690)?.job_id).toBe("a");
    expect(windowAt(windows, 695)?.job_id).toBe("b");
    expect(windowAt(windows, 50)).toBeNull();
    expect(windowAt(windows, 2000)).toBeNull();
  });
});

// Owner, 14 Dec 2026: Cropredy read 5-2 against Veo's 4-0; the extra goals were the model's least sure.
it("leaves the model's unsure goals out of the score and the app's moments", () => {
  const f = file([["GOAL", "own", 10], ["GOAL", "opponent", 200]]);
  f.moments[1].score = 0.5;
  const got = appMatchMoments([{ window: w("a", 0, 600, 0), file: f }], null);
  expect(got.map(m => [m.type, m.time_s])).toEqual([["GOAL", 10]]);
  expect(appScore(got)).toEqual({ ours: 1, theirs: 0 });
});
