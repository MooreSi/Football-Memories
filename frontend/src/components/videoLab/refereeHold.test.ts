import { describe, expect, it } from "vitest";
import type { KitPrototype } from "./kits";
import { holdReferee, type Official, officialsTimeline, pitchOfficials } from "./officials";
import { heldReferee } from "./refereeHold";
import type { PitchPerson } from "./veoPitch";

/* App spec 2190: the referee keeps his ring through a moment the weights were unsure of him. Synthetic, three looks a second. */
const BLACK = [15, 0, 0], RED = [50, 60, 40];
const walk = (id: number, follow: number | null, from: number, to: number, lab: number[] | ((t: number) => number[]) = BLACK, y = 20): PitchPerson =>
  ({ id, samples: Array.from({ length: Math.round((to - from) * 3) + 1 }, (_, n) => { const t = from + n / 3; return { t, x: 30 + n % 5, y, vx: 0, vy: 0, follow, lab: typeof lab === "function" ? lab(t) : lab }; }) });
const him = (from: number, to: number): Official => ({ role: "referee", team: null, from, to });
const roleAt = (found: Map<number, Official[]>, id: number, t: number) => found.get(id)?.find(o => o.from <= t && t <= o.to)?.role ?? null;

describe("heldReferee", () => {
  it("fills the gap between two stretches of the same person", () => {
    const found = heldReferee([walk(3, 7, 0, 30)], new Map([[3, [him(0, 10), him(16, 30)]]]));
    for (const t of [5, 11, 13, 15, 20]) expect(roleAt(found, 3, t)).toBe("referee");
  });
  it("follows him onto another whole-pitch track, and not for the rest of the match", () => {
    const found = heldReferee([walk(3, 7, 0, 10), walk(4, 7, 10.5, 40)], new Map([[3, [him(0, 10)]]]));
    expect(roleAt(found, 4, 12)).toBe("referee");
    expect(roleAt(found, 4, 25)).toBeNull();
  });
  it("overrules 'not playing' for him, and leaves the rest of that stretch alone", () => {
    const found = heldReferee([walk(3, 7, 0, 60)], new Map([[3, [him(0, 10), { role: "other", team: null, from: 10.1, to: 60 }]]]));
    expect(roleAt(found, 3, 12)).toBe("referee");
    expect(roleAt(found, 3, 40)).toBe("other");
  });
  it("is not stopped by a stretch of his own that was not seen at that look", () => {
    // Easington: one look in four was on a second whole-pitch track, inside the first one's stretch.
    const one = walk(3, 7, 0, 20), other: PitchPerson = { id: 4, samples: [one.samples[36]] };
    one.samples.splice(36, 1);
    expect(roleAt(heldReferee([one, other], new Map([[3, [him(0, 20)]]])), 4, 12)).toBe("referee");
  });
  it("does not last beyond five seconds without him", () => {
    const found = heldReferee([walk(3, 7, 0, 30)], new Map([[3, [him(0, 10)]]]));
    expect(roleAt(found, 3, 14.5)).toBe("referee");
    expect(roleAt(found, 3, 16)).toBeNull();
  });
  it("does not trust a few looks: a coach was called the referee for a second or two", () => {
    expect(roleAt(heldReferee([walk(3, 7, 0, 20)], new Map([[3, [him(0, 1.5)]]])), 3, 4)).toBeNull();
  });
  it("lets go when the label passes to somebody in other colours", () => {
    expect(roleAt(heldReferee([walk(3, 7, 0, 20, t => (t < 10.1 ? BLACK : RED))], new Map([[3, [him(0, 10)]]])), 3, 12)).toBeNull();
  });
  it("never makes a second referee, nor one of a goalkeeper", () => {
    const two = heldReferee([walk(3, 7, 0, 20), walk(9, 8, 0, 20, BLACK, 12)], new Map([[3, [him(0, 10)]], [9, [him(10.2, 20)]]]));
    expect(roleAt(two, 3, 12)).toBeNull();
    expect(roleAt(two, 9, 8)).toBeNull();
    const keeper = heldReferee([walk(3, 7, 0, 20)], new Map([[3, [him(0, 10), { role: "goalkeeper", team: "own", from: 10.1, to: 20 } as Official]]]));
    expect(keeper.get(3)!.filter(o => o.from <= 12 && 12 <= o.to).map(o => o.role)).toEqual(["goalkeeper"]);
  });
  it("does not ring the man beside him", () => {
    const beside = heldReferee([walk(3, 7, 0, 20), walk(9, 8, 0, 20, BLACK, 21.5)], new Map([[3, [him(0, 20)]], [9, [him(5, 8.5)]]]));
    expect(roleAt(beside, 9, 11)).toBeNull();
  });
  it("gives nobody a ring who was never followed on the match video", () => {
    expect(roleAt(heldReferee([walk(3, null, 0, 20)], new Map([[3, [him(0, 10)]]])), 3, 12)).toBeNull();
  });
});

describe("the referee held on the page (spec 2190)", () => {
  const people = [walk(3, 7, 0, 30)], kits: KitPrototype[] = [], size = { length_m: 60, width_m: 40 };
  const none = { at: () => undefined, tracks: new Map() } as unknown as Parameters<typeof officialsTimeline>[0];
  const at = (found: Map<number, Official[]>, t: number) => officialsTimeline(none, k => k, people, found, new Set()).at(7, t)?.role ?? null;
  it("keeps his ring through an unsure moment once the weights have judged", () => {
    const weights = pitchOfficials(people, size, kits, [], () => [{ stretch: 0, from: 0, to: 10, score: 3 }, { stretch: 0, from: 17, to: 30, score: 3 }]);
    expect(at(weights, 13)).toBeNull();
    expect(at(holdReferee(people, weights), 13)).toBe("referee");
  });
  it("never takes the ring of one of ours", () => {
    const ours = { at: () => ({ team: "own", role: "player", source: "kit", confidence: .7 }), tracks: new Map() } as unknown as Parameters<typeof officialsTimeline>[0];
    const weights = pitchOfficials(people, size, kits, [], () => [{ stretch: 0, from: 0, to: 10, score: 3 }]), page = officialsTimeline(ours, k => k, people, holdReferee(people, weights), new Set());
    expect(page.at(7, 5)?.role).toBe("referee");
    expect(page.at(7, 12)?.team).toBe("own");
  });
  it("leaves the position rule's answer as it was", () => {
    const rule = new Map([[3, [him(0, 10)]]]);
    expect(holdReferee(people, rule)).toBe(rule);
  });
});
