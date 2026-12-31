import { describe, expect, it } from "vitest";
import type { AnalyticsTag, AnalyticsType } from "./analyticsTags";
import type { HudlTag } from "./hudlTags";
import type { Team } from "./labTypes";
import { afterThrowIns, clubThrowIns, matchThrowIns, type ClubThrowIns } from "./throwRestart";

const tag = (type: AnalyticsType, team: Team | null, time_s: number, end_s = time_s, id = `${type}-${time_s}`): AnalyticsTag =>
  ({ id, type, team, time_s, end_s, track_id: null, evidence: "test" });
const at = (tags: AnalyticsTag[]) => tags.map(t => `${t.type}@${t.time_s}${t.end_s !== t.time_s ? `-${t.end_s}` : ""}${t.team ? `:${t.team}` : ""}`);
const club = (outs: number[], throws: [number, Team][], restarts: number[] = []): ClubThrowIns =>
  ({ outs, throws: throws.map(([time_s, team]) => ({ time_s, team })), restarts });

describe("afterThrowIns: from the ball going out to the throw-in the app calls only the throw", () => {
  it("drops the entries and passes while the ball is out (Cropredy 33:26 out, 33:33.7 throw)", () => {
    const out = afterThrowIns([
      tag("pass", "own", 1990, 1992), tag("ball_out_of_play", "opponent", 2006), tag("midfield_third_entry", "own", 2012.4),
      tag("pass", "own", 2012.6, 2013), tag("throw", "own", 2013.7), tag("pass", "own", 2015, 2016),
    ], club([2006], [[2013.7, "own"]]));
    expect(at(out)).toEqual(["pass@1990-1992:own", "ball_out_of_play@2006:opponent", "throw@2013.7:own", "pass@2015-2016:own"]);
  });

  it("calls the club's throw-in where the app called another restart (Cropredy 81:16 out, a corner at 81:17, Veo's throw at 81:21)", () => {
    const out = afterThrowIns([tag("corner", "own", 4877.3), tag("pass", "own", 4882, 4883)], club([4876.2], [[4881.1, "own"]]));
    expect(at(out)).toEqual(["throw@4881.1:own", "pass@4882-4883:own"]);
  });

  it("holds to the app's own throw when it is a moment before the club's (Easington 17:50.3 app, 17:52.3 Veo)", () => {
    const out = afterThrowIns([tag("defensive_third_entry", "opponent", 1062.2), tag("throw", "own", 1070.3), tag("pass", "own", 1071, 1072)],
      club([1059.5], [[1072.3, "own"]]));
    expect(at(out)).toEqual(["throw@1070.3:own", "pass@1071-1072:own"]);
  });

  it("holds before an app throw the club did not tag, from the club's out-of-play (Cropredy 29:03.7 out, the app's throw at 29:15.7)", () => {
    // Veo tagged 60 out-of-plays on Cropredy but only 6 throw-ins.
    const out = afterThrowIns([tag("ball_out_of_play", null, 1743.7), tag("pass", "own", 1751.4, 1752), tag("midfield_third_entry", "own", 1753.6),
      tag("throw", "own", 1755.7), tag("pass", "own", 1757, 1758)], club([1743.7], [[1500, "own"]]));
    expect(at(out)).toEqual(["ball_out_of_play@1743.7", "throw@1755.7:own", "pass@1757-1758:own"]);
  });

  it("starts that hold at the club's out-of-play, not an earlier one of the app's (Cropredy 71:07 app, 71:11.2 Veo)", () => {
    const out = afterThrowIns([tag("ball_out_of_play", null, 4267), tag("pass", "own", 4268.1, 4269), tag("defensive_third_entry", "opponent", 4273.1),
      tag("throw", "opponent", 4284)], club([4271.2], []));
    expect(at(out)).toEqual(["ball_out_of_play@4267", "pass@4268.1-4269:own", "throw@4284:opponent"]);
  });

  it("does not hold before an app throw with a club restart between it and the out-of-play", () => {
    const tags = [tag("pass", "own", 105, 106), tag("throw", "own", 115)];
    expect(afterThrowIns(tags, club([100], [], [103]))).toEqual(tags);
  });

  it("cuts possession out of the dead ball", () => {
    const out = afterThrowIns([tag("possession", "own", 90, 120)], club([100], [[108, "opponent"]]));
    expect(at(out)).toEqual(["possession@90-100:own", "throw@108:opponent", "possession@108-120:own"]);
  });

  it("holds nothing back when no out-of-play is known shortly before the throw", () => {
    const tags = [tag("pass", "own", 80, 81), tag("throw", "own", 100)];
    expect(afterThrowIns(tags, club([40], [[100, "own"]]))).toEqual(tags);
  });

  it("does not pair an out-of-play with a throw when the club tagged another restart between", () => {
    const tags = [tag("pass", "own", 95, 96), tag("throw", "own", 110)];
    expect(afterThrowIns(tags, club([90], [[110, "own"]], [100]))).toEqual(tags);
  });

  it("with the club's throw-ins but no out-of-play (Hudl), starts the hold at the app's own out-of-play", () => {
    const out = afterThrowIns([tag("ball_out_of_play", null, 50), tag("pass", "own", 55, 56), tag("throw", "own", 60)], club([], [[60, "own"]]));
    expect(at(out)).toEqual(["ball_out_of_play@50", "throw@60:own"]);
  });

  it("with no club tags, holds from the app's out-of-play to its throw", () => {
    const out = afterThrowIns([tag("ball_out_of_play", null, 50), tag("attacking_third_entry", "own", 53), tag("throw", "opponent", 60), tag("pass", "opponent", 61, 62)], null);
    expect(at(out)).toEqual(["ball_out_of_play@50", "throw@60:opponent", "pass@61-62:opponent"]);
  });

  // Cropredy 23:01 (spec 2540): the app read the ball going out 2.6 s before our real shot, which had put it out.
  it("keeps the shot that put the ball out, which the app's own out-of-play can come up to 3 s before", () => {
    const shot = (t: number) => at(afterThrowIns([tag("ball_out_of_play", null, 50), tag("pass", "own", t - 0.2), tag("shot", "own", t), tag("throw", "own", 65)], null));
    expect(shot(52.6)).toEqual(["ball_out_of_play@50", "shot@52.6:own", "throw@65:own"]);
    expect(shot(53.4)).toEqual(["ball_out_of_play@50", "throw@65:own"]);
    // Veo's is no more than 2 s early.
    expect(at(afterThrowIns([tag("shot", "own", 52.6), tag("throw", "own", 65)], club([50], [[65, "own"]])))).toEqual(["throw@65:own"]);
  });

  it("with no club tags, does not pair across another restart or a long gap (a missed out-of-play)", () => {
    // Cropredy 24:46 out, throws at 24:53 and 25:09: play between the two throws is real play.
    const across = [tag("ball_out_of_play", null, 1486), tag("throw", "own", 1493), tag("pass", "own", 1500, 1501), tag("throw", "own", 1509)];
    expect(at(afterThrowIns(across, null))).toEqual(["ball_out_of_play@1486", "throw@1493:own", "pass@1500-1501:own", "throw@1509:own"]);
    const long = [tag("ball_out_of_play", null, 10), tag("pass", "own", 30, 31), tag("throw", "own", 50)];
    expect(afterThrowIns(long, null)).toEqual(long);
  });
});

