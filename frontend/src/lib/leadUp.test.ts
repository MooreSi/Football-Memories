import { describe, expect, it } from "vitest";
import type { AppTag } from "./appMatch";
import { creditPlayers, type Who } from "./playerCredits";
import { withLeadUp } from "./leadUp";

/* Spec 1870: the pass before a shot is a chance made, and before a goal an assist, for both teams, whether or
 * not the app knows who anybody is. Synthetic tags. */
const at = (type: AppTag["type"], t: number, over: Partial<AppTag> = {}): AppTag => ({ id: `${type}-${t}`, type, team: "own", time_s: t, end_s: t, run_time_s: t, job_id: "a", evidence: "", track_id: null, ...over });
const pass = (t: number, over: Partial<AppTag> = {}) => at("pass", t, { end_s: t + 1, track_id: 1, to_track_id: 2, metres: 12, ...over });
const made = (tags: AppTag[]) => withLeadUp(tags).filter(t => t.type === "chance_made" || t.type === "assist");

describe("withLeadUp", () => {
  it("adds a chance made at the pass that led to a shot, from its passer to its receiver", () => {
    expect(made([pass(95), at("shot", 99)])).toMatchObject([{ type: "chance_made", team: "own", time_s: 95, end_s: 96, track_id: 1, to_track_id: 2 }]);
  });
  it("adds an assist as well when that shot was a goal", () => {
    expect(made([pass(95), at("shot", 99), at("goal", 100)]).map(t => t.type)).toEqual(["assist", "chance_made"]);
  });
  it("adds an assist for a goal with no shot of its own listed", () => {
    expect(made([pass(95), at("goal", 100)]).map(t => t.type)).toEqual(["assist", "chance_made"]);
  });
  it("does it for the other team too", () => {
    expect(made([pass(95, { team: "opponent" }), at("shot", 99, { team: "opponent" })])).toMatchObject([{ type: "chance_made", team: "opponent" }]);
  });
  it("adds nothing when the pass was long before, the other side had it between, or play stopped between", () => {
    expect(made([pass(80), at("shot", 99)])).toEqual([]);
    expect(made([pass(94), pass(96, { team: "opponent" }), at("shot", 99)])).toEqual([]);
    expect(made([pass(94), at("ball_won", 96, { team: "opponent" }), at("shot", 99)])).toEqual([]);
    expect(made([pass(94), at("free_kick", 97), at("shot", 99)])).toEqual([]);
  });
  it("gives one pass one chance, however many shots follow it", () => {
    expect(made([pass(94), at("shot", 96), at("shot", 98)])).toHaveLength(1);
  });
  it("counts a cross as the pass, and one listed as both once", () => {
    expect(made([at("cross", 95, { end_s: 96, track_id: 1 }), pass(95), at("shot", 98)])).toHaveLength(1);
    expect(made([at("cross", 95, { end_s: 96, track_id: 1 }), at("shot", 98)])).toMatchObject([{ track_id: 1 }]);
  });
  it("looks past the shot itself, listed as a pass from whoever shot to somebody it ran on to", () => {
    const shot = at("shot", 98.5, { track_id: 2 }), itself = pass(98, { track_id: 2, to_track_id: 7 });
    expect(made([pass(95), itself, shot])).toMatchObject([{ time_s: 95, track_id: 1 }]);
    expect(made([itself, shot])).toEqual([]);
  });
  it("leaves a match with no shot or goal as it was", () => {
    const tags = [pass(95)];
    expect(withLeadUp(tags)).toBe(tags);
  });
});

describe("crediting them", () => {
  const who: Who = (_, k) => k === 1 ? { player: "4", sure: true } : k === 2 ? { player: "8", sure: true } : k === 5 ? { player: "4", sure: true } : null;
  const line = (tags: AppTag[], p: string) => creditPlayers(withLeadUp(tags), who).lines.find(l => l.player === p);
  it("gives the passer his assist when the receiver is the person who shot, known by name or not", () => {
    expect(line([pass(95, { to_track_id: 9 }), at("shot", 99, { track_id: 9 }), at("goal", 100)], "4")).toMatchObject({ assists: [{ id: "pass-95" }], chances: [{ id: "pass-95" }] });
  });
  it("counts those it cannot give to anybody", () => {
    const got = creditPlayers(withLeadUp([pass(95, { track_id: 7 }), at("shot", 99, { track_id: 2 }), at("goal", 100)]), who);
    expect([got.assists, got.chances]).toEqual([{ credited: 0, all: 1 }, { credited: 0, all: 1 }]);
  });
  it("makes no chance of a player's pass to himself: his track broke", () => {
    const got = creditPlayers(withLeadUp([pass(95, { to_track_id: 5 }), at("shot", 99, { track_id: 5 })]), who);
    expect(got.chances).toEqual({ credited: 0, all: 0 });
  });
  it("gives a ball won to whoever won it, and then no longer guesses from passes", () => {
    const theirs = pass(90, { team: "opponent", track_id: 11, to_track_id: 12 }), won = at("ball_won", 92, { track_id: 2 });
    const got = creditPlayers([theirs, won, pass(93)], who);
    expect(got.won).toEqual({ credited: 1, all: 1 });
    expect(got.lines.find(l => l.player === "8")).toMatchObject({ won: [won] });
  });
});
