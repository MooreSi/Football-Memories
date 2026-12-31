import { describe, expect, it } from "vitest";
import type { AnalyticsTag, AnalyticsType } from "./analyticsTags";
import type { HudlTag } from "./hudlTags";
import type { Team } from "./labTypes";
import { afterGoals, clubRestarts, matchRestarts } from "./goalRestart";

const tag = (type: AnalyticsType, team: Team | null, time_s: number, end_s = time_s, id = `${type}-${time_s}`): AnalyticsTag =>
  ({ id, type, team, time_s, end_s, track_id: null, evidence: "test" });
const at = (tags: AnalyticsTag[]) => tags.map(t => `${t.type}@${t.time_s}${t.end_s !== t.time_s ? `-${t.end_s}` : ""}${t.team ? `:${t.team}` : ""}`);

describe("afterGoals: after a goal the next call is the kick-off", () => {
  // Cropredy window 22:09 (run 012b0233): Veo's goal at 1:44, its kick-off at 2:12; the app called a
  // pass at 1:56 while the players walked the ball back to the centre spot.
  const club = { goals: [{ time_s: 104, team: "own" as Team }], kickOffs: [{ time_s: 132.5, team: "opponent" as Team }] };

  it("drops the passes and entries between the goal and the kick-off, and calls the kick-off", () => {
    const out = afterGoals([
      tag("pass", "own", 90, 91), tag("on_target", "own", 102, 104), tag("pass", "opponent", 116, 117),
      tag("midfield_third_entry", "opponent", 120), tag("chance", "opponent", 125, 126), tag("pass", "opponent", 140, 141),
    ], club);
    expect(at(out)).toEqual(["pass@90-91:own", "on_target@102-104:own", "kick_off@132.5:opponent", "pass@140-141:opponent"]);
  });

  it("keeps the goal itself and cuts possession out of the dead ball", () => {
    const out = afterGoals([tag("possession", "own", 95, 110), tag("goal", "own", 104.5), tag("possession", "opponent", 125, 145)], club);
    expect(at(out)).toEqual(["possession@95-104:own", "goal@104.5:own", "kick_off@132.5:opponent", "possession@132.5-145:opponent"]);
  });

  it("does not add a second kick-off beside one the app already called", () => {
    const out = afterGoals([tag("kick_off", "opponent", 133.4), tag("pass", "opponent", 136, 137)], club);
    expect(at(out)).toEqual(["kick_off@133.4:opponent", "pass@136-137:opponent"]);
  });

  it("makes the kick-off the first call when the app's kick-off is a moment after the club's", () => {
    // Cropredy part 1 (real tags): Veo's kick-off at 132.47, the reader's pass at 132.6 (the kick-off
    // itself) and the model's kick-off at 132.67; the list read "pass, kick-off".
    const out = afterGoals([tag("pass", "opponent", 132.6, 134), tag("kick_off", "opponent", 132.7), tag("pass", "own", 137.6, 139.2)], club);
    expect(at(out)).toEqual(["kick_off@132.7:opponent", "pass@137.6-139.2:own"]);
  });

  it("drops an early kick-off the app called during the dead ball", () => {
    const out = afterGoals([tag("kick_off", "own", 108)], club);
    expect(at(out)).toEqual(["kick_off@132.5:opponent"]);
  });

  it("with no club tags, holds from the app's own goal to its restart and calls that a kick-off for the side that conceded", () => {
    const out = afterGoals([tag("goal", "own", 50, 80), tag("pass", "own", 60, 61), tag("pass", "opponent", 85, 86)], null);
    expect(at(out)).toEqual(["goal@50-80:own", "kick_off@80:opponent", "pass@85-86:opponent"]);
  });

  it("trusts the club's goals over the app's where the club tagged the window", () => {
    // Cropredy 22:09: the moments model called an opponent goal at 8:29 and a kick-off at 8:56 that Veo
    // does not have (the match ended 4-0 to us); play between them is real play.
    const out = afterGoals([tag("goal", "opponent", 509), tag("pass", "own", 520, 521), tag("kick_off", "own", 535.7)], club);
    expect(at(out)).toEqual(["kick_off@132.5:opponent", "goal@509:opponent", "pass@520-521:own", "kick_off@535.7:own"]);
  });

  describe("the shot that was the goal (spec 2510)", () => {
    // Leamington, 8a8f: Veo's goal at 561.7, the model's shot at 562.0 and its goal at 563.0. The shot was
    // taken for the dead ball after the goal, and the goal had no scorer.
    const early = { goals: [{ time_s: 561.7, team: "own" as Team }], kickOffs: [{ time_s: 581, team: "opponent" as Team }] };

    it("stays when the club timed the goal before it", () => {
      const out = afterGoals([tag("shot", "own", 562), tag("goal", "own", 563), tag("pass", "opponent", 570, 571)], early);
      expect(at(out)).toEqual(["shot@562:own", "goal@563:own", "kick_off@581:opponent"]);
    });

    it("stays for the other team's goal too", () => {
      const theirs = { goals: [{ time_s: 196.2, team: "opponent" as Team }], kickOffs: [{ time_s: 220, team: "own" as Team }] };
      expect(at(afterGoals([tag("shot", "opponent", 196.3), tag("goal", "opponent", 197)], theirs))).toEqual(["shot@196.3:opponent", "goal@197:opponent", "kick_off@220:own"]);
    });

    it("is one shot: another in the dead ball still goes when the goal has its own before it", () => {
      const out = afterGoals([tag("shot", "own", 561), tag("goal", "own", 561.9), tag("shot", "own", 563)], early);
      expect(at(out)).toEqual(["shot@561:own", "goal@561.9:own", "kick_off@581:opponent"]);
    });

    it("is not the other team's shot, nor one long after the goal", () => {
      const out = afterGoals([tag("shot", "opponent", 562.2), tag("goal", "own", 563), tag("shot", "own", 575)], early);
      expect(at(out)).toEqual(["goal@563:own", "kick_off@581:opponent"]);
    });
  });

  it("holds nothing back when no kick-off is known after the goal", () => {
    const out = afterGoals([tag("pass", "own", 120, 121)], { goals: [{ time_s: 104, team: "own" }], kickOffs: [] });
    expect(at(out)).toEqual(["pass@120-121:own"]);
  });

  it("does not pair a goal with a kick-off more than three minutes later", () => {
    const out = afterGoals([tag("pass", "own", 200, 201)], { goals: [{ time_s: 10, team: "own" }], kickOffs: [{ time_s: 250, team: null }] });
    expect(at(out)).toEqual(["pass@200-201:own"]);
  });

  it("calls a centre-spot restart the club tagged as a kick-off with no goal before it a kick-off, not a goal", () => {
    // The second half's kick-off: the app read a restart from the centre spot as a goal.
    const out = afterGoals([tag("goal", "own", 280, 300), tag("pass", "opponent", 290, 291)], { goals: [], kickOffs: [{ time_s: 300.4, team: "opponent" }] });
    expect(at(out)).toEqual(["pass@290-291:opponent", "kick_off@300:opponent"]);
  });

  it("returns the tags unchanged when there is no goal", () => {
    const tags = [tag("pass", "own", 10, 11), tag("throw", "opponent", 20)];
    expect(afterGoals(tags, { goals: [], kickOffs: [{ time_s: 5, team: "own" }] })).toEqual(tags);
  });
});

