import { describe, expect, it } from "vitest";
import { behindGoal } from "./behindGoal";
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
