import { describe, expect, it } from "vitest";
import type { TagSeen } from "../videoLab/squadNumbers";
import type { PitchPerson } from "../videoLab/veoPitch";
import { whoFollowed } from "./whoFollowed";

/** Follow-cam people a pitch track is linked to, three times a second. */
const person = (id: number, links: (number | null)[]): PitchPerson => ({ id, samples: links.map((follow, i) => ({ t: i / 3, x: 10, y: 10, vx: 0, vy: 0, follow, lab: null })) });
const seen = (player: string, sure: boolean): TagSeen => ({ player, tag: Number(player), sure, how: sure ? "read" : "carried" }) as TagSeen;
/** Who each pitch track is, from when to when. */
const known = (rows: [number, number, number, TagSeen][]) => (track: number, t: number) => rows.find(([id, a, b]) => id === track && a <= t && t <= b)?.[3] ?? null;

describe("whoFollowed (spec 1690)", () => {
  const blink = [person(1, [4, 4, null, null, 4])];
  it("takes who the follow-cam person is linked to at that very moment", () => {
    const people = [person(1, [4, 4, 4]), person(2, [5, 5, 5])];
    expect(whoFollowed(people, 4, 0.34, known([[1, 0, 9, seen("8", true)], [2, 0, 9, seen("6", true)]]))).toEqual({ track: 1, who: seen("8", true) });
  });
  it("takes the link just before or after when it blinks", () => {
    expect(whoFollowed(blink, 4, 0.7, known([[1, 0, 9, seen("8", true)]]))).toEqual({ track: 1, who: seen("8", true) });
  });
  it("asks who the track was when the link was there, if it is on nobody now", () => {
    expect(whoFollowed(blink, 4, 0.7, known([[1, 0, 0.5, seen("8", true)]]))?.who).toEqual(seen("8", true));
  });
  it("never lets a neighbouring link that is itself unsure stand in", () => {
    expect(whoFollowed(blink, 4, 0.7, known([[1, 0, 9, seen("8", false)]]))).toBeNull();
  });
  it("keeps the unsure answer of the moment itself, which is counted as unsure", () => {
    expect(whoFollowed([person(1, [4, 4, 4])], 4, 0.34, known([[1, 0, 9, seen("8", false)]]))).toEqual({ track: 1, who: seen("8", false) });
  });
  it("knows nobody for a follow-cam person linked to no track", () => {
    expect(whoFollowed(blink, 7, 0.7, known([[1, 0, 9, seen("8", true)]]))).toBeNull();
  });
});
