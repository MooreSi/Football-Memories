import { describe, expect, it } from "vitest";
import { filmOf } from "./filmReads";
import type { Assignment } from "./labTypes";
import { steadyRings } from "./ringSteady";
import type { SquadTracks } from "./squadNumbers";

/** App spec 2220. Rings a look at a time, three a second, one letter each: o ours, t theirs, r the referee, g our goalkeeper, y you said ours, . none. */
const RING: Record<string, Assignment | undefined> = {
  o: { team: "own", role: "player", source: "kit", confidence: 1 }, t: { team: "opponent", role: "player", source: "kit", confidence: 1 },
  r: { team: null, role: "referee", source: "model", confidence: 1 }, g: { team: "own", role: "goalkeeper", source: "model", confidence: 1 },
  y: { team: "own", role: "player", source: "you", confidence: 1 }, ".": undefined,
};
const raw = (looks: string) => (_: number, t: number) => { const n = Math.round(t * 3); return n < 0 || n >= looks.length ? undefined : RING[looks[n]]; };
const shown = (looks: string, film?: Parameters<typeof steadyRings>[1], shift = 0) => {
  const at = steadyRings(raw(looks), film);
  return [...looks].map((_, n) => { const a = at(1, (n + shift) / 3); return !a?.team && !a?.role ? "." : a.role === "referee" ? "r" : a.role === "goalkeeper" ? "g" : a.source === "you" ? "y" : a.team === "own" ? "o" : "t"; }).join("");
};

describe("a ring that is another colour for a look or two", () => {
  it("keeps the colour it had before and has after", () => {
    // A player of ours runs in front of one of theirs for one picture.
    expect(shown("tttttotttttt")).toBe("tttttttttttt");
    expect(shown("oooooo..oooooo")).toBe("oooooooooooooo");
    expect(shown("rrrrrr.rrrrrr")).toBe("rrrrrrrrrrrrr");
    expect(shown("......t......")).toBe(".............");
  });
  it("does so between two looks as well as on one", () => {
    expect(shown("tttttotttttt", undefined, 0.4)).toBe("tttttttttttt");
    expect(shown("tttttotttttt", undefined, -0.4).slice(1)).toBe("ttttttttttt");
  });
  it("changes when he does, and for three looks or more", () => {
    expect(shown("ttttttoooooo")).toBe("ttttttoooooo");
    expect(shown("tttttttooottttttt")).toBe("tttttttooottttttt");
  });
  it("holds nothing where either side is not steady itself", () => {
    expect(shown("tttottoootttt")).toBe("tttottoootttt");
    expect(shown("ooooootrrrrrr")).toBe("ooooootrrrrrr");
  });
  it("leaves our goalkeeper's ring, and what you said, alone", () => {
    expect(shown("ttttttgtttttt")).toBe("ttttttgtttttt");
    expect(shown("ggggggtgggggg")).toBe("ggggggtgggggg");
    expect(shown("ttttttytttttt")).toBe("ttttttytttttt");
  });
  const known = (number: number, read = 0) => filmOf({ windows: [{ job_id: "a" }], film: [{ w: 0, fields: ["track", "follow", "t", "number"], reads: [], people: { fields: ["follow", "from", "to", "person", "number", "read"], rows: [[1, 0, 1.8, 3, -number || -1, 0], [1, 1.9, 2.2, 4, number, read], [1, 2.3, 9, 3, -number || -1, 0]] } }] } as unknown as SquadTracks, "a", new Map([["5", 5]]))!;
  it("leaves ours on somebody the players run knows as one of ours, though it cannot say who", () => {
    // Wolves' player behind our 8: for that picture the tracker's box is on our 8.
    expect(shown("ttttttotttttt", known(5, 1))).toBe("ttttttotttttt");
    expect(shown("ttttttotttttt", known(0))).toBe("ttttttotttttt");
    expect(shown("ttttttotttttt", known(-1))).toBe("ttttttttttttt");
  });
});
