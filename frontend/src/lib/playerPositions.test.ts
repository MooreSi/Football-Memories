import { describe, expect, it } from "vitest";
import type { Movement } from "./playerMovement";
import { guessFormat, teamPositions, kickOffPositions, positionAt, positionQuestions, stretchesOf, type Seen } from "./playerPositions";

/* Spec 2550 (owner, 31 December 2026): a player's position starts as the one he took at the first kick-off, which
 * somebody can correct; when the coach seems to have moved him, the app asks rather than deciding. */

const spot = (x: number, y: number, seconds = 240): Movement => ({ seconds, distance_m: 0, at: [x, y], heat: null });
// Number 9 up front for the first 20 minutes, then at the back; 4 at the back all game; 7 seen too little at the start.
function seen(): Seen {
  const where = (from: number, to: number) => {
    const out = new Map<string, Movement>(), mid = (from + to) / 2;
    out.set("9", mid < 1200 ? spot(0.75, 0.5) : spot(0.15, 0.5));
    out.set("4", spot(0.2, 0.85));
    out.set("gk", spot(0.05, 0.5));
    if (from >= 600) out.set("7", spot(0.7, 0.1));
    else out.set("7", spot(0.7, 0.1, 20));
    return out;
  };
  return { kickOff: 0, end: 3000, where, whole: where(0, 3000) };
}

describe("positions from the first kick-off", () => {
  it("are read from the first minutes of play, and from the whole match for somebody hardly seen then", () => {
    const start = kickOffPositions(seen());
    expect(start.get("9")).toBe("striker");
    expect(start.get("4")).toBe("full_back");
    expect(start.get("gk")).toBe("goalkeeper");
    expect(start.get("7")).toBe("winger");
  });

  it("a saved choice wins over the app's guess; without one the guess starts the match", () => {
    const start = kickOffPositions(seen());
    expect(stretchesOf("9", {}, start)).toEqual({ stretches: [{ from_s: 0, position: "striker" }], chosen: false });
    const saved = { "9": [{ from_s: 0, position: "midfielder" as const }] };
    expect(stretchesOf("9", saved, start)).toEqual({ stretches: saved["9"], chosen: true });
    expect(positionAt([{ from_s: 0, position: "striker" }, { from_s: 1200, position: "midfielder" }], 1500)).toBe("midfielder");
  });
});

describe("a question when the coach seems to have moved somebody", () => {
  it("asks once about a move that lasts, with where he seems to have gone", () => {
    const qs = positionQuestions(seen(), {}, {});
    expect(qs).toEqual([{ player: "9", at_s: expect.any(Number), from: "striker", to: "centre_back" }]);
    expect(qs[0].at_s).toBeGreaterThan(600);
    expect(qs[0].at_s).toBeLessThanOrEqual(1200);
  });

  it("does not ask again once answered, either way", () => {
    const [q] = positionQuestions(seen(), {}, {});
    expect(positionQuestions(seen(), {}, { "9": [q.at_s] })).toEqual([]);
    const moved = { "9": [{ from_s: 0, position: "striker" as const }, { from_s: q.at_s, position: "centre_back" as const }] };
    expect(positionQuestions(seen(), moved, {})).toEqual([]);
  });

  it("never asks about the goalkeeper or somebody who stayed put", () => {
    expect(positionQuestions(seen(), {}, {}).map(q => q.player)).not.toContain("4");
    expect(positionQuestions(seen(), {}, {}).map(q => q.player)).not.toContain("gk");
  });
});

describe("positions against the rest of the team", () => {
  it("a side camped in the other half still has a back line and a striker", () => {
    // Winning 5-0: every outfield player's average spot is past halfway.
    const camped = new Map([["2", spot(0.52, 0.5)], ["3", spot(0.55, 0.85)], ["8", spot(0.62, 0.5)], ["10", spot(0.66, 0.45)], ["11", spot(0.7, 0.1)], ["9", spot(0.8, 0.5)], ["gk", spot(0.3, 0.5)]]);
    const got = teamPositions(camped, 60);
    expect(got.get("2")).toBe("centre_back");
    expect(got.get("3")).toBe("full_back");
    expect(got.get("9")).toBe("striker");
    expect(got.get("11")).toBe("winger");
    expect(got.get("gk")).toBe("goalkeeper");
  });
});

it("a swap between midfield and attack is youth football, not a question", () => {
  const where = (from: number, to: number) => new Map<string, Movement>([["4", spot(0.2, 0.5)], ["5", spot(0.25, 0.85)], ["9", spot((from + to) / 2 < 1200 ? 0.8 : 0.5, 0.5)], ["8", spot((from + to) / 2 < 1200 ? 0.5 : 0.8, 0.5)]]);
  expect(positionQuestions({ kickOff: 0, end: 3000, where, whole: where(0, 3000) }, {}, {})).toEqual([]);
});

describe("how many a side (owner: 5v5, 7v7, 9v9, 11v11)", () => {
  // `counts` is how many of ours the app saw in each stretch of play, the goalkeeper included.
  const side = (counts: (n: number) => number): Seen => {
    const where = (from: number) => new Map<string, Movement>(Array.from({ length: counts(from) }, (_, i) => [i ? String(i + 1) : "gk", spot(0.1 + i * 0.1, 0.5)]));
    return { kickOff: 0, end: 3000, where, whole: where(0) };
  };
  it("is the number of ours on the pitch together most of the match", () => {
    expect(guessFormat(side(() => 7))).toEqual({ players: 7, sure: true, seen: 7 });
    // A substitute coming on makes a stretch look one bigger.
    expect(guessFormat(side(t => t > 1500 && t < 2000 ? 10 : 9))).toEqual({ players: 9, sure: true, seen: 9 });
  });
  it("asks when the count fits no format, guessing the next one up", () => {
    // One of ours out of the picture most of the match.
    expect(guessFormat(side(t => t < 900 ? 7 : 6))).toEqual({ players: 7, sure: false, seen: 6 });
    // Seven most often, but in under half the match: too unsteady to be sure.
    expect(guessFormat(side(t => t < 1200 ? 7 : t < 2100 ? 9 : 5))).toEqual({ players: 7, sure: false, seen: 7 });
  });
  it("says nothing without players", () => {
    expect(guessFormat(side(() => 1))).toEqual({ players: null, sure: false, seen: 0 });
  });
});

it("never asks about a move to the same part of the team", () => {
  // Three stretches in a row put 9 at the back, but over the whole of them he was up front: no question.
  const deep = (from: number, to: number) => to - from === 480 && [1200, 1440, 1680].includes(from);
  const where = (from: number, to: number) => new Map<string, Movement>([["gk", spot(0.05, 0.5)], ["4", spot(0.2, 0.5)], ["5", spot(0.25, 0.85)], ["8", spot(0.5, 0.5)], ["9", spot(deep(from, to) ? 0.1 : 0.8, 0.5)]]);
  expect(positionQuestions({ kickOff: 0, end: 3000, where, whole: where(0, 3000) }, {}, {})).toEqual([]);
});
