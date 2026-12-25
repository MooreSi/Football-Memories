import { describe, expect, it } from "vitest";
import { linkedNear, linkedNow, type PitchPerson } from "./veoPitch";

const person = (id: number, links: (number | null)[]): PitchPerson => ({ id, samples: links.map((follow, i) => ({ t: i / 3, x: 10, y: 10, vx: 0, vy: 0, follow, lab: null })) });

describe("linkedNear (app spec 1690)", () => {
  it("finds who a follow-cam person is when their link blinks at that very moment", () => {
    const people = [person(1, [4, 4, null, null, 4]), person(2, [5, 5, 5, 5, 5])];
    expect(linkedNow(people, 0.7).get(4)).toBeUndefined();
    expect(linkedNear(people, 4, 0.7)).toEqual({ track: 1, t: 1 / 3 });
  });
  it("takes the link nearest in time when the person moved to another track", () => {
    expect(linkedNear([person(1, [4, null, null, null]), person(2, [null, null, null, 4])], 4, 0.8)).toEqual({ track: 2, t: 1 });
  });
  it("says nobody when the link is more than a second away, or somebody else's", () => {
    const people = [person(1, [4, null, null, null, null, null, 9])];
    expect(linkedNear(people, 4, 1.7)).toBeNull();
    expect(linkedNear(people, 7, 0)).toBeNull();
  });
});
