import { describe, expect, it } from "vitest";
import type { TagSeen } from "../videoLab/squadNumbers";
import { whoOnFilm } from "./whoFollowed";

/** Spec 1750: who gets the credit for what a person of the match video did, when shirts were read on its people. */
const seen = (player: string, sure = true): TagSeen => ({ player, tag: Number(player), sure, how: "read" });

describe("who a person of the match video is, for the credit", () => {
  it("is who their own shirt says, whatever track they are linked to", () => {
    expect(whoOnFilm({ track: 82, who: seen("17") }, 354, new Map([[354, seen("5")]]), p => p === 354)).toEqual({ track: 82, who: seen("5") });
    expect(whoOnFilm({ track: 76, who: null }, 354, new Map([[354, seen("5")]]), p => p === 354)).toEqual({ track: 76, who: seen("5") });
  });
  it("is nobody when the link names a player whose own shirt is on somebody else in the picture", () => {
    expect(whoOnFilm({ track: 52, who: seen("5") }, 400, new Map([[354, seen("5")]]), p => p === 354)).toEqual({ track: 52, who: null });
  });
  it("stays who the link says where no shirt was read on them or on that player", () => {
    const linked = { track: 52, who: seen("5") };
    expect(whoOnFilm(linked, 400, new Map([[400, seen("9")]]), () => false)).toBe(linked);
    expect(whoOnFilm(linked, 400, new Map([[354, seen("5")]]), () => false)).toBe(linked);
    expect(whoOnFilm(null, 400, new Map(), () => false)).toBeNull();
  });
  it("has no track for a person linked to none", () => {
    expect(whoOnFilm(null, 354, new Map([[354, seen("5")]]), p => p === 354)).toEqual({ track: null, who: seen("5") });
  });
});
