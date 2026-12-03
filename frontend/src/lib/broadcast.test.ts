import { describe, expect, it } from "vitest";
import type { HudlMoment } from "../api/hudl";
import { matchGoals } from "./goals";
import { broadcastCallAt, hudlBroadcastTags, matchClock, scoreAt, veoBroadcastTags } from "./broadcast";

// Owner request 3 December 2026: broadcast graphics on a Hudl or Veo match. A strap with the
// moment at the playhead (toggled) and a score bug with the score at that point (always).

// Hudl goal tags are 25 s clips and the ball goes in 20 s in (measured, goals.ts GOAL_LAG_S).
const hudl: HudlMoment[] = [
  { id: "g1", category: "ASTON VILLA GOAL", time_s: 100, duration_s: 25 },
  { id: "g2", category: "OPPOSITION GOAL", time_s: 400, duration_s: 25 },
  { id: "c1", category: "ASTON VILLA CHANCE", time_s: 300, duration_s: 15 },
  { id: "c2", category: "OPPOSITION CHANCE", time_s: 600, duration_s: 15 },
  { id: "p1", category: "ASTON VILLA POSSESSION", time_s: 700, duration_s: 40 },
  { id: "s1", category: "SAM EXAMPLE", time_s: 302, duration_s: 10 },
];

describe("scoreAt", () => {
  const goals = matchGoals({ source: "hudl", moments: hudl }, "Aston Villa").goals;

  it("counts a Hudl goal from the moment the ball goes in, not from the start of its clip", () => {
    expect(scoreAt(goals, 110)).toMatchObject({ ours: 0, theirs: 0 });
    expect(scoreAt(goals, 119.9)).toMatchObject({ ours: 0, theirs: 0 });
    expect(scoreAt(goals, 120)).toMatchObject({ ours: 1, theirs: 0 });
    expect(scoreAt(goals, 500)).toMatchObject({ ours: 1, theirs: 1 });
  });

  it("is 0-0 before any goal, and leaves goals added without a time out of the running score", () => {
    const listed = [{ side: "ours" as const, time_s: null }, { side: "theirs" as const, time_s: 50 }];
    expect(scoreAt(listed, 0)).toEqual({ ours: 0, theirs: 0, untimed: 1 });
    expect(scoreAt(listed, 60)).toEqual({ ours: 0, theirs: 1, untimed: 1 });
  });
});

describe("Hudl calls on the strap", () => {
  const tags = hudlBroadcastTags(hudl, "Aston Villa");

  it("shows a goal once the ball is in, never during the build-up the clip starts with", () => {
    expect(broadcastCallAt({ hudl: tags }, 105)?.label).not.toBe("Goal");
    const call = broadcastCallAt({ hudl: tags }, 121);
    expect(call).toMatchObject({ label: "Goal", team: "own" });
  });

  it("names the side of a chance and leaves player codes and plain possession off", () => {
    expect(broadcastCallAt({ hudl: tags }, 305)).toMatchObject({ label: "Chance", team: "own" });
    expect(broadcastCallAt({ hudl: tags }, 605)).toMatchObject({ label: "Chance", team: "opponent" });
    expect(broadcastCallAt({ hudl: tags }, 720)).toBeNull();
    expect(tags.some((t) => t.code === "SAM EXAMPLE")).toBe(false);
  });
});

describe("Veo calls on the strap", () => {
  const veo = veoBroadcastTags({
    team_data: { stats: {}, events: [{ type: "SHOT", side: "opponent", time_s: 200, period: 1 }, { type: "GOAL", side: "own", time_s: 900, period: 1 }] },
    moments: [{ id: "h1", category: "Corner", time_s: 500, duration_s: 10 }],
  });

  it("calls Veo's team events with their side and its highlights by name", () => {
    expect(broadcastCallAt({ veo }, 201)).toMatchObject({ label: "Shot", team: "opponent" });
    expect(broadcastCallAt({ veo }, 902)).toMatchObject({ label: "Goal", team: "own" });
    expect(broadcastCallAt({ veo }, 501)).toMatchObject({ label: "Corner", team: null });
    expect(broadcastCallAt({ veo }, 700)).toBeNull();
  });
});

describe("matchClock", () => {
  const halves = [[60, 1560], [1800, 3300]];

  it("runs from each half's kick-off when Veo gave the halves", () => {
    expect(matchClock(60 + 754, halves)).toBe("1H 12:34");
    expect(matchClock(1830, halves)).toBe("2H 0:30");
  });

  it("says before kick-off, half time and full time", () => {
    expect(matchClock(10, halves)).toBe("Pre-match");
    expect(matchClock(1700, halves)).toBe("HT");
    expect(matchClock(3400, halves)).toBe("FT");
  });

  it("is the video time when the halves are not known", () => {
    expect(matchClock(754)).toBe("12:34");
    expect(matchClock(754, [])).toBe("12:34");
  });
});
