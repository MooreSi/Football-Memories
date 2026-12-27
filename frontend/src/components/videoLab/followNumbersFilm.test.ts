import { describe, expect, it } from "vitest";
import { filmOf } from "./filmReads";
import { followNumbers, type Film } from "./followNumbers";
import type { SquadTracks, TagSeen } from "./squadNumbers";
import type { PitchPerson } from "./veoPitch";

/** Spec 1750. Whole-pitch tracks linked to people in the match video, three samples a second, and the shirts read on
 *  those people themselves. */
const person = (id: number, from: number, follows: (number | null)[]): PitchPerson => ({ id, samples: follows.map((follow, i) => ({ t: (from + i) / 3, x: 0, y: 0, vx: 0, vy: 0, follow, lab: null })) });
const run = (n: number, follow: number | null) => new Array<number | null>(n).fill(follow);
const TAGS = new Map([["4", 2], ["7", 3], ["17", 4]]);
const seen = (player: string): TagSeen | null => TAGS.has(player) ? { player, tag: TAGS.get(player)!, sure: true, how: "read" } : null;
/** Track 7 is that player for sure, 99 is somebody of theirs, 50 one of ours with no number. */
const tag = (track: number) => track === 7 ? seen("7") : null;
const film = (reads: Record<number, [number, string][]>): Film => ({ reads: new Map(Object.entries(reads).map(([k, v]) => [Number(k), v])), tagOf: seen });
const shown = (people: PitchPerson[], reads?: Record<number, [number, string][]>) => followNumbers(people, tag, track => track !== 99, reads && film(reads));

