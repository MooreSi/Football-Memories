import { describe, expect, it } from "vitest";
import type { AnalyticsTag } from "./analyticsTags";
import type { Team } from "./labTypes";
import { doubledGoals, oneGoalEach, type JoinedGoal } from "./oneGoal";

// Spec 2280: a goal is counted once, whichever parts or readers saw it and whichever team each gave it to.
const goal = (id: string, team: Team | null, time_s: number): AnalyticsTag => ({ id, type: "goal", team, time_s, end_s: time_s, track_id: null, evidence: "test" });
const club = (...goals: [number, Team][]) => ({ goals: goals.map(([time_s, team]) => ({ time_s, team })), kickOffs: [] });
const ids = (tags: AnalyticsTag[]) => tags.map(t => t.id);

describe("oneGoalEach", () => {
  it("makes one of a goal two parts saw, though they do not agree whose it was", () => {
    expect(ids(oneGoalEach([goal("a", "own", 100), goal("b", "opponent", 100.7)], null))).toEqual(["a"]);
    expect(ids(oneGoalEach([goal("a", "own", 100), goal("b", "own", 104.4)], null))).toEqual(["a"]);
  });
  it("takes the club's word for whose it was", () => {
    expect(ids(oneGoalEach([goal("a", "own", 100), goal("b", "opponent", 100.7)], club([99, "opponent"])))).toEqual(["b"]);
    expect(ids(oneGoalEach([goal("a", "own", 100), goal("b", "opponent", 100.7)], club([99, "own"])))).toEqual(["a"]);
  });
  it("keeps two goals as close together as real ones have been (16.7 s as read, 20 s in Veo's)", () => {
    expect(ids(oneGoalEach([goal("a", "own", 100), goal("b", "own", 116.7)], null))).toEqual(["a", "b"]);
  });
  it("does not chain one goal into the next", () => {
    expect(ids(oneGoalEach([goal("a", "own", 100), goal("b", "own", 108), goal("c", "own", 117)], null))).toEqual(["a", "c"]);
  });
  it("leaves everything else, and a match with nothing doubled, as it was", () => {
    const tags = [goal("a", "own", 100), { ...goal("s", "own", 100.5), type: "shot" as const }, goal("b", "own", 200)];
    expect(oneGoalEach(tags, null)).toBe(tags);
    expect(ids(oneGoalEach([...tags.slice(0, 2), goal("d", "own", 101)], null))).toEqual(["a", "s"]);
  });
  it("writes down each goal it joined: what was seen, what was kept and who said so", () => {
    const log: JoinedGoal[] = [];
    oneGoalEach([goal("a", "own", 100), goal("b", "opponent", 100.7), goal("c", "own", 300), goal("d", "own", 301)], club([99, "opponent"]), j => log.push(j));
    expect(log).toEqual([
      { time_s: 100.7, team: "opponent", by: "club", agreed: false, seen: [{ id: "a", time_s: 100, team: "own" }, { id: "b", time_s: 100.7, team: "opponent" }] },
      { time_s: 300, team: "own", by: "first", agreed: true, seen: [{ id: "c", time_s: 300, team: "own" }, { id: "d", time_s: 301, team: "own" }] },
    ]);
  });
});

it("doubledGoals finds two goals too close to be two, whatever the team", () => {
  expect(doubledGoals([goal("a", "own", 100), goal("b", "opponent", 103), goal("c", "own", 200)])).toEqual([100]);
  expect(doubledGoals([goal("a", "own", 100), goal("c", "own", 117)])).toEqual([]);
});
