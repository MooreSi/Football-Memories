import { expect, it } from "vitest";
import type { TrialMatch } from "../../api/analysedMatches";
import type { LibraryVersion } from "../analysed/libraryVersion";
import { publishChecks, type PublishCheck } from "./publishChecks";

// Spec 2000: what is looked at before a match goes in the library. Synthetic data only.
const id = (c: string) => c.repeat(32);
const part = (n: string, over = {}) => ({ job_id: id(n), offset_s: 0, duration_s: 600, own_kit_index: 0 as 0 | 1 | null, votes: [20, 1] as [number, number], how: "moments" as string | null, ...over });
const check = (over: Partial<PublishCheck> = {}): PublishCheck => ({ parts: [part("1"), part("2")], usual_kit: "same", seen_by: [], teams: [],
  record: { id: id("e"), title: "Riverside vs Newtown", label: "Trial", veo_match_id: "veo-1", created_at: "", kit_runs: [], mine: true, windows: [], match: { team: "Riverside", age_group: "U11", score: { ours: 4, theirs: 0 } } }, ...over });
const held = (own: number, opponent: number): LibraryVersion => ({ source_sha256: "a", review_revision: 0, tags: [], possession: { own, opponent } });
const app = (ours: number, theirs: number) => ({ score: { ours, theirs } }) as TrialMatch;
const states = (c: ReturnType<typeof publishChecks>) => Object.fromEntries(c.map(x => [x.key, x.state]));
const good = [held(300, 200), held(280, 220)];

it("finds nothing wrong with a match that is right", () => {
  expect(states(publishChecks(check(), app(4, 0), good))).toEqual({ parts: "ok", team: "ok", kits: "ok", usual: "ok", score: "ok", ball: "ok" });
});
it.each([
  ["a part not analysed", check({ parts: [part("1"), part("2", { job_id: null, own_kit_index: null, how: null })] }), "parts"],
  ["a part whose kit is not known", check({ parts: [part("1"), part("2", { own_kit_index: null, how: null, votes: [3, 3] })] }), "kits"],
  ["no team", check({ record: { ...check().record, match: { team: null, age_group: "Unclassified" } } }), "team"],
])("stops for %s", (_, c, key) => {
  const found = publishChecks(c, app(4, 0), good);
  expect(found.filter(x => x.state === "stop").map(x => x.key)).toEqual([key]);
});
it("names the part it is about", () => {
  const found = publishChecks(check({ parts: [part("1"), part("2", { own_kit_index: null, how: null })] }), app(4, 0), good);
  expect(found.find(x => x.key === "kits")!.text).toContain("part 2");
});
it("asks about a kit that looks like the other side's, and stops nothing", () => {
  expect(states(publishChecks(check({ usual_kit: "other" }), app(4, 0), good))).toMatchObject({ usual: "look", kits: "ok" });
  expect(states(publishChecks(check({ usual_kit: "unknown" }), app(4, 0), good)).usual).toBe("ok"); // a first match has nothing to be held against
});
it("shows both scores where they differ", () => {
  const score = publishChecks(check(), app(3, 1), good).find(x => x.key === "score")!;
  expect(score.state).toBe("look");
  expect(score.text).toMatch(/3-1.*4-0/);
});
it("asks about a part one team has nearly all of, and a big win without the ball", () => {
  const all = publishChecks(check(), app(4, 0), [held(300, 200), held(400, 8)]).find(x => x.key === "ball")!;
  expect([all.state, all.text]).toEqual(["look", expect.stringContaining("part 2")]);
  expect(states(publishChecks(check(), app(4, 0), [held(170, 330), held(180, 320)])).ball).toBe("look");
  expect(states(publishChecks(check(), app(4, 0), [held(210, 290), held(210, 290)])).ball).toBe("ok"); // 42%: Stratford and Studley, both right
  expect(states(publishChecks(check({ record: { ...check().record, match: { team: "Riverside", age_group: "U11", score: { ours: 1, theirs: 1 } } } }), app(1, 1), [held(170, 330), held(180, 320)])).ball).toBe("ok");
});
it("waits for a part that is not worked out", () => {
  expect(states(publishChecks(check(), null, [good[0], null]))).toMatchObject({ score: "wait", ball: "wait" });
});

it("says which goals differ, and which were seen twice and counted once (spec 2280)", () => {
  const goals = (...at: [string, number][]) => at.map(([team, time_s]) => ({ type: "goal", team, time_s, id: `g${time_s}` }));
  const c = check(); c.record = { ...c.record, match: { ...c.record.match, score: { ours: 1, theirs: 0 }, team_data: { stats: {}, events: [{ type: "GOAL", side: "own", time_s: 100, period: 1 }] } } };
  const with_ = (over: object) => ({ ...app(2, 0), ...over }) as TrialMatch, score = (t: TrialMatch) => publishChecks(c, t, good).find(x => x.key === "score")!;
  expect(score(with_({ analytics: goals(["own", 101], ["own", 1149]) })).text).toMatch(/Only the app has one at 19:09/);
  expect(score(with_({ score: { ours: 0, theirs: 0 }, analytics: [] })).text).toMatch(/Only Veo has one at 1:40/);
  const once = score(with_({ score: { ours: 1, theirs: 0 }, analytics: goals(["own", 101]), joined: [{ time_s: 101, team: "own", by: "first", agreed: true, seen: [] }] }));
  expect(once).toMatchObject({ state: "ok" });
  expect(once.text).toMatch(/seen twice.*counted once.*1:41/);
});
it("stops a match in which one goal is still counted twice", () => {
  const twice = { ...app(4, 0), analytics: [{ type: "goal", team: "own", time_s: 100, id: "a" }, { type: "goal", team: "opponent", time_s: 103, id: "b" }] } as unknown as TrialMatch;
  expect(publishChecks(check(), twice, good).find(x => x.key === "goals")).toMatchObject({ state: "stop", text: expect.stringContaining("1:40") });
});
