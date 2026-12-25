import { expect, it } from "vitest";
import type { AppTag } from "./appMatch";
import { ownLine, ownTotals, sameName, type Counted } from "./namedPlayer";
import { creditPlayers } from "./playerCredits";

/* Spec 1680: My Player's own numbers in an analysed match, by the name somebody typed for a numbered player.
 * Synthetic players and names only. */
const RUN = "r".repeat(32), tag = (type: AppTag["type"], t: number, track: number | null, over: Partial<AppTag> = {}): AppTag => ({ id: `${type}-${t}`, type, team: "own", time_s: t, end_s: t, job_id: "a", run_time_s: t, evidence: "", track_id: track, ...over });
const pass = tag("pass", 95, 1, { to_track_id: 2 }), shot = tag("shot", 99, 2), goal = tag("goal", 100, null), wide = tag("shot", 200, 1, { saved: 0 });
const PLAYERS: Record<number, string> = { 1: "4", 2: "x1" };
const credits = creditPlayers([pass, shot, goal, wide], (_, n) => ({ player: PLAYERS[n], sure: true }));
// "7" was on the pitch but nothing was counted for him.
const found: Counted = { credits, run: RUN, tags: new Map([["4", 2], ["x1", 3], ["7", 4]]), seconds: new Map([["4", 1500], ["x1", 900], ["7", 600]]) };
const NONE = { goals: 0, shots: 0, onTarget: 0, assists: 0, chances: 0, passes: 0, received: 0, crosses: 0, finalThird: 0, won: 0, saves: 0 };

it("matches a name whatever its case or spacing, but not part of one", () => {
  expect(sameName("Sam Example", "  sam   EXAMPLE ")).toBe(true);
  expect(sameName("Sam", "Sam Example")).toBe(false);
  expect(sameName(" ", "")).toBe(false);
});
it("gives the named player their own counts and time on the pitch", () => {
  expect(ownLine(found, { "4": "sam example" }, "Sam Example")).toEqual({ players: ["4"], seconds: 1500, counts: { ...NONE, shots: 1, assists: 1, chances: 1, passes: 1 } });
  expect(ownLine(found, { "4": "sam example" }, "Ali Demo")).toBeNull();
});
it("keeps a name given to an unread shirt with that run's numbers only", () => {
  expect(ownLine(found, { [`x1@${RUN}`]: "Sam Example" }, "Sam Example")).toEqual({ players: ["x1"], seconds: 900, counts: { ...NONE, goals: 1, shots: 1, onTarget: 1, received: 1 } });
  expect(ownLine(found, { "x1@older": "Sam Example" }, "Sam Example")).toBeNull();
});
it("adds together two numbers given the same name", () => {
  expect(ownLine(found, { "4": "Sam Example", [`x1@${RUN}`]: "sam example" }, "Sam Example")).toEqual({ players: ["4", "x1"], seconds: 2400,
    counts: { ...NONE, goals: 1, shots: 2, onTarget: 1, assists: 1, chances: 1, passes: 1, received: 1 } });
});
it("counts nothing for a named player with no moments, and nobody for a shirt the match does not have", () => {
  expect(ownLine(found, { "7": "Sam Example" }, "Sam Example")).toEqual({ players: ["7"], seconds: 600, counts: NONE });
  expect(ownLine(found, { "9": "Sam Example" }, "Sam Example")).toBeNull();
});
it("totals the matches", () => {
  const a = ownLine(found, { "4": "Sam Example" }, "Sam Example")!, b = ownLine(found, { [`x1@${RUN}`]: "Sam Example" }, "Sam Example")!;
  expect(ownTotals([a, b])).toEqual({ ...NONE, goals: 1, shots: 2, onTarget: 1, assists: 1, chances: 1, passes: 1, received: 1 });
  expect(ownTotals([])).toEqual(NONE);
});
