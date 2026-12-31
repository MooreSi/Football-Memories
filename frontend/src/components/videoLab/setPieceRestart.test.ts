import { describe, expect, it } from "vitest";
import type { AnalyticsTag, AnalyticsType } from "./analyticsTags";
import type { HudlTag } from "./hudlTags";
import type { Team } from "./labTypes";
import { afterSetPieces, clubSetPieces, matchSetPieces, type ClubSetPieces } from "./setPieceRestart";

const tag = (type: AnalyticsType, team: Team | null, time_s: number, end_s = time_s, id = `${type}-${time_s}`): AnalyticsTag =>
  ({ id, type, team, time_s, end_s, track_id: null, evidence: "test" });
const at = (tags: AnalyticsTag[]) => tags.map(t => `${t.type}@${t.time_s}${t.end_s !== t.time_s ? `-${t.end_s}` : ""}${t.team ? `:${t.team}` : ""}`);
const club = (outs: number[], goalKicks: [number, Team][], corners: [number, Team][], restarts: number[] = []): ClubSetPieces => ({
  goal_kick: { outs, takes: goalKicks.map(([time_s, team]) => ({ time_s, team })), restarts: [...restarts, ...corners.map(c => c[0])].sort((a, b) => a - b) },
  corner: { outs, takes: corners.map(([time_s, team]) => ({ time_s, team })), restarts: [...restarts, ...goalKicks.map(g => g[0])].sort((a, b) => a - b) },
});

describe("afterSetPieces: from the ball going out to a goal kick or corner the app calls only the restart", () => {
  it("drops the calls while the keeper fetches the ball (Cropredy 42:28.1 out, goal kick 42:43.1)", () => {
    const out = afterSetPieces([tag("shot", "own", 2546), tag("defensive_third_entry", "opponent", 2549.6), tag("pass", "opponent", 2552, 2553),
      tag("goal_kick", "opponent", 2563.1), tag("pass", "opponent", 2564, 2565)], club([2548.1], [[2563.1, "opponent"]], []));
    expect(at(out)).toEqual(["shot@2546:own", "goal_kick@2563.1:opponent", "pass@2564-2565:opponent"]);
  });

  it("holds to the app's own corner a moment before Veo's (Easington 25:10.3 out, app corner 25:32.7, Veo 25:33.5)", () => {
    const out = afterSetPieces([tag("attacking_third_entry", "own", 1512.4), tag("attacking_third_entry", "own", 1524.4), tag("pass", "own", 1525, 1526),
      tag("corner", "own", 1532.7), tag("pass", "own", 1533.3, 1534)], club([1510.3], [], [[1533.5, "own"]]));
    expect(at(out)).toEqual(["corner@1532.7:own", "pass@1533.3-1534:own"]);
  });

  it("calls the club's corner where the app had none (Easington 54:08.7 out, corner 54:21.7)", () => {
    const out = afterSetPieces([tag("defensive_third_entry", "opponent", 3249.9), tag("pass", "opponent", 3250.5, 3251), tag("chance", "opponent", 3252.6),
      tag("pass", "opponent", 3260.9, 3262)], club([3248.7], [], [[3261.7, "opponent"]]));
    expect(at(out)).toEqual(["corner@3261.7:opponent"]);
  });

  it("keeps the shot that put the ball out, a moment after the out-of-play (Cropredy 42:28.1 out, shot 42:28.3)", () => {
    const out = afterSetPieces([tag("shot", "own", 2548.3), tag("defensive_third_entry", "opponent", 2549.6), tag("goal_kick", "opponent", 2563.1)],
      club([2548.1], [[2563.1, "opponent"]], []));
    expect(at(out)).toEqual(["shot@2548.3:own", "goal_kick@2563.1:opponent"]);
  });

  it("ends the hold at the club's corner when the app calls the same corner a moment later, and lists it at the club's time (Easington 54:21.7)", () => {
    const out = afterSetPieces([tag("pass", "opponent", 3255, 3256), tag("pass", "opponent", 3263.3, 3264), tag("corner", "opponent", 3264.5)],
      club([3248.7], [], [[3261.7, "opponent"]]));
    expect(at(out)).toEqual(["corner@3261.7:opponent", "pass@3263.3-3264:opponent"]);
  });

  it("does not hold across another restart between the out-of-play and the corner", () => {
    const tags = [tag("pass", "own", 105, 106), tag("corner", "own", 115)];
    expect(afterSetPieces(tags, club([100], [], [[115, "own"]], [103]))).toEqual(tags);
  });

  it("holds before an app goal kick the club did not tag, from the club's out-of-play", () => {
    const out = afterSetPieces([tag("defensive_third_entry", "opponent", 204), tag("goal_kick", "opponent", 212)], club([200], [], []));
    expect(at(out)).toEqual(["goal_kick@212:opponent"]);
  });

  it("with no club tags, holds from the app's out-of-play to its corner", () => {
    const out = afterSetPieces([tag("ball_out_of_play", null, 50), tag("attacking_third_entry", "own", 53), tag("corner", "own", 60)], null);
    expect(at(out)).toEqual(["ball_out_of_play@50", "corner@60:own"]);
  });

  // Sutton 3:05.4 (spec 2540): our corner was swung in, and the app timed the corner itself 0.6 s after the kick.
  it("keeps the cross that is the app's own corner being taken, up to a second before the corner's time", () => {
    const crossed = (t: number, team: Team = "own", c: ClubSetPieces | null = null) =>
      at(afterSetPieces([tag("ball_out_of_play", null, 50), tag("cross", team, t), tag("corner", "own", 60)], c)).includes(`cross@${t}:${team}`);
    expect(crossed(59.4)).toBe(true);
    expect(crossed(58.8)).toBe(false);
    expect(crossed(59.4, "opponent")).toBe(false);
    expect(at(afterSetPieces([tag("ball_out_of_play", null, 50), tag("cross", "own", 59.4), tag("goal_kick", "own", 60)], null))).toEqual(["ball_out_of_play@50", "goal_kick@60:own"]);
    // The club's corner is on the kick itself.
    expect(crossed(59.4, "own", club([50], [], [[60, "own"]]))).toBe(false);
  });

  it("cuts possession out of the dead ball", () => {
    const out = afterSetPieces([tag("possession", "own", 90, 120)], club([100], [[108, "opponent"]], []));
    expect(at(out)).toEqual(["possession@90-100:own", "goal_kick@108:opponent", "possession@108-120:own"]);
  });
});

