import { expect, it } from "vitest";
import type { AppTag } from "./appMatch";
import { keptMoments, numbersOf, OWN_KEYS, type Counted, type KeptMoment } from "./namedPlayer";
import { bestBits, ownMilestones, ownSeasons, passedTo, progress, topMoments, type OwnMatchMoments } from "./ownMoments";
import { creditPlayers } from "./playerCredits";

/* Spec 1920: the player's own moments in analysed matches. Synthetic players and names only. */
const RUN = "r".repeat(32), tag = (type: AppTag["type"], t: number, track: number | null, over: Partial<AppTag> = {}): AppTag => ({ id: `${type}-${t}`, type, team: "own", time_s: t, end_s: t, job_id: "a", run_time_s: t, evidence: "", track_id: track, ...over });
const PLAYERS: Record<number, string> = { 1: "4", 2: "x1" };
const credits = creditPlayers([tag("pass", 95.26, 1, { to_track_id: 2 }), tag("shot", 99, 2), tag("goal", 100, null), tag("shot", 200, 1, { saved: 0 })], (_, n) => ({ player: PLAYERS[n], sure: true }));
const found: Counted = { credits, run: RUN, tags: new Map([["4", 2], ["x1", 3]]), seconds: new Map([["4", 1500], ["x1", 900]]) };

it("keeps each counted moment with its time, who a pass went to and what a reel needs", () => {
  const kept = numbersOf(found);
  expect(kept.players["4"].moments).toEqual([
    { k: "assists", t: 95.3, id: "pass-95.26" }, { k: "chances", t: 95.3, id: "pass-95.26" }, { k: "passes", t: 95.3, to: "x1" }, { k: "shots", t: 200, id: "shot-200" }]);
  expect(kept.players.x1.moments).toEqual([{ k: "shots", t: 99, id: "shot-99", on: true }, { k: "goals", t: 100, id: "goal-100" }]);
});
it("gives a name the moments of every number that carries it, in time order", () => {
  const kept = numbersOf(found);
  expect(keptMoments(kept, { "4": "Sam Example", [`x1@${RUN}`]: "sam example" }, "Sam Example")!.map(m => m.t)).toEqual([95.3, 95.3, 95.3, 99, 100, 200]);
  expect(keptMoments(kept, { "4": "Ali Demo" }, "Sam Example")).toBeNull();
});
it("does not know the moments of numbers kept before they were", () => {
  const old = { run: RUN, players: { "4": { seconds: 1, counts: Object.fromEntries(OWN_KEYS.map(k => [k, 0])) as never } } };
  expect(keptMoments(old, { "4": "Sam Example" }, "Sam Example")).toBeNull();
});

const match = (id: string, date: string, moments: KeptMoment[], over: Partial<OwnMatchMoments> = {}): OwnMatchMoments => ({ id, record: `r-${id}`, date, season: "2026/27", club: "RJ", opponent: `Club ${id}`, seconds: 3000, moments, names: {}, run: RUN, ...over });
const shot = (t: number, on = false): KeptMoment => ({ k: "shots", t, id: `s${t}`, ...(on ? { on: true as const } : {}) }), goal = (t: number): KeptMoment => ({ k: "goals", t, id: `g${t}` });
const pass = (t: number, to?: string): KeptMoment => ({ k: "passes", t, ...(to ? { to } : {}) });

it("ranks the best first, one clip a move, and each match's best before a second from any", () => {
  const top = topMoments([match("a", "2026-11-08", [shot(99, true), goal(100), goal(500), pass(3)]), match("b", "2026-11-15", [shot(40), { k: "chances", t: 60, id: "c60" }])], 5);
  expect(top.map(m => `${m.match.id} ${m.k} ${m.t}`)).toEqual(["a goals 100", "b chances 60", "a goals 500", "b shots 40"]);
  expect(topMoments([match("a", "2026-11-08", [pass(3)])], 5)).toEqual([]);
});
it("makes a match's best bits of what a reel can cut, and leaves saves out until they are checked", () => {
  expect(bestBits(match("a", "2026-11-08", [shot(99, true), goal(100), pass(3), shot(300), { k: "saves", t: 700, id: "v700" }]))).toEqual(["g100", "s300"]);
});
it("sets each count of a match against the player's average", () => {
  const p = progress([match("b", "2026-11-15", [pass(1), pass(2), pass(3)]), match("a", "2026-11-08", [pass(1)])], "passes");
  expect(p.points.map(x => [x.match.id, x.value])).toEqual([["a", 1], ["b", 3]]);
  expect(p.average).toBe(2);
});
it("tells the season from its own matches only", () => {
  const seasons = ownSeasons([match("a", "2026-11-08", [goal(100), goal(500), pass(3)]), match("b", "2026-11-15", [pass(1)]), match("z", "2026-03-01", [goal(9)], { season: "2025/26" })], "Sam");
  expect(seasons.map(s => [s.season, s.matches, s.totals.goals])).toEqual([["2026/27", 2, 2], ["2025/26", 1, 1]]);
  expect(seasons[0].text).toBe("Sam has 2 goals and 2 passes in 2 matches the app analysed. The best of them for goals: 2 against Club a on 8 November 2026.");
  expect(ownSeasons([], "Sam")).toEqual([]);
});
it("counts who the player passes to, by name across matches and by shirt within a team", () => {
  const list = passedTo([match("a", "2026-11-08", [pass(1, "7"), pass(2, "7"), pass(3, "10"), pass(4, "x2"), pass(5)], { names: { "10": "Ali Demo" } }), match("b", "2026-11-15", [pass(1, "12"), pass(2, "7")], { names: { "12": "ali demo" } })]);
  expect(list).toEqual([{ who: "Shirt 7", passes: 3, matches: 2 }, { who: "Ali Demo", passes: 2, matches: 2 }]);
});
it("shows a milestone only for what the player has done, with the next one", () => {
  const list = ownMilestones([match("a", "2026-11-08", [goal(1), goal(50), pass(3)])]);
  expect(list).toEqual([{ label: "Matches", value: 1, next: 5, fraction: 0.2 }, { label: "Goals", value: 2, next: 5, fraction: 0.4 }, { label: "Passes", value: 1, next: 5, fraction: 0.2 }]);
});
