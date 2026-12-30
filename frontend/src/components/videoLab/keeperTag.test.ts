import { describe, expect, it } from "vitest";
import { withKeeper } from "./keeperTag";
import type { TagSeen } from "./squadNumbers";

const tag = (player: string): TagSeen => ({ player, tag: 1, sure: true, how: "read" }), GK = tag("gk");
const keeper = { team: "own", role: "goalkeeper" }, player = { team: "own", role: "player" };
const tagged = (tags: [number, TagSeen][], rings: Record<number, { team: string; role: string }>) => [...withKeeper(new Map(tags), Object.keys(rings).map(Number), f => rings[f])].map(([f, t]) => [f, t.player]);

describe("withKeeper (spec 2320)", () => {
  it("tags him while the tag is still with a label of his that has left the picture", () => {
    expect(tagged([[9, GK], [2, tag("7")]], { 1: keeper, 2: player })).toEqual([[9, "gk"], [2, "7"], [1, "gk"]]);
  });
  it("tags nobody when nothing says our keeper is about: a coach in a grey coat had his ring", () => {
    expect(tagged([[2, tag("7")]], { 1: keeper, 2: player })).toEqual([[2, "7"]]);
  });
  it("leaves the tag where it is", () => {
    expect(tagged([[3, GK]], { 1: keeper, 3: keeper })).toEqual([[3, "gk"]]);
  });
  it("does not choose between two, nor take a number away", () => {
    expect(tagged([[9, GK]], { 1: keeper, 2: keeper })).toEqual([[9, "gk"]]);
    expect(tagged([[9, GK], [1, tag("4")]], { 1: keeper })).toEqual([[9, "gk"], [1, "4"]]);
  });
  it("never tags their goalkeeper or a player", () => {
    expect(tagged([[9, GK]], { 1: { team: "opponent", role: "goalkeeper" }, 2: player })).toEqual([[9, "gk"]]);
  });
  it("does not change the numbers it was given", () => {
    const given = new Map([[9, GK]]);
    withKeeper(given, [1], () => keeper);
    expect(given.size).toBe(1);
  });
});
