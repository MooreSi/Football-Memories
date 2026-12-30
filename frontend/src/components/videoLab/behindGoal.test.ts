import { describe, expect, it } from "vitest";
import { behindGoal, crowdBehind } from "./behindGoal";
import type { KitPrototype, TeamTimeline } from "./kits";
import { officialsTimeline, officialsView, pitchOfficials } from "./officials";
import type { PitchPerson } from "./veoPitch";

const SIZE = { length_m: 68, width_m: 39 };
/** Somebody at (x, y) of the pitch from `from` to `to`, three looks a second. */
const stands = (id: number, x: number, y: number, from: number, to: number): PitchPerson => ({ id, samples: Array.from({ length: Math.round((to - from) * 3) + 1 }, (_, k) => ({ t: from + k / 3, x, y, vx: 0, vy: 0, follow: id, lab: null })) });
const own = { team: "own", role: "player", source: "kit", confidence: .9 } as const;
const inner: TeamTimeline = { at: () => ({ ...own }), tracks: new Map() };

describe("behindGoal (spec 2300)", () => {
  it("finds whoever stays behind either goal line, for as long as they are there", () => {
    const [a, b] = behindGoal([stands(1, 71, 30, 10, 20), stands(2, -2, 20, 0, 8)], SIZE);
    expect(a).toEqual({ stretch: 0, from: 10, to: 20 });
    expect(b.stretch).toBe(1);
    expect(b.to).toBeCloseTo(8);
  });
  it("leaves out a moment behind it, the line itself, and whoever takes a corner", () => {
    expect(behindGoal([stands(1, 71, 20, 0, 5), stands(2, 68.8, 20, 0, 30), stands(3, 70, 3, 0, 38), stands(4, -3, 37, 0, 38)], SIZE)).toEqual([]);
  });
  it("counts the time from where he left the pitch, not from when he was first seen", () => {
    const p = stands(1, 40, 20, 0, 10), q = stands(1, 71, 20, 10.4, 20.4);
    expect(behindGoal([{ samples: [...p.samples, ...q.samples] }], SIZE)).toEqual([{ stretch: 0, from: 10.4, to: expect.closeTo(20.4, 5) }]);
  });
  it("takes our ring from him while he is there, on the video and on the pitch, and gives it back", () => {
    const p = stands(1, 71, 30, 0, 10), q = stands(1, 50, 20, 10.4, 30), people = [{ id: 1, samples: [...p.samples, ...q.samples] }, stands(2, 30, 20, 0, 30)];
    const found = pitchOfficials(people, SIZE, [] as KitPrototype[], []), said = officialsTimeline(inner, t => t, people, found, new Set());
    expect(said.at(1, 5)?.role).toBe("other");
    expect(said.at(1, 20)).toEqual(own);
    expect(said.at(2, 5)).toEqual(own);
    const seen = officialsView(found);
    expect(seen(1, 5, { info: { ...own }, basis: "kit" }).info?.role).toBe("other");
    expect(seen(1, 20, { info: { ...own }, basis: "kit" }).info).toEqual(own);
  });
  it("keeps your own label", () => {
    const people = [stands(1, 71, 30, 0, 10)], found = pitchOfficials(people, SIZE, [], []);
    expect(officialsTimeline(inner, t => t, people, found, new Set([1])).at(1, 5)).toEqual(own);
  });
});

describe("crowdBehind (spec 2340)", () => {
  /** Two people who stay, and one place the tracker keeps giving a new name to. */
  const waiting = [stands(1, 70, 18, 0, 4), stands(2, 70, 20, 0, 4), stands(3, 70, 22, 0, 4), stands(4, 70, 18, 4.3, 9), stands(5, 70, 20, 4.3, 9), stands(6, 70, 22, 4.3, 9), stands(7, 70, 18, 9.3, 14), stands(8, 70, 20, 9.3, 14), stands(9, 70, 22, 9.3, 14)];
  const all = () => true;
  it("takes everybody in a crowd that waits there, though the tracker renames them all", () => {
    expect(behindGoal(waiting, SIZE)).toEqual([]);
    const found = crowdBehind(waiting, SIZE, all);
    expect(found.map(f => f.stretch).sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(found.find(f => f.stretch === 4)).toEqual({ stretch: 4, from: expect.closeTo(4.3, 5), to: expect.closeTo(8.97, 1) });
  });
  it("leaves out one of ours waiting there with people at the fence who are not in a shirt", () => {
    expect(crowdBehind(waiting, SIZE, i => i % 3 === 0)).toEqual([]);
  });
  it("leaves out two, a crowd that is soon gone, one at each goal, and the corners", () => {
    expect(crowdBehind(waiting.filter((_, i) => i % 3 < 2), SIZE, all)).toEqual([]);
    // Ours and theirs at a corner, their feet hidden and so placed behind the line, for six seconds at Wolves.
    expect(crowdBehind(waiting.slice(0, 6), SIZE, all)).toEqual([]);
    expect(crowdBehind([stands(1, 70, 18, 0, 14), stands(2, -2, 18, 0, 14), stands(3, 70, 30, 0, 14)], SIZE, all)).toEqual([]);
    expect(crowdBehind([stands(1, 70, 2, 0, 14), stands(2, 70, 3, 0, 14), stands(3, 70, 4, 0, 14)], SIZE, all)).toEqual([]);
  });
  it("leaves out whoever is on the pitch in front of them", () => {
    expect(crowdBehind([...waiting, stands(10, 66, 20, 0, 14)], SIZE, all).some(f => f.stretch === 9)).toBe(false);
  });
  it("takes our ring from them", () => {
    const found = pitchOfficials(waiting, SIZE, [], []), said = officialsTimeline(inner, t => t, waiting, found, new Set());
    for (const [id, t] of [[1, 2], [5, 6]]) expect(said.at(id, t)?.role).toBe("other");
  });
});
