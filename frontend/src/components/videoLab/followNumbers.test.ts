import { describe, expect, it } from "vitest";
import { followNumbers } from "./followNumbers";
import type { TagSeen } from "./squadNumbers";
import type { PitchPerson } from "./veoPitch";

/** Spec 1700. Whole-pitch tracks linked to people in the match video, three samples a second. */
const person = (id: number, from: number, follows: (number | null)[]): PitchPerson => ({ id, samples: follows.map((follow, i) => ({ t: (from + i) / 3, x: 0, y: 0, vx: 0, vy: 0, follow, lab: null })) });
const run = (n: number, follow: number | null) => new Array<number | null>(n).fill(follow);
/** Tracks 7 and 4 are those players for sure, 40 is a guess at 4, 70 a guess at 7, 99 is somebody of theirs, 50 one of ours with no number. */
const tag = (track: number): TagSeen | null => ({ 7: { player: "7", tag: 7, sure: true, how: "read" }, 4: { player: "4", tag: 4, sure: true, how: "read" }, 40: { player: "4", tag: 4, sure: false, how: "carried" }, 70: { player: "7", tag: 7, sure: false, how: "carried" } } as Record<number, TagSeen>)[track] ?? null;
const shown = (people: PitchPerson[]) => followNumbers(people, tag, track => track !== 99);

describe("numbers on the match video", () => {
  it("keeps the number when the link jumps to a team-mate and back", () => {
    const at = shown([person(7, 0, [...run(9, 1), ...run(2, null), ...run(9, 1)]), person(4, 9, run(2, 1))]);
    for (const t of [1, 3, 3.3, 5]) expect(at(t).get(1)?.player).toBe("7");
    expect(at(3).get(1)?.sure).toBe(true);
  });
  it("changes it when the link goes over for good", () => {
    const at = shown([person(7, 0, run(12, 1)), person(4, 12, run(12, 1))]);
    expect(at(2).get(1)?.player).toBe("7"); expect(at(6).get(1)?.player).toBe("4");
  });
  it("carries it across a link that blinks out, a few seconds and no more", () => {
    const gap = (n: number) => shown([person(7, 0, [...run(9, 1), ...run(n, null), ...run(9, 1)])]);
    expect(gap(9)(4.4).get(1)?.player).toBe("7");
    expect(gap(60)(13).get(1)).toBeUndefined();
  });
  it("does not carry it onto somebody of the other side", () => {
    const at = shown([person(7, 0, run(6, 1)), person(99, 6, run(30, 1))]);
    expect(at(1).get(1)?.player).toBe("7"); expect(at(4).get(1)).toBeUndefined();
    // Negative control: one of ours with no number of their own says nothing against it.
    expect(shown([person(7, 0, run(6, 1)), person(50, 6, run(30, 1))])(4).get(1)?.player).toBe("7");
  });
  it("shows a number once: on who was seen, not on the guess", () => {
    const at = shown([person(7, 0, run(12, 1)), person(70, 0, run(12, 2)), person(4, 0, run(12, 3))]);
    expect([...at(2).keys()].sort()).toEqual([1, 3]);
  });
});
