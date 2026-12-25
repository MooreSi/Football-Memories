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
