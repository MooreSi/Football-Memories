import { expect, it } from "vitest";
import type { AppTag } from "../../lib/appMatch";
import type { Credits } from "../../lib/playerCredits";
import { appScorers } from "./appScorers";

/* Owner, 1 January 2027: a Veo match the app analysed names its scorers in Goals & Keepers from the app's own
 * credits, as the rail calls a player. Synthetic players. */
const goal = (id: string, time_s: number): AppTag => ({ id, type: "goal", team: "own", time_s, end_s: time_s + 1, run_time_s: time_s, job_id: "a", evidence: "" });
const line = (player: string, goals: AppTag[]) => ({ player, goals, shots: [], onTarget: [], assists: [], chances: [], won: [], saves: [], passes: [], received: [], crosses: [], finalThird: [] });
const credits = { lines: [line("9", [goal("g2", 900), goal("g1", 300)]), line("x2", [goal("g3", 1500)]), line("5", [])] } as unknown as Credits;
const found = { run: "r1", share: 0.6, credits, tags: new Map([["9", 5], ["5", 3], ["x2", 8]]), by: new Map<string, string>() };

it("lists each goal the app credits, in time order, by name, else shirt, else the app's number", () => {
  expect(appScorers(found, { 9: "Sam" })).toEqual([{ time_s: 300, name: "Sam" }, { time_s: 900, name: "Sam" }, { time_s: 1500, name: "Player 8" }]);
  expect(appScorers(found, {})[0]).toEqual({ time_s: 300, name: "Shirt 9" });
});
it("names nobody when the app could not tell our players apart, or has no players", () => {
  expect(appScorers({ ...found, share: 0.1 }, {})).toEqual([]);
  expect(appScorers(undefined, {})).toEqual([]);
});