describe("clubRestarts: the club's goals and kick-offs in run time", () => {
  it("reads Veo's goal and kick-off events with their sides", () => {
    const veo = { events: [{ id: "a", type: "goal", time_s: 104, side: "own" }, { id: "b", type: "kick_off", time_s: 132.5, side: "opponent" }, { id: "c", type: "pass", time_s: 116 }], highlights: [] };
    expect(clubRestarts(null, veo)).toEqual({ goals: [{ time_s: 104, team: "own" }], kickOffs: [{ time_s: 132.5, team: "opponent" }] });
  });

  it("moves Hudl's goal and kick-off clips to when they happen (ball in 20 s into a goal clip, kick-off 2 s)", () => {
    const hudl = (type: AnalyticsType, team: Team, time_s: number, end_s: number): HudlTag => ({ id: `${type}-${time_s}`, code: type, label: type, type, team, time_s, end_s, source_time_s: time_s });
    expect(clubRestarts([hudl("goal", "opponent", 80, 110), hudl("kick_off", "own", 120, 135), hudl("pass", "own", 100, 101)], undefined))
      .toEqual({ goals: [{ time_s: 100, team: "opponent" }], kickOffs: [{ time_s: 122, team: "own" }] });
  });

  it("is null with no club tags, so the app's own goals count", () => {
    expect(clubRestarts(null, undefined)).toBeNull();
    expect(clubRestarts([], undefined)).toBeNull();
    expect(clubRestarts(null, { events: [], highlights: [] })).toBeNull();
  });
});

describe("matchRestarts: the club's goals and kick-offs from a published match's Veo events", () => {
  it("reads Veo's GOAL and KICK OFF events in match time with their sides (Cropredy, 14 Dec 2026)", () => {
    const events = [
      { type: "KICK OFF", side: "own", time_s: 1329.461, period: 1 }, { type: "SHOT", side: "own", time_s: 1376.7, period: 1 },
      { type: "GOAL", side: "own", time_s: 1774.84, period: 1 }, { type: "KICK OFF", side: "opponent", time_s: 1799.131, period: 1 },
    ];
    expect(matchRestarts(events)).toEqual({
      goals: [{ time_s: 1774.84, team: "own" }],
      kickOffs: [{ time_s: 1329.461, team: "own" }, { time_s: 1799.131, team: "opponent" }],
    });
  });

  it("is null when the record has no Veo events, so the app's own goals count", () => {
    expect(matchRestarts(undefined)).toBeNull();
    expect(matchRestarts([])).toBeNull();
  });
});
