import { describe, expect, it } from "vitest";
import type { AppTag } from "./appMatch";
import { creditPlayers, type Who } from "./playerCredits";
import { leadUps, withLeadUp } from "./leadUp";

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

/* Spec 2430 (owner, 30 December 2026: "if a pass is made to the goal scorer the person who passed the ball made the assist ...
 * for both home and away teams"). The times of a shot and of the pass before it come from two readers and can be a second
 * apart, and one player is often two people on the video. */
describe("the pass to whoever scored (spec 2430)", () => {
  // Tracks 2 and 5 are one player, our 8; 1 is our 4; 3 is our 6.
  const known = (_: AppTag, k: number | null | undefined) => k === 1 ? "4" : k === 2 || k === 5 ? "8" : k === 3 ? "6" : null;
  const who: Who = (_, k) => { const player = known(at("pass", 0), k); return player ? { player, sure: true } : null; };
  const line = (tags: AppTag[], p: string) => creditPlayers(withLeadUp(tags), who).lines.find(l => l.player === p);

  it("takes the pass that reached the scorer although the shot was timed a moment before it, for either team", () => {
    for (const team of ["own", "opponent"] as const)
      expect(made([at("shot", 98, { team, track_id: 2 }), pass(98.4, { team, end_s: 99 }), at("goal", 99.5, { team })])).toMatchObject([{ type: "assist", team, time_s: 98.4, track_id: 1 }, { type: "chance_made" }]);
  });
  it("does not take a pass after the shot that went to somebody else, or one long after it", () => {
    expect(made([at("shot", 98, { track_id: 2 }), pass(98.4, { to_track_id: 9 })])).toEqual([]);
    expect(made([at("shot", 98, { track_id: 2 }), pass(100)])).toEqual([]);
  });
  it("looks past the scorer keeping the ball while the video took him for two people", () => {
    const tags = [pass(94), pass(96, { track_id: 2, to_track_id: 5 }), at("shot", 99, { track_id: 5 }), at("goal", 100)];
    expect(leadUps(tags, known)).toMatchObject([{ pass: { time_s: 94 }, goal: true }]);
    expect(line(tags, "4")).toMatchObject({ assists: [{ id: "pass-94" }], chances: [{ id: "pass-94" }] });
  });
  it("looks past the shot itself when the video took the shooter for somebody else as he struck it", () => {
    const tags = [pass(94), at("shot", 98.5, { track_id: 2 }), pass(98.3, { track_id: 5, to_track_id: 7 }), at("goal", 99.5)];
    expect(leadUps(tags, known)).toMatchObject([{ pass: { time_s: 94 } }]);
    expect(line(tags, "4")).toMatchObject({ assists: [{ id: "pass-94" }] });
  });
  it("gives nothing when the scorer had passed it on and nobody is seen to give it back", () => {
    expect(leadUps([pass(92), pass(94, { track_id: 2, to_track_id: 9 }), at("shot", 99, { track_id: 2 })], known)).toEqual([]);
  });
  it("makes the corner or throw-in the assist when the shot came straight from it", () => {
    expect(made([at("corner", 96), at("shot", 98, { track_id: 2 }), at("goal", 99)])).toMatchObject([{ type: "assist", time_s: 96, track_id: null }, { type: "chance_made", time_s: 96 }]);
    expect(made([at("throw", 95, { team: "opponent" }), at("shot", 98, { team: "opponent" })])).toMatchObject([{ type: "chance_made", team: "opponent", time_s: 95 }]);
  });
  it("but not a free kick or penalty, which may be the shot, nor the other side's restart, nor one long before", () => {
    expect(made([at("free_kick", 97), at("shot", 98)])).toEqual([]);
    expect(made([at("penalty", 97), at("shot", 98)])).toEqual([]);
    expect(made([pass(95), at("shot", 98), at("free_kick", 98)])).toEqual([]);
    expect(made([at("corner", 96, { team: "opponent" }), at("shot", 98)])).toEqual([]);
    expect(made([at("corner", 90), at("shot", 98)])).toEqual([]);
  });
  it("takes a corner or throw-in only after the ball was seen to go out, where the part reads the ball going out (spec 2590)", () => {
    const out = (t: number, over: Partial<AppTag> = {}) => at("ball_out_of_play", t, { team: "opponent", ...over });
    // Out 20 s before: a real corner, and the goal's assist.
    expect(made([out(76), at("corner", 96), at("shot", 98, { track_id: 2 }), at("goal", 99)])).toMatchObject([{ type: "assist", time_s: 96 }, { type: "chance_made", time_s: 96 }]);
    // The part reads the ball going out, but not before this one: open play taken for a restart.
    expect(made([out(40), at("corner", 96), at("shot", 98, { track_id: 2 }), at("goal", 99)])).toEqual([]);
    expect(made([at("corner", 96), at("shot", 98), out(120)])).toEqual([]);
    // That time out was the first corner's; the second has none of its own.
    expect(made([out(80), at("corner", 88), at("corner", 96), at("shot", 98)])).toEqual([]);
    // The ball going out in another part of the match says nothing about this one.
    expect(made([out(90, { job_id: "b" }), at("corner", 96), at("shot", 98), out(300)])).toEqual([]);
    // A throw-in the same.
    expect(made([out(93), at("throw", 95), at("shot", 98)])).toMatchObject([{ type: "chance_made", time_s: 95 }]);
  });
  it("takes no corner or throw-in whose ball never stopped for a second before it, where the part timed the ball (spec 2590)", () => {
    const out = at("ball_out_of_play", 76, { team: "opponent" });
    // Placed for 1.9 s: a real corner and the goal's assist.
    expect(made([out, at("corner", 96, { ball_still_s: 1.9 }), at("shot", 98, { track_id: 2 }), at("goal", 99)])).toMatchObject([{ type: "assist", time_s: 96 }, { type: "chance_made", time_s: 96 }]);
    // Never still: open play the model named a corner, whatever went out before it.
    expect(made([out, at("corner", 96, { ball_still_s: 0.4 }), at("shot", 98, { track_id: 2 }), at("goal", 99)])).toEqual([]);
    expect(made([at("ball_out_of_play", 90), at("throw", 95, { ball_still_s: 0 }), at("shot", 98)])).toEqual([]);
    // A part whose ball was not timed keeps its restarts as before.
    expect(made([out, at("corner", 96), at("shot", 98)])).toMatchObject([{ type: "chance_made", time_s: 96 }]);
  });
  it("credits the one who took the pass and played it on, where the picture saw him with the ball and then whoever shot (spec 2640)", () => {
    // Our 4 (track 1) to our 6 (track 3); our 8 (track 2) shoots. The picture: 6 with the ball, then 8 for two sightings.
    const holders: [number, number, number, number][] = [[1, 94.5, 95.0, 3], [3, 96.2, 97.0, 5], [2, 97.6, 97.9, 2]];
    const goal = (h: [number, number, number, number][]) => [pass(95, { to_track_id: 3 }), at("shot", 98, { track_id: 2, holders: h }), at("goal", 99)];
    expect(line(goal(holders), "6")).toMatchObject({ assists: [{ track_id: 3, to_track_id: 2, run_time_s: 97.0 }], chances: [{ track_id: 3 }] });
    expect(line(goal(holders), "4")?.assists ?? []).toEqual([]);
    expect(made(goal(holders))).toMatchObject([{ type: "assist", track_id: 3, to_track_id: 2, time_s: 97, end_s: 97.6 }, { type: "chance_made", track_id: 3 }]);
    // Whoever shot seen with it only once: on film that was as often him missing it as a pass.
    expect(creditPlayers(withLeadUp(goal([[3, 96.2, 97.0, 5], [2, 97.6, 97.6, 1]])), who).assists).toEqual({ credited: 0, all: 1 });
    // Somebody else had it for a while between.
    expect(creditPlayers(withLeadUp(goal([[3, 96.2, 96.8, 5], [7, 97.0, 97.4, 3], [2, 97.6, 97.9, 2]])), who).assists).toEqual({ credited: 0, all: 1 });
    // He had it before the pass only, or the picture never saw him with it.
    expect(creditPlayers(withLeadUp(goal([[3, 90.0, 93.0, 9], [2, 97.6, 97.9, 2]])), who).assists).toEqual({ credited: 0, all: 1 });
    expect(creditPlayers(withLeadUp(goal([])), who).assists).toEqual({ credited: 0, all: 1 });
    // A part whose shots carry no holders is as before.
    expect(creditPlayers(withLeadUp([pass(95, { to_track_id: 3 }), at("shot", 98, { track_id: 2 }), at("goal", 99)]), who).assists).toEqual({ credited: 0, all: 1 });
  });
  it("credits the passer when the players run says whoever took the pass and whoever shot are one person, shirt read or not", () => {
    // Tracks 9 and 12 are nobody the app can name, and the run's person 40 both times; track 13 is its person 41.
    const person = (_: string, k: number) => k === 9 || k === 12 ? "40" : k === 13 ? "41" : null;
    const credited = (tags: AppTag[]) => creditPlayers(withLeadUp(tags), who, person);
    expect(credited([pass(95, { to_track_id: 9 }), at("shot", 98, { track_id: 12 }), at("goal", 99)]).lines.find(l => l.player === "4")).toMatchObject({ assists: [{ id: "pass-95" }], chances: [{ id: "pass-95" }] });
    expect(credited([pass(95, { to_track_id: 9 }), at("shot", 98, { track_id: 13 }), at("goal", 99)]).assists).toEqual({ credited: 0, all: 1 });
    // Another part of the match numbers its people again.
    expect(credited([pass(95, { to_track_id: 9 }), at("shot", 98, { track_id: 12, job_id: "b" }), at("goal", 99)]).assists).toEqual({ credited: 0, all: 1 });
  });
  it("credits nobody when it cannot tell that the pass reached whoever shot", () => {
    for (const tags of [[pass(95, { to_track_id: 9 }), at("shot", 98, { track_id: 2 }), at("goal", 99)], [pass(95, { to_track_id: 3 }), at("shot", 98, { track_id: 2 }), at("goal", 99)], [pass(95), at("goal", 98)]])
      expect(creditPlayers(withLeadUp(tags), who).assists).toEqual({ credited: 0, all: 1 });
  });
});
