import { describe, expect, it } from "vitest";
import type { AnalyticsTag, AnalyticsType } from "./analyticsTags";
import type { Team } from "./labTypes";
import { isMoment, possessionShare } from "./possession";

/* Spec 1270: possession is a share of ball-in-play time, not a moment. */
const tag = (type: AnalyticsType, team: Team | null, time_s: number, end_s = time_s): AnalyticsTag =>
  ({ id: `analytics-${type}-${team ?? "none"}-${Math.round(time_s * 100)}`, type, team, time_s, end_s, track_id: null, evidence: "" });

describe("possessionShare", () => {
  it("is each team's held seconds over both teams' held seconds, every spell counted however short", () => {
    const tags = [tag("possession", "own", 0, 29.5), tag("possession", "opponent", 29.5, 30), tag("possession", "own", 30, 30.5), tag("possession", "opponent", 30.5, 40)];
    expect(possessionShare(tags)).toEqual({ own: 75, opponent: 25, held_s: { own: 30, opponent: 10 } });
  });

  it("leaves out contested spells, stoppages and everything else", () => {
    const tags = [tag("possession", "own", 0, 10), tag("contested_possession", null, 10, 14), tag("ball_out_of_play", null, 14, 30), tag("pass", "own", 2, 3), tag("possession", "opponent", 30, 40)];
    expect(possessionShare(tags)).toEqual({ own: 50, opponent: 50, held_s: { own: 10, opponent: 10 } });
  });

  it("is null when neither team held the ball", () => {
    expect(possessionShare([])).toBeNull();
    expect(possessionShare([tag("pass", "own", 2, 3), tag("possession", null, 0, 5)])).toBeNull();
  });
});

describe("isMoment", () => {
  it("is false for possession and contested possession, true for events", () => {
    expect(isMoment(tag("possession", "own", 0, 10))).toBe(false);
    expect(isMoment(tag("contested_possession", null, 0, 3))).toBe(false);
    for (const type of ["pass", "throw", "ball_out_of_play", "attacking_third_entry", "goal"] as const) expect(isMoment(tag(type, "own", 1))).toBe(true);
  });
});
