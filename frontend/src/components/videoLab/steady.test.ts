import { describe, expect, it } from "vitest";
import { steady } from "./steady";
import { linkedNow, type PitchPerson } from "./veoPitch";

/** One person a third of a second apart: [x in metres, follow-cam person]. View pixels are ten a metre. */
const person = (id: number, rows: [number, number | null][], step = 1 / 3): PitchPerson => ({ id, samples: rows.map(([x, follow], i) => ({ t: i * step, x, y: 20, vx: x * 10, vy: 200, follow, lab: null })) });
const follows = (p: PitchPerson) => p.samples.map(s => s.follow);
/** Person 4 in the follow-cam's picture throughout. */
const four = Array.from({ length: 6 }, (_, i) => ({ track_id: 4, time_s: i / 3, team_id: null, role: "player" }));

describe("a number stays on its own player (spec 1610)", () => {
  it("brings a track that jumped to somebody else back to its own person and place", () => {
    const [ours] = steady([person(1, [[10, 4], [11, 4], [19, 8], [13, 4], [14, 4]])], four);
    expect(follows(ours)).toEqual([4, 4, 4, 4, 4]);
    expect(ours.samples[2].x).toBeCloseTo(12); expect(ours.samples[2].vx).toBeCloseTo(120);
  });

  it("does the same for a slip of two samples, not three", () => {
    expect(follows(steady([person(1, [[10, 4], [19, 8], [19, 8], [13, 4]])], four)[0])).toEqual([4, 4, 4, 4]);
    expect(follows(steady([person(1, [[10, 4], [19, 8], [19, 8], [19, 8], [14, 4]])], four)[0])).toEqual([4, 8, 8, 8, 4]);
  });

  it("keeps the person through a moment linked to nobody, unless another track holds them", () => {
    expect(follows(steady([person(1, [[10, 4], [11, null], [12, 4]])])[0])).toEqual([4, 4, 4]);
    expect(follows(steady([person(1, [[10, 4], [11, null], [12, 4]]), person(2, [[30, 5], [30, 4], [30, 6]])])[0])).toEqual([4, null, 4]);
  });

  it("takes the person off whoever held them while the track had jumped, so a number is never on two people", () => {
    const people = steady([person(2, [[19, 8], [11, 4], [19, 9]]), person(1, [[10, 4], [19, 8], [12, 4]])]);
    expect(follows(people[1])).toEqual([4, 4, 4]);
    expect(linkedNow(people, 1 / 3).get(4)).toBe(1);
    expect(people[0].samples[1].follow).toBeNull();
  });

  it("puts two people who swapped for a moment both back", () => {
    const people = steady([person(1, [[10, 4], [19, 8], [12, 4]]), person(2, [[19, 8], [11, 4], [19, 8]])]);
    expect(people.map(follows)).toEqual([[4, 4, 4], [8, 8, 8]]);
  });

  it("shows no number, rather than two, where the person is steadily somebody else's", () => {
    const people = steady([person(1, [[10, 4], [19, 8], [12, 4]]), person(2, [[13, 5], [13, 4], [13, 4]])]);
    expect(people.map(follows)).toEqual([[4, null, 4], [5, 4, 4]]);
  });

  it("keeps today's link when nobody holds the person, unless they are still in the picture", () => {
    const seen = [{ track_id: 4, time_s: 0.333, team_id: null, role: "player" }], step = 0.333;
    const jump = [person(1, [[10, 4], [19, 8], [12, 4]], step)], still = [person(1, [[10, 4], [11, 8], [12, 4]], step)];
    expect([jump, still].map(p => follows(steady(p)[0]))).toEqual([[4, 8, 4], [4, 8, 4]]);
    expect([jump, still].map(p => follows(steady(p, seen)[0]))).toEqual([[4, 4, 4], [4, 4, 4]]);
  });

  it("without a jump, leaves a person another track holds with them", () => {
    expect(follows(steady([person(1, [[10, 4], [11, 8], [12, 4]]), person(2, [[13, 9], [13, 4], [13, 7]])])[0])).toEqual([4, 8, 4]);
  });

  it("leaves a real change of person, a long gap and an honest run alone", () => {
    expect(follows(steady([person(1, [[10, 4], [11, 4], [12, 8], [13, 8]])])[0])).toEqual([4, 4, 8, 8]);
    expect(follows(steady([person(1, [[10, 4], [19, 8], [12, 4]], 1)], four)[0])).toEqual([4, 8, 4]);
    const run = [person(1, [[10, 4], [12.5, 4], [15, 4], [17.5, 4]])];
    expect(steady(run)).toEqual(run);
  });

  it("does not change what it was given", () => {
    const given = [person(1, [[10, 4], [19, 8], [12, 4]])], copy = structuredClone(given);
    steady(given); expect(given).toEqual(copy);
  });
});
