import { describe, expect, it } from "vitest";
import { followNumbers, type Film } from "./followNumbers";
import type { TagSeen } from "./squadNumbers";
import type { PitchPerson } from "./veoPitch";

/** Spec 1870. Whole-pitch tracks linked to people of the match video, three samples a second. */
const line = (id: number, from: number, n: number, follow: number): PitchPerson => ({ id, samples: Array.from({ length: n }, (_, i) => ({ t: (from + i) / 3, x: 0, y: 0, vx: 0, vy: 0, follow, lab: null })) });
const said = (player: string, sure: boolean): TagSeen => ({ player, tag: Number(player), sure, how: sure ? "read" : "carried" });
/** Track 7 is a guess at 7; 1 and 2 are ours with no number of their own. */
const tag = (track: number) => track === 7 ? said("7", false) : null;
const film = (reads: Record<number, [number, string][]>): Film => ({ reads: new Map(Object.entries(reads).map(([k, v]) => [Number(k), v])), tagOf: player => said(player, true) });
const every = (from: number, to: number, player: string): [number, string][] => Array.from({ length: Math.round((to - from) * 3) }, (_, i) => [from + i / 3, player]);

describe("who somebody in the match video is now", () => {
  it("is sure of a shirt read on him though the whole-pitch track only guessed the same", () => {
    const at = followNumbers([line(7, 0, 60, 50)], tag, () => true, film({ 50: [[4, "7"], [5, "7"], [6, "7"]] }));
    expect(at(10).get(50)).toMatchObject({ player: "7", sure: true });
    // Negative control: with no shirt read it stays a guess.
    expect(followNumbers([line(7, 0, 60, 50)], tag, () => true, film({}))(10).get(50)?.sure).toBe(false);
  });
  it("gives a number two people claim to the one read as it now, not the one read as it more often long ago", () => {
    const people = [line(1, 0, 300, 50), line(2, 200, 100, 60)], at = followNumbers(people, tag, () => true, film({ 50: every(0, 15, "4"), 60: every(80, 84, "4") }));
    expect(at(10).get(50)?.player).toBe("4");
    expect(at(82).get(60)?.player).toBe("4"); expect(at(82).get(50)).toBeUndefined();
  });
  it("still gives it to the one read as it more often when both were read just now", () => {
    const at = followNumbers([line(1, 0, 60, 50), line(2, 0, 60, 60)], tag, () => true, film({ 50: every(4, 12, "4"), 60: [[7, "4"], [9, "4"]] }));
    expect(at(8).get(50)?.player).toBe("4"); expect(at(8).get(60)).toBeUndefined();
  });
});