describe("the club's goal kicks and corners", () => {
  it("reads Veo's events in run time, every other restart a stop", () => {
    const veo = { events: [{ id: "a", type: "out_of_play", time_s: 100, side: "opponent" }, { id: "b", type: "goal_kick", time_s: 112, side: "own" },
      { id: "c", type: "corner", time_s: 150, side: "opponent" }, { id: "d", type: "throw_in", time_s: 170, side: "own" }, { id: "e", type: "shot", time_s: 180, side: "own" }], highlights: [] };
    expect(clubSetPieces(null, veo)).toEqual({
      goal_kick: { outs: [100], takes: [{ time_s: 112, team: "own" }], restarts: [150, 170] },
      corner: { outs: [100], takes: [{ time_s: 150, team: "opponent" }], restarts: [112, 170] },
    });
  });

  it("moves Hudl's goal kick and corner clips to the ball coming back in", () => {
    const hudl: HudlTag[] = [{ id: "g", code: "GOAL KICK", label: "Goal kick", type: "goal_kick", team: "own", time_s: 80, end_s: 92, source_time_s: 80 },
      { id: "c", code: "CORNER", label: "Corner", type: "corner", team: "opponent", time_s: 200, end_s: 215, source_time_s: 200 }];
    expect(clubSetPieces(hudl, undefined)).toEqual({
      goal_kick: { outs: [], takes: [{ time_s: 85, team: "own" }], restarts: [207] },
      corner: { outs: [], takes: [{ time_s: 207, team: "opponent" }], restarts: [85] },
    });
  });

  it("reads a published match's Veo events in match time", () => {
    const events = [{ type: "OUT OF PLAY", side: "own", time_s: 2548.1 }, { type: "GOAL KICK", side: "opponent", time_s: 2563.1 }, { type: "FREE KICK", side: "own", time_s: 2600 }];
    expect(matchSetPieces(events)).toEqual({
      goal_kick: { outs: [2548.1], takes: [{ time_s: 2563.1, team: "opponent" }], restarts: [2600] },
      corner: { outs: [2548.1], takes: [], restarts: [2563.1, 2600] },
    });
  });

  it("is null with no club tags", () => {
    expect(clubSetPieces(null, undefined)).toBeNull();
    expect(matchSetPieces([])).toBeNull();
  });
});
