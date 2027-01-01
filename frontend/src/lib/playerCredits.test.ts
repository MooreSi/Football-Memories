import { describe, expect, it } from "vitest";
import type { AppTag } from "./appMatch";
import { creditPlayers, type Who } from "./playerCredits";

/* Spec 1540: who did what. Synthetic tags; track 1 is shirt 4, 2 is shirt 8, 3 is one the app is not sure of. */
const tag = (type: AppTag["type"], over: Partial<AppTag> = {}): AppTag => ({ id: `${type}-${over.time_s ?? 0}`, type, team: "own", time_s: 100, end_s: 101, job_id: "a", run_time_s: 40, evidence: "", track_id: 1, ...over });
const asked: [string, number, number][] = [];
const who: Who = (job, follow, t) => { asked.push([job, follow, t]); return follow === 1 ? { player: "4", sure: true } : follow === 2 ? { player: "8", sure: true } : follow === 3 ? { player: "6", sure: false } : null; };
const line = (tags: AppTag[], player: string) => creditPlayers(tags, who).lines.find(l => l.player === player);

describe("creditPlayers", () => {
  it("gives a pass to the passer when it left and to the receiver when it arrived, in the run's own time", () => {
    asked.length = 0;
    const pass = tag("pass", { to_track_id: 2 });
    expect(line([pass], "4")).toMatchObject({ passes: [pass], received: [] });
    expect(line([pass], "8")).toMatchObject({ passes: [], received: [pass] });
    expect(asked).toContainEqual(["a", 1, 40]);
    expect(asked).toContainEqual(["a", 2, 41]);
  });
  it("counts crosses and balls into the final third", () => {
    expect(line([tag("cross"), tag("attacking_third_entry"), tag("midfield_third_entry")], "4")).toMatchObject({ crosses: [{ type: "cross" }], finalThird: [{ type: "attacking_third_entry" }] });
  });
  it("credits nobody it is not sure of, nobody unseen and nobody of the other side, and says how many it left out", () => {
    const got = creditPlayers([tag("pass", { track_id: 3, to_track_id: 2 }), tag("pass", { track_id: null }), tag("pass", { team: "opponent" }), tag("pass", { to_track_id: 2 })], who);
    expect(got.lines.map(l => l.player)).toEqual(["4", "8"]);
    expect(got.passes).toEqual({ credited: 1, all: 3 });
    expect(got.received).toEqual({ credited: 2, all: 3 });
  });
  it("does not count a pass from a player to himself: his track broke", () => {
    const got = creditPlayers([tag("pass", { to_track_id: 1 })], who);
    expect(got.lines).toEqual([]);
    expect(got.passes).toEqual({ credited: 0, all: 0 });
  });
  it("spec 2610: splits our balls won into tackles and interceptions, and gives the other team's none", () => {
    const tackle = tag("ball_won", { how: "tackle", from_track_id: 9 }), cut = tag("ball_won", { time_s: 200, how: "interception", from_track_id: 9 });
    const theirs = tag("ball_won", { time_s: 300, team: "opponent", track_id: 9, how: "interception", from_track_id: 2 });
    const got = creditPlayers([tackle, cut, theirs], who);
    expect(got.lines.find(l => l.player === "4")).toMatchObject({ won: [tackle, cut], tackles: [tackle], interceptions: [cut] });
    expect(got.lines.find(l => l.player === "8")).toBeUndefined();
    expect(got.interceptions).toEqual({ credited: 1, all: 1 });
  });
  it("lists the players by shirt, the goalkeeper first and those with no number last", () => {
    const names: Record<number, string> = { 1: "x1", 2: "11", 3: "4", 4: "gk" };
    const got = creditPlayers([1, 2, 3, 4].map(n => tag("cross", { track_id: n, time_s: n })), (_, n) => ({ player: names[n], sure: true }));
    expect(got.lines.map(l => l.player)).toEqual(["gk", "4", "11", "x1"]);
  });
});