describe("numbers on the match video, from the shirts read on its own people", () => {
  const wandering = [person(7, 0, run(9, 1)), person(99, 9, run(30, 1))];
  it("keeps the number on a person in view while the link wanders to tracks that are not ours", () => {
    const at = shown(wandering, { 1: [[1, "7"], [6, "7"], [12, "7"]] });
    for (const t of [1, 4, 8, 11, 12.9]) expect(at(t).get(1)?.player).toBe("7");
    // Negative control: without their own shirt the link's word stands, as before.
    expect(shown(wandering)(8).get(1)).toBeUndefined();
  });
  it("numbers a person from their own shirt where no link names them", () => {
    const at = shown([person(50, 0, run(30, 1))], { 1: [[2, "4"], [5, "4"], [8, "4"]] });
    expect(at(5).get(1)).toEqual({ player: "4", tag: 2, sure: true, how: "read" });
    expect(at(0.3).get(1)?.player).toBe("4"); expect(at(9.6).get(1)?.player).toBe("4");
  });
  it("is sure of somebody whose own shirt was read, from the first sight of them to the last", () => {
    const at = shown([person(50, 0, run(30, 1))], { 1: [[2, "4"], [5, "4"], [8, "4"]] });
    for (const t of [0.3, 3.3, 9.6]) expect(at(t).get(1)?.sure).toBe(true);
    // Negative control: a number carried from a link, with no shirt read on the person, is sure only between two sure sightings.
    const linked = shown([person(7, 0, run(9, 1)), person(50, 9, run(9, 1))]);
    expect(linked(2).get(1)?.sure).toBe(true); expect(linked(4).get(1)?.sure).toBe(false);
  });
  it("does not number somebody on one reading alone", () => {
    expect(shown([person(99, 0, run(30, 1))], { 1: [[2, "4"]] })(2).get(1)).toBeUndefined();
  });
  it("gives a number to the person whose own shirt was read, over one who has it by a link", () => {
    const at = shown([person(7, 0, run(30, 1)), person(50, 0, run(30, 2))], { 2: [[1, "7"], [3, "7"], [5, "7"], [7, "7"]] });
    expect([...at(4)].map(([who, t]) => [who, t.player])).toEqual([[2, "7"]]);
  });
  it("gives a number two people were read as to the one read as it more often", () => {
    // Person 1 was read as 7 twice, one of them at this very moment; person 2 six times, either side of it.
    const at = shown([person(50, 0, run(30, 1)), person(51, 0, run(30, 2))], { 1: [[4, "7"], [5, "7"]], 2: [[1, "7"], [2, "7"], [3, "7"], [7, "7"], [8, "7"], [9, "7"]] });
    expect([...at(5)].map(([who, t]) => [who, t.player])).toEqual([[2, "7"]]);
  });
  it("gives a number to the person being read as it then, not to one read as it more often a minute away", () => {
    // Spec 1810. Person 1 is in view for a minute and was read as 7 eight times near the end of it; person 2 was read as 7
    // three times around second 5, with nobody else being read as 7 within fifty seconds.
    const late: [number, string][] = [50, 51, 52, 53, 54, 55, 56, 57].map(t => [t, "7"]);
    const at = shown([person(50, 0, run(180, 1)), person(51, 0, run(60, 2))], { 1: late, 2: [[4, "7"], [5, "7"], [6, "7"]] });
    expect([...at(5)].map(([who, t]) => [who, t.player])).toEqual([[2, "7"]]);
    // Negative control: where person 1 is the one being read, person 1 has it.
    expect([...at(54)].map(([who, t]) => [who, t.player])).toEqual([[1, "7"]]);
  });
  it("goes by a person's own shirt for as long as they are in view, whatever a link says, when their readings agree", () => {
    // Spec 1810. Linked to the track that is 7 for twelve seconds, then read as 4 four times: one person, one shirt.
    const linked = [person(7, 0, run(36, 1)), person(50, 36, run(54, 1))];
    const at = shown(linked, { 1: [[20, "4"], [21, "4"], [22, "4"], [23, "4"]] });
    for (const t of [1, 6, 11, 15, 22, 29]) expect(at(t).get(1)?.player).toBe("4");
    // Negative control: readings that do not agree leave the link its say.
    const mixed = shown(linked, { 1: [[20, "4"], [21, "17"], [22, "4"]] });
    expect(mixed(3).get(1)?.player).toBe("7");
    // Negative control: so do two readings, however alike.
    expect(shown(linked, { 1: [[20, "4"], [21, "4"]] })(3).get(1)?.player).toBe("7");
  });
  it("takes 7 and 17 read on one person for 17: a second digit is lost more often than seen where there is none", () => {
    const at = shown([person(50, 0, run(30, 1))], { 1: [[1, "7"], [2, "17"], [3, "7"], [4, "17"], [5, "7"]] });
    for (const t of [1, 3, 5, 9]) expect(at(t).get(1)?.player).toBe("17");
    // Negative control: one 17 among many 7s is a misreading.
    const sevens = shown([person(50, 0, run(30, 1))], { 1: [[1, "7"], [2, "7"], [3, "7"], [4, "7"], [5, "7"], [6, "7"], [7, "7"], [8, "7"], [9, "17"]] });
    expect(sevens(3).get(1)?.player).toBe("7");
  });
});

describe("what the players run kept of the match video's shirts", () => {
  const doc = { windows: [{ job_id: "a" }, { job_id: "b" }], film: [{ w: 0, fields: ["follow", "t", "number", "p"], reads: [[5, 1, 7, 0.9], [5, 1.33, 23, 0.9], [6, 2, 4, 0.7]] }] } as unknown as SquadTracks;
  it("gives each person their readings of our players", () => {
    const f = filmOf(doc, "a", TAGS)!;
    expect([...f.reads]).toEqual([[5, [[1, "7"]]], [6, [[2, "4"]]]]);
    expect(f.tagOf("7")).toEqual({ player: "7", tag: 3, sure: true, how: "read" }); expect(f.tagOf("23")).toBeNull();
  });
  it("has nothing for a part that was not read that way", () => {
    expect(filmOf(doc, "b", TAGS)).toBeUndefined(); expect(filmOf({ windows: [{ job_id: "a" }] } as unknown as SquadTracks, "a", TAGS)).toBeUndefined();
  });
});
