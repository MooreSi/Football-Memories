import { describe, expect, it } from "vitest";
import type { HudlMoment } from "../api/hudl";
import { matchGoals } from "./goals";
import { broadcastCallAt, broadcastSvg, fromKickOff, hudlBroadcastTags, hudlPeriods, kickOffOf, matchClock, preMatch, scoreAt, veoBroadcastTags, veoPeriods } from "./broadcast";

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

describe("no analytics before kick-off (owner rule, 13 December 2026)", () => {
  const veo = veoBroadcastTags({
    team_data: { stats: {}, events: [{ type: "SHOT", side: "opponent", time_s: 30, period: 1 }, { type: "SHOT", side: "own", time_s: 200, period: 1 }] },
    moments: [{ id: "h1", category: "Corner", time_s: 40, duration_s: 10 }],
  });

  it("takes kick-off from the first period, and knows none without periods", () => {
    expect(kickOffOf([[60, 1500], [1800, 3300]])).toBe(60);
    expect(kickOffOf([])).toBeNull();
    expect(kickOffOf(undefined)).toBeNull();
  });

  it("is pre-match only before a known kick-off", () => {
    expect(preMatch(59.9, 60)).toBe(true);
    expect(preMatch(60, 60)).toBe(false);
    expect(preMatch(10, null)).toBe(false);
  });

  it("puts nothing on the strap before kick-off, the same call after it", () => {
    expect(broadcastCallAt({ veo }, 31, 60)).toBeNull();
    expect(broadcastCallAt({ veo }, 41, 60)).toBeNull();
    expect(broadcastCallAt({ veo }, 201, 60)).toMatchObject({ label: "Shot", team: "own" });
    // Kick-off unknown: nothing to hold back on.
    expect(broadcastCallAt({ veo }, 31, null)).toMatchObject({ label: "Shot", team: "opponent" });
  });

  it("drops tags that start before kick-off, keeps them all when kick-off is unknown", () => {
    const tags = [{ time_s: 5 }, { time_s: 60 }, { time_s: 90 }];
    expect(fromKickOff(tags, 60)).toEqual([{ time_s: 60 }, { time_s: 90 }]);
    expect(fromKickOff(tags, null)).toBe(tags);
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

// Owner request 3 December 2026 (second round): a Hudl moment shows from when it happens, not
// through the lead-in its clip starts with. Where the moment sits in each clip was measured on
// the owner's cached tags (296 matches): restarts when the ball comes back in (the end of the
// out-of-play span), chances and shots when the ball goes out after them.
describe("Hudl moments start when they happen", () => {
  const clip = (id: string, category: string, time_s: number, duration_s: number): HudlMoment => ({ id, category, time_s, duration_s });
  const tags = hudlBroadcastTags([
    clip("t", "ASTON VILLA THROW", 100, 15),
    clip("c", "OPPOSITION CHANCE", 300, 25),
    clip("k", "ASTON VILLA CORNER", 500, 15),
    clip("x", "ASTON VILLA CROSS", 700, 15),
    clip("o", "OPPOSITION THROW", 900, 15),
  ], "Aston Villa");
  const at = (t: number) => broadcastCallAt({ hudl: tags }, t);

  it("shows a throw-in from the throw, 5 s into its clip", () => {
    expect(at(103)).toBeNull();
    expect(at(105.5)).toMatchObject({ label: "Throw", team: "own" });
  });

  it("shows a chance from the shot, 20 s into its clip, not during the build-up", () => {
    expect(at(301)).toBeNull();
    expect(at(318)).toBeNull();
    expect(at(320.5)).toMatchObject({ label: "Chance", team: "opponent" });
  });

  it("shows a corner from the kick, 7 s in, and a cross from the ball in, 10 s in", () => {
    expect(at(505)).toBeNull();
    expect(at(507.5)).toMatchObject({ label: "Corner" });
    expect(at(708)).toBeNull();
    expect(at(710.5)).toMatchObject({ label: "Cross" });
  });

  it("takes a moment off a few seconds after it happens, not at the end of a long clip", () => {
    expect(at(905.5)).toMatchObject({ label: "Throw", team: "opponent" });
    expect(at(913)).toBeNull();
  });
});

describe("broadcastSvg (the graphics in a screenshot)", () => {
  const graphic = { ours: "Aston Villa", theirs: "Derby & District", score: { ours: 2, theirs: 1, untimed: 0 }, clock: "1H 23:41",
    call: { label: "Chance", team: "opponent" as const, name: "Derby & District" } };

  // Owner change 3 December 2026: the score bug shows the two crests, not the names, to take less room.
  it("draws the score bug with the two crests, the score and the clock, not the names", () => {
    const crest = "data:image/png;base64,AAAA";
    const svg = broadcastSvg({ ...graphic, call: null, crests: { ours: crest, theirs: null } });
    expect(svg).toMatch(/^<svg /);
    expect(svg).toContain(`href="${crest}"`);
    expect(svg).toContain(">DD<"); // no crest to hand: initials, as the app shows them
    expect(svg).not.toContain("ASTON VILLA");
    expect(svg).not.toContain("DERBY");
    expect(svg).toContain(">2<");
    expect(svg).toContain(">1<");
    expect(svg).toContain(">1H 23:41<");
    expect(svg).not.toContain("CHANCE");
  });

  it("draws the strap with the team and the moment when there is one", () => {
    const svg = broadcastSvg(graphic);
    expect(svg).toContain(">CHANCE<");
    expect(svg.match(/DERBY &amp; DISTRICT/g)).toHaveLength(1);
  });
});

// Owner request 4 December 2026: the graphics' clock runs with the clock burned into the video,
// from each period's kick-off. Times from the owner's 261129 U11 v Sheffield Wednesday tags
// (Hudl showed "1ST QUARTER 00:33" at video 1:05; its first kick-off tag is at 31.2 s).
describe("hudlPeriods", () => {
  const tag = (category: string, time_s: number, duration_s: number) => ({ id: `${category}-${time_s}`, category, time_s, duration_s });
  const quarters = [
    tag("PERIOD START", 1.8, 4), tag("ASTON VILLA KICK OFF", 31.2, 16), tag("ASTON VILLA GOAL", 400, 20),
    tag("OPPOSITION KICK OFF", 425, 16), tag("END HALF", 1247.5, 10),
    tag("PERIOD START", 1257.3, 4), tag("OPPOSITION KICK OFF", 1263.2, 16), tag("END HALF", 2464.3, 10),
    tag("PERIOD START", 2479.9, 4), tag("ASTON VILLA KICK OFF", 2509.5, 16), tag("END HALF", 3715.1, 10),
    tag("PERIOD START", 3723.2, 4), tag("OPPOSITION KICK OFF", 3726.3, 16), tag("END HALF", 4959.2, 9.5),
  ];

  it("starts each period at its first kick-off and ends it at the whistle in END HALF", () => {
    expect(hudlPeriods(quarters)).toEqual([[31.2, 1252.5], [1263.2, 2469.3], [2509.5, 3720.1], [3726.3, 4964.2]]);
  });

  it("does not take a kick-off after a goal for a new period", () => {
    expect(hudlPeriods(quarters).map(p => p[0])).not.toContain(425);
  });

  it("runs one period from the first kick-off when no END HALF is tagged", () => {
    expect(hudlPeriods([tag("KICK OFF", 12, 16), tag("RED KICK OFF", 300, 16)])).toEqual([[12, Number.POSITIVE_INFINITY]]);
  });

  it("has no periods without a kick-off tag", () => {
    expect(hudlPeriods([tag("END HALF", 1200, 10), tag("SAM EXAMPLE", 30, 5)])).toEqual([]);
  });

  it("reads like the clock in the video", () => {
    const p = hudlPeriods(quarters);
    expect(matchClock(65.5, p)).toBe("Q1 0:34");
    expect(matchClock(10, p)).toBe("Pre-match");
    expect(matchClock(1255, p)).toBe("Break");
    expect(matchClock(2490, p)).toBe("HT");
    expect(matchClock(2509.5 + 61, p)).toBe("Q3 1:01");
    expect(matchClock(4966, p)).toBe("FT");
  });

  it("shows only the clock for a single period", () => {
    expect(matchClock(72, [[12, Number.POSITIVE_INFINITY]])).toBe("1:00");
  });
});

describe("veoPeriods", () => {
  const ko = (time_s: number, period: number) => ({ type: "KICK OFF", time_s, period });

  it("starts each half at Veo's kick-off event beside it", () => {
    expect(veoPeriods([[600, 2156], [2314, 3831]], [ko(600.6, 1), ko(713.9, 1), ko(2314.8, 2)])).toEqual([[600.6, 2156], [2314.8, 3831]]);
  });

  it("keeps Veo's half start when no kick-off is beside it", () => {
    expect(veoPeriods([[51, 1476]], [ko(566.4, 1)])).toEqual([[51, 1476]]);
    expect(veoPeriods([[51, 1476]], [])).toEqual([[51, 1476]]);
  });
});