describe("the club's throw-ins", () => {
  it("reads Veo's out_of_play and throw_in events in run time, other restarts as stops", () => {
    const veo = { events: [{ id: "a", type: "out_of_play", time_s: 100, side: "opponent" }, { id: "b", type: "throw_in", time_s: 107.7, side: "own" },
      { id: "c", type: "goal_kick", time_s: 150, side: "own" }, { id: "d", type: "shot", time_s: 160, side: "own" }], highlights: [] };
    expect(clubThrowIns(null, veo)).toEqual({ outs: [100], throws: [{ time_s: 107.7, team: "own" }], restarts: [150] });
  });

  it("moves Hudl's throw-in clips to the ball coming back in (5 s into the clip)", () => {
    const hudl: HudlTag[] = [{ id: "t", code: "THROW IN", label: "Throw in", type: "throw", team: "opponent", time_s: 80, end_s: 92, source_time_s: 80 }];
    expect(clubThrowIns(hudl, undefined)).toEqual({ outs: [], throws: [{ time_s: 85, team: "opponent" }], restarts: [] });
  });

  it("reads a published match's Veo events in match time", () => {
    const events = [{ type: "OUT OF PLAY", side: "own", time_s: 1986, period: 1 }, { type: "THROW IN", side: "own", time_s: 1993.7, period: 1 },
      { type: "CORNER KICK", side: "own", time_s: 2100, period: 1 }];
    expect(matchThrowIns(events)).toEqual({ outs: [1986], throws: [{ time_s: 1993.7, team: "own" }], restarts: [2100] });
  });

  it("is null with no club tags", () => {
    expect(clubThrowIns(null, undefined)).toBeNull();
    expect(matchThrowIns([])).toBeNull();
  });
});
