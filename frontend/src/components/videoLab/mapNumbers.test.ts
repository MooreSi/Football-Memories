import { describe, expect, it } from "vitest";
import { mapNumbers } from "./mapNumbers";
import type { TagSeen } from "./squadNumbers";
import type { PitchPerson } from "./veoPitch";

/** Spec 1750: the players' numbers on the 2D map. Whole-pitch tracks, three samples a second, each linked to a person
 *  of the match video or to nobody. */
const person = (id: number, follows: (number | null)[]): PitchPerson => ({ id, samples: follows.map((follow, i) => ({ t: i / 3, x: 0, y: 0, vx: 0, vy: 0, follow, lab: null })) });
const run = (n: number, follow: number | null) => new Array<number | null>(n).fill(follow);
const seen = (player: string, tag: number, sure = true): TagSeen => ({ player, tag, sure, how: "read" });
/** Track 7 is that player for sure, 70 is a guess at 7, 4 is player 4; the others have no number. */
const tag = (track: number) => ({ 7: seen("7", 3), 70: seen("7", 3, false), 4: seen("4", 2) } as Record<number, TagSeen>)[track] ?? null;
const numbers = (people: PitchPerson[], film: Map<number, TagSeen> | null = null) => [...mapNumbers(people, tag, film && (() => film))(1)].map(([track, t]) => [track, t.player, t.sure]).sort();

describe("numbers on the 2D map", () => {
  it("gives each track its player's number, out of the picture too", () => {
    expect(numbers([person(7, run(9, null)), person(4, run(9, 1)), person(50, run(9, 2))])).toEqual([[4, "4", true], [7, "7", true]]);
  });
  it("shows the number the match video shows on the person a track is linked to", () => {
    // The link has wandered: person 1, numbered 7 on the video by their own shirt, is on a track with no number.
    expect(numbers([person(50, run(9, 1))], new Map([[1, seen("7", 3)]]))).toEqual([[50, "7", true]]);
  });
  it("shows a number once: where the match video has it, else on who was seen, not on the guess", () => {
    expect(numbers([person(7, run(9, null)), person(70, run(9, null))])).toEqual([[7, "7", true]]);
    expect(numbers([person(7, run(9, null)), person(50, run(9, 1))], new Map([[1, seen("7", 3)]]))).toEqual([[50, "7", true]]);
  });
  it("leaves out a track that is not there at that moment", () => {
    const late: PitchPerson = { id: 7, samples: [{ t: 30, x: 0, y: 0, vx: 0, vy: 0, follow: null, lab: null }] };
    expect(numbers([late])).toEqual([]);
  });
});
