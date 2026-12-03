import { describe, expect, it } from "vitest";
import { momentsAsAnalytics, type MatchMoments } from "./matchMoments";

/* Spec 980: the model's two kits are mapped to the teams by whichever kit you taught. */
const YELLOW = [150, 175], PURPLE = [137, 97];
const moment = (side: "own" | "opponent", type = "SHOT") => ({ type, side, time_s: 12.5, source_time_s: 757.5, score: 0.8, rule: null, label_origin: "analytics_model", confirmed: false });
const file = (moments: MatchMoments["moments"]): MatchMoments => ({ version: 1, label_origin: "analytics_model", model_sha256: "a".repeat(64), kits_ab: [YELLOW, PURPLE], own_ref_ab: null, moments });

describe("teams of match moments from the kits you taught (spec 980)", () => {
  it("the opponent's kit alone still names both teams: the other kit is ours", () => {
    // You taught purple as the opponent; the model's first kit (its "own") is yellow, so that is us.
    const tags = momentsAsAnalytics(file([moment("own"), moment("opponent", "GOAL")]), undefined, [60, ...PURPLE]);
    expect(tags.map(t => [t.type, t.team])).toEqual([["shot", "own"], ["goal", "opponent"]]);
    // And taught the other way round.
    expect(momentsAsAnalytics(file([moment("own")]), undefined, [120, ...YELLOW])[0].team).toBe("opponent");
  });

  it("our kit decides when both are taught", () => {
    expect(momentsAsAnalytics(file([moment("own")]), [60, ...PURPLE], [120, ...YELLOW])[0].team).toBe("opponent");
  });

  it("with neither kit taught there is no team, never a guess", () => {
    expect(momentsAsAnalytics(file([moment("own")]))[0].team).toBeNull();
    expect(momentsAsAnalytics(file([moment("own")]), undefined, undefined)[0].team).toBeNull();
  });
});
