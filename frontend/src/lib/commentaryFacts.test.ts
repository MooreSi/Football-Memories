import { describe, expect, it } from "vitest";
import type { HudlMoment } from "../api/hudl";
import { commentaryFacts, type FactsInput } from "./commentaryFacts";
import { factsOf, hudlCommentary } from "./commentaryInput";
import { matchGoals } from "./goals";
import type { Goal, MatchGoals } from "./goals";

const tag = (id: string, category: string, time_s: number, duration_s = 25, actions?: string[]): HudlMoment =>
  ({ id, category, time_s, duration_s, ...(actions ? { actions } : {}) }) as HudlMoment;
const goal = (over: Partial<Goal>): Goal => ({ id: "g", side: "ours", time_s: 100, added: false, candidates: [], scorer: null, confirmed: false, keeper: null, ...over });
const none: MatchGoals = { goals: [], keepers: [], players: [], spells: [] };
const input = (over: Partial<FactsInput>): FactsInput => ({
  source: "veo", match: { source: "veo" }, club: null, goals: none, rows: [], events: [], halves: undefined, periods: [],
  ours: "Hill Town", theirs: "Vale", score: null, ageGroup: "U11", minutes: {}, ...over });

it("lists the highlights in order from kick-off, with the clock and the score after each goal", () => {
  const facts = commentaryFacts(input({
    goals: { ...none, goals: [goal({ id: "a", time_s: 400 }), goal({ id: "b", side: "theirs", time_s: 1000 })] },
    events: [
      { side: "ours", kind: "attempt", time_s: 20 }, { side: "ours", kind: "goal", time_s: 400 }, { side: "theirs", kind: "corner", time_s: 500 },
      { side: "ours", kind: "foul", time_s: 600 }, { side: "theirs", kind: "goal", time_s: 1000 },
    ],
    periods: [[100, 700], [900, 1500]], halves: [[100, 700], [900, 1500]], score: { ours: 1, theirs: 1 },
  }));
  expect(facts.moments.map(m => [m.id, m.kind, m.side, m.clock])).toEqual([
    ["m1", "goal", "ours", "1H 5:00"], ["m2", "corner", "theirs", "1H 6:40"], ["m3", "goal", "theirs", "2H 1:40"]]);
  expect(facts.moments.map(m => m.score)).toEqual([{ ours: 1, theirs: 0 }, null, { ours: 1, theirs: 1 }]);
  // The clip of a Veo goal opens a little before it, so the click shows it.
  expect(facts.moments[0].time_s).toBe(395);
  expect(facts.periods.map(p => [p.label, p.goals])).toEqual([["1st half", { ours: 1, theirs: 0 }], ["2nd half", { ours: 0, theirs: 1 }]]);
  // Before kick-off counts nowhere.
  expect(facts.periods[0].attempts.ours).toBe(1);
});

it("gives no running score when the goals tagged do not make the final score", () => {
  const facts = commentaryFacts(input({ goals: { ...none, goals: [goal({})] }, score: { ours: 3, theirs: 0 } }));
  expect(facts.score).toEqual({ ours: 3, theirs: 0 });
  expect(facts.moments[0].score).toBeNull();
});

it("tells a goal's own shot once, and a saved shot once", () => {
  const facts = commentaryFacts(input({
    goals: { ...none, goals: [goal({ time_s: 100 })], saves: { ours: [303], theirs: null, estimated: false } },
    events: [{ side: "ours", kind: "attempt", time_s: 97 }, { side: "ours", kind: "attempt", time_s: 200 }, { side: "theirs", kind: "attempt", time_s: 300 }],
  }));
  expect(facts.moments.map(m => [m.kind, m.side])).toEqual([["goal", "ours"], ["attempt", "ours"], ["save", "ours"]]);
});

it("does not list saves that are only an estimate", () => {
  const facts = commentaryFacts(input({
    goals: { ...none, saves: { ours: [300], theirs: [], estimated: true }, keepers: [{ name: "Sam Keeper", saves: 4, conceded: 1, confirmed: true, estimated: true }] },
    events: [{ side: "theirs", kind: "attempt", time_s: 300 }],
  }));
  expect(facts.moments.map(m => m.kind)).toEqual(["attempt"]);
  expect(facts.keepers).toEqual([{ name: "Sam Keeper", saves: null, conceded: 1, confirmed: true }]);
});

