import { expect, it } from "vitest";
import type { AppTag } from "../../lib/appMatch";
import { ofPlayers, railPlayers } from "./railPlayers";

/* Spec 1870: the match page's rail lists who did what, by name, else by shirt. Synthetic players. */
const tag = (id: string): AppTag => ({ id, type: "pass", team: "own", time_s: 1, end_s: 1, run_time_s: 1, job_id: "a", evidence: "" });
const tags = ["a", "b", "c", "d", "e", "f"].map(tag);
const found = { run: "r1", tags: new Map([["9", 5], ["5", 3], ["gk", 1], ["x2", 8]]), by: new Map([["a", "9"], ["b", "9"], ["c", "5"], ["d", "gk"], ["e", "x2"]]) };

it("calls a player by his name, else his shirt, else the app's own number, with how many moments are his", () => {
  expect(railPlayers(found, tags, { 5: "Sam" })).toEqual([
    { player: "gk", label: "Goalkeeper", shirt: "", count: 1 }, { player: "5", label: "Sam", shirt: "5", count: 1 },
    { player: "9", label: "Shirt 9", shirt: "", count: 2 }, { player: "x2", label: "Player 8", shirt: "", count: 1 }]);
});
it("uses the name of an unread shirt only for the run it was given in", () => {
  expect(railPlayers(found, tags, { "x2@r1": "Lee" }).at(-1)).toMatchObject({ label: "Lee", shirt: "" });
  expect(railPlayers(found, tags, { "x2@r0": "Lee" }).at(-1)).toMatchObject({ label: "Player 8" });
});
it("lists a player the match knows before he has a moment, and nobody without players", () => {
  expect(railPlayers({ ...found, by: new Map() }, tags, {}).map(p => p.count)).toEqual([0, 0, 0, 0]);
  expect(railPlayers(undefined, tags, {})).toEqual([]);
});
it("keeps the moments of the players picked, all of them when none is", () => {
  expect(ofPlayers(tags, ["9", "gk"], found).map(t => t.id)).toEqual(["a", "b", "d"]);
  expect(ofPlayers(tags, [], found)).toBe(tags);
});