/* Spec 1630: shots, goals and what led to them. */
describe("creditPlayers, in front of goal", () => {
  const at = (type: AppTag["type"], t: number, over: Partial<AppTag> = {}) => tag(type, { time_s: t, end_s: t, run_time_s: t, ...over });
  it("gives a goal to whoever took our last shot before it, and counts it as his shot and on target", () => {
    const early = at("shot", 80, { track_id: 1, saved: 0 }), shot = at("shot", 99, { track_id: 2 }), goal = at("goal", 100, { track_id: null });
    expect(line([early, shot, goal], "8")).toMatchObject({ shots: [shot], onTarget: [shot], goals: [goal] });
    expect(line([early, shot, goal], "4")).toMatchObject({ shots: [early], onTarget: [], goals: [] });
  });
  it("counts a shot the film read as saved as on target", () => {
    const shot = at("shot", 50, { saved: 1 });
    expect(line([shot], "4")).toMatchObject({ shots: [shot], onTarget: [shot], goals: [] });
  });
  it("counts a goal with no shot before it as a goal and a shot by nobody it knows", () => {
    const got = creditPlayers([at("goal", 100, { track_id: null })], who);
    expect([got.goals, got.shots, got.onTarget]).toEqual([{ credited: 0, all: 1 }, { credited: 0, all: 1 }, { credited: 0, all: 1 }]);
  });
  it("makes the pass to the shooter a chance made, and an assist when it was a goal", () => {
    const pass = at("pass", 95, { end_s: 96, to_track_id: 2 }), shot = at("shot", 99, { track_id: 2 }), goal = at("goal", 100, { track_id: null });
    expect(line([pass, shot], "4")).toMatchObject({ chances: [pass], assists: [] });
    expect(line([pass, shot, goal], "4")).toMatchObject({ chances: [pass], assists: [pass] });
  });
  it("makes no chance of a pass to somebody else, one long before, or one the other side came between", () => {
    const shot = at("shot", 99, { track_id: 2 }), to = (t: number, id: number) => at("pass", t, { end_s: t + 1, to_track_id: id });
    for (const tags of [[to(95, 3), shot], [to(80, 2), shot], [to(95, 2), at("pass", 97, { team: "opponent" }), shot]]) expect(line(tags, "4")?.chances ?? []).toEqual([]);
  });
  it("says who won the ball: our first pass after one of theirs in open play", () => {
    const theirs = at("pass", 90, { team: "opponent" }), won = at("pass", 94, { to_track_id: 2 });
    expect(line([theirs, won], "4")).toMatchObject({ won: [won] });
    expect(line([theirs, at("throw", 92), won], "4")).toMatchObject({ won: [] });
    expect(line([theirs, at("pass", 91, { track_id: 2, to_track_id: 1 }), won], "4")).toMatchObject({ won: [] });
  });
  it("gives our saves to the goalkeeper", () => {
    const save = at("save", 60, { track_id: null });
    expect(line([save, at("save", 70, { team: "opponent", track_id: null })], "gk")).toMatchObject({ saves: [save] });
  });
});

/* Spec 2050: whoever takes a pass and plays the next one is one boy, so knowing him at one end names him at the other. */
describe("creditPlayers, one boy from taking a pass to playing the next", () => {
  // Track 9 is known only from 45 seconds on, track 8 only before; 1 and 2 as above.
  const late: Who = (job, follow, t) => follow === 9 ? (t >= 45 ? { player: "9", sure: true } : null) : follow === 8 ? (t < 45 ? { player: "11", sure: true } : { player: "11", sure: false }) : who(job, follow, t);
  const pass = (t: number, from: number, to: number, over: Partial<AppTag> = {}) => tag("pass", { time_s: t, end_s: t + 1, run_time_s: t, track_id: from, to_track_id: to, ...over });
  const lines = (tags: AppTag[]) => Object.fromEntries(creditPlayers(tags, late).lines.map(l => [l.player, [l.passes.length, l.received.length]]));
  it("names who took the pass from who played the next one", () => {
    expect(lines([pass(42, 1, 9), pass(46, 9, 2)])).toEqual({ "4": [1, 0], "8": [0, 1], "9": [1, 1] });
  });
  it("names who played the pass from who took the one before", () => {
    expect(lines([pass(42, 1, 8), pass(46, 8, 2)])).toEqual({ "4": [1, 0], "8": [0, 1], "11": [1, 1] });
  });
  it.each<[string, AppTag[]]>([
    ["another person played the next one", [pass(42, 1, 9), pass(46, 2, 1)]],
    ["the next one came too long after", [pass(36, 1, 9), pass(46, 9, 2)]],
    ["the ball went dead between", [pass(42, 1, 9), tag("ball_out_of_play", { team: null, track_id: null, time_s: 44, end_s: 44, run_time_s: 44 }), pass(46, 9, 2)]],
    ["the other side played it between", [pass(42, 1, 9), pass(44, 7, 7, { team: "opponent" }), pass(46, 9, 2)]],
    ["it is another part of the match", [pass(42, 1, 9), pass(46, 9, 2, { job_id: "b" })]],
  ])("names nobody when %s", (_, tags) => {
    expect(creditPlayers(tags, late).lines.find(l => l.player === "9")?.received ?? []).toEqual([]);
  });
});