it("names a scorer as confirmed or likely, and never an own goal as a person", () => {
  const facts = commentaryFacts(input({ goals: { ...none, goals: [
    goal({ id: "a", time_s: 100, scorer: "Sam Example", confirmed: true }), goal({ id: "b", time_s: 200, scorer: "Alex Sample" }),
    goal({ id: "c", time_s: 300, scorer: "Own goal", confirmed: true }), goal({ id: "d", time_s: null })] } }));
  expect(facts.moments.map(m => m.people)).toEqual([
    [{ name: "Sam Example", role: "scorer" }], [{ name: "Alex Sample", role: "likely scorer" }], [], []]);
  expect(facts.moments[3]).toMatchObject({ time_s: null, clock: null, score: null });
});

it("reads a Hudl match's players: their own labels are direct, team tags over their clips are not", () => {
  const moments = [
    tag("g", "ASTON VILLA GOAL", 100), tag("o", "OPPOSITION GOAL", 400),
    tag("p1", "Sam Example", 105, 15, ["assists"]), tag("p2", "Alex Sample", 300, 15),
    tag("c", "ASTON VILLA CROSS", 300, 15), tag("oc", "OPPOSITION CROSS", 700, 15),
  ];
  const match = { source: "hudl", moments };
  const facts = commentaryFacts(input({ source: "hudl", match, club: "Aston Villa", minutes: { "SAM EXAMPLE": 40 },
    goals: matchGoals(match, "Aston Villa"), events: [{ side: "ours", kind: "goal", time_s: 100 }, { side: "theirs", kind: "goal", time_s: 400 }] }));
  const sam = facts.players.find(p => p.name === "Sam Example")!, alex = facts.players.find(p => p.name === "Alex Sample")!;
  expect(sam.counts).toContainEqual({ label: "Assists", count: 1, direct: true });
  expect(sam.minutes).toBe(40);
  expect(alex.counts).toContainEqual({ label: "Crosses", count: 1, direct: false });
  expect(facts.moments[0].people).toContainEqual({ name: "Sam Example", role: "assist" });
  // A Hudl goal's clip opens 20 s before the ball goes in: the clock is the goal's, the click the clip's.
  expect(facts.moments[0]).toMatchObject({ kind: "goal", time_s: 100, clock: "2:00" });
});

it("sends whole numbers for the team rows and an age group only when it is one", () => {
  const facts = commentaryFacts(input({ rows: [{ label: "Possession %", own: 54.6, opponent: 45.4 }], ageGroup: "Unclassified" }));
  expect(facts.stats).toEqual([{ label: "Possession %", ours: 55, theirs: 45 }]);
  expect(facts.age_group).toBeNull();
});

it("leaves out a period with nothing in it, which is untagged rather than quiet", () => {
  const facts = commentaryFacts(input({ events: [{ side: "ours", kind: "corner", time_s: 50 }], halves: [[0, 600], [700, 1300]] }));
  expect(facts.periods.map(p => p.label)).toEqual(["1st half"]);
});

// 24 December 2026: quarters whose kick-offs were not all tagged read "FT" from the second one on.
describe("a match with kick-offs missing from its tags", () => {
  const at = (category: string, time_s: number) => tag(`${category}${time_s}`, category, time_s, 5);
  const clocks = (moments: HudlMoment[]) => {
    const input = hudlCommentary({ id: "h", title: "Rovers v Town", age_group: "U11", capture_key: "k", moments } as never, "ROVERS", {});
    return factsOf(input, {}, {}).moments.map(m => m.clock);
  };
  it("places each moment in its own quarter", () => {
    expect(clocks([at("ROVERS KICK OFF", 10), at("OPPOSITION CORNER", 70), at("END HALF", 600), at("ROVERS CORNER", 700), at("END HALF", 1200),
      at("ROVERS CORNER", 1300), at("END HALF", 1800), at("OPPOSITION CORNER", 1860), at("END HALF", 2400)])).toEqual(["Q1 1:00", "Q2 1:40", "Q3 1:40", "Q4 1:00"]);
  });
  it("gives no clock to one tagged between periods, rather than calling it half-time", () => {
    expect(clocks([at("ROVERS KICK OFF", 10), at("ROVERS CORNER", 70), at("END HALF", 600), at("OPPOSITION CORNER", 650),
      at("ROVERS KICK OFF", 700), at("ROVERS CORNER", 760), at("END HALF", 1300)])).toEqual(["1H 1:00", null, "2H 1:00"]);
  });
});
