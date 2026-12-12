import { describe, expect, it } from "vitest";
import { keeperView, pitchKeepers } from "./keepers";
import type { KitPrototype } from "./kits";
import type { Assignment, TrackLabel } from "./labTypes";
import type { PitchPerson } from "./veoPitch";

/* App spec 1260: at most two goalkeepers, one at each goal, found by where they stand. Same cases
 * as the worker's tests/test_match_keepers.py. Pitch 60 x 40 m, samples three a second. */
const SIZE = { length_m: 60, width_m: 40 };
const RED = [50, 60, 40], BLUE = [40, 10, -50], GREEN = [60, -50, 40], PINK = [65, 55, -5];
const KITS: KitPrototype[] = [{ team: "own", role: "player", lab: RED, examples: 10 }, { team: "opponent", role: "player", lab: BLUE, examples: 10 }];

let seed = 1;
const noise = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647 - 0.5); };
function person(id: number, points: [number, number][], lab: number[], start = 0, follow: (n: number) => number | null = () => null): PitchPerson {
  return { id, samples: points.map(([x, y], n) => ({ t: start + n / 3, x, y, vx: 0, vy: 0, follow: follow(n), lab })) };
}
const still = (id: number, x: number, y: number, seconds: number, lab: number[], start = 0, follow?: (n: number) => number | null) =>
  person(id, Array.from({ length: Math.round(seconds * 3) }, () => [x + noise(), y + noise()] as [number, number]), lab, start, follow);
const roam = (id: number, x0: number, x1: number, seconds: number, lab: number[], y = 20) =>
  person(id, Array.from({ length: Math.round(seconds * 3) }, (_, k, ) => { const n = Math.round(seconds * 3); const f = 0.5 - 0.5 * Math.cos(6 * Math.PI * k / (n - 1)); return [x0 + (x1 - x0) * f, y] as [number, number]; }), lab);
const outfield = (lab: number[], at: number, first: number) => [0, 1, 2].map(i => roam(first + i, at - 8, at + 8, 60, lab, 10 + 8 * i));
const outAndBack = (id: number, seconds: number, lab: number[], atX = 3, outX = 20) =>
  person(id, Array.from({ length: Math.round(seconds * 3) }, (_, k) => [(k % 50) < 10 ? outX : atX + (k % 5) * 0.4, 20 + (k % 7) - 3] as [number, number]), lab);
const ids = (m: Map<number, unknown>) => [...m.keys()].sort((a, b) => a - b);

describe("pitchKeepers", () => {
  it("finds the keeper at each goal and not the outfield players", () => {
    const found = pitchKeepers([still(1, 2, 20, 60, GREEN), still(2, 58, 19, 60, PINK), ...outfield(RED, 22, 100), ...outfield(BLUE, 38, 200)], SIZE, KITS, []);
    expect(ids(found)).toEqual([1, 2]);
    expect(found.get(1)!.end).toBe("low");
    expect(found.get(2)!.end).toBe("high");
  });
  it("keeps a keeper who sometimes runs out", () => {
    expect(ids(pitchKeepers([outAndBack(1, 90, GREEN), ...outfield(RED, 25, 100), ...outfield(BLUE, 35, 200)], SIZE, KITS, []))).toEqual([1]);
  });
  it("does not make a keeper of someone mostly out of the area, a defender in team kit, a short track, or someone behind the goal", () => {
    expect(pitchKeepers([roam(1, 1, 40, 90, GREEN)], SIZE, KITS, []).size).toBe(0);
    expect(pitchKeepers([still(1, 4, 18, 60, RED), ...outfield(BLUE, 30, 200)], SIZE, KITS, []).size).toBe(0);
    expect(pitchKeepers([still(1, 2, 20, 10, GREEN)], SIZE, KITS, []).size).toBe(0);
    expect(pitchKeepers([still(1, -2, 20, 60, GREEN), still(2, 3, 2, 60, GREEN)], SIZE, KITS, []).size).toBe(0);
  });
  it("never has more than one keeper at a goal at a time", () => {
    const low = [1, 2, 3, 4].map(k => still(k, 1 + k * 0.7, 15 + k, 60, k % 2 ? GREEN : PINK));
    const high = [11, 12, 13].map(k => still(k, 59 - (k - 10) * 0.7, 15 + k - 10, 60, PINK));
    const ends = [...pitchKeepers([...low, ...high], SIZE, KITS, []).values()].map(k => k.end);
    expect(ends.filter(e => e === "low").length).toBe(1);
    expect(ends.filter(e => e === "high").length).toBe(1);
  });
  it("keeps the pieces of a keeper the tracker split, in the keeper's colour only", () => {
    const found = pitchKeepers([still(1, 2, 20, 40, GREEN), still(2, 2.5, 21, 5, GREEN, 41), still(3, 2, 19, 40, GREEN, 47), still(4, 3, 20, 5, RED, 88)], SIZE, KITS, []);
    expect(ids(found)).toEqual([1, 2, 3]);
  });
  it("gives each keeper the team that defends that goal, or none when it is not clear", () => {
    const found = pitchKeepers([still(1, 2, 20, 60, GREEN), still(2, 58, 20, 60, PINK), ...outfield(RED, 22, 100), ...outfield(BLUE, 36, 200)], SIZE, KITS, []);
    expect(found.get(1)!.team).toBe("own");
    expect(found.get(2)!.team).toBe("opponent");
    const level = pitchKeepers([still(1, 2, 20, 60, GREEN), ...outfield(RED, 30, 100), ...outfield(BLUE, 30, 200)], SIZE, KITS, []);
    expect(level.get(1)!.team).toBeNull();
  });
  it("lets your keeper label win, give the team, and name the other goal's keeper", () => {
    const labels: TrackLabel[] = [{ track_id: 77, team: "own", role: "goalkeeper" }];
    const found = pitchKeepers([still(1, 2, 20, 60, GREEN, 0, () => 77), still(2, 58, 20, 60, PINK)], SIZE, KITS, labels);
    expect(found.get(1)!.team).toBe("own");
    expect(found.get(2)!.team).toBe("opponent");
  });
  it("does not let a label reached through a stray link make a second keeper of that team", () => {
    const labels: TrackLabel[] = [{ track_id: 77, team: "own", role: "goalkeeper" }];
    const found = pitchKeepers([still(1, 2, 20, 60, GREEN, 0, () => 77), still(2, 58, 20, 60, PINK, 0, n => (n === 5 ? 77 : 90))], SIZE, KITS, labels);
    expect(found.get(2)!.team).toBe("opponent");
  });
  it("takes your player label over position only when it covers most of the track", () => {
    const labels: TrackLabel[] = [{ track_id: 88, team: "own", role: "player" }];
    expect(pitchKeepers([still(1, 2, 20, 60, GREEN, 0, () => 88)], SIZE, KITS, labels).size).toBe(0);
    expect(ids(pitchKeepers([still(1, 2, 20, 60, GREEN, 0, n => (n < 30 ? 88 : 90))], SIZE, KITS, labels))).toEqual([1]);
  });
  it("finds the keeper of a smaller game inside the painted pitch as the rearmost, but not a roaming last defender", () => {
    const inset = pitchKeepers([still(1, 15, 20, 60, GREEN), ...outfield(RED, 30, 100), ...outfield(BLUE, 40, 200)], SIZE, KITS, []);
    expect(ids(inset)).toEqual([1]);
    expect(pitchKeepers([roam(1, 10, 28, 60, GREEN), ...outfield(RED, 34, 100), ...outfield(BLUE, 44, 200)], SIZE, KITS, []).size).toBe(0);
  });
});

describe("keeperView", () => {
  const found = pitchKeepers([still(1, 2, 20, 60, GREEN), still(2, 58, 20, 60, PINK), ...outfield(RED, 22, 100), ...outfield(BLUE, 36, 200)], SIZE, KITS, []);
  const people = [still(1, 2, 20, 60, GREEN), still(2, 58, 20, 60, PINK), still(3, 30, 20, 60, GREEN)];
  const view = keeperView(found, people);
  const byKit: Assignment = { team: "own", role: "player", source: "kit", confidence: 0.5 };
  it("shows a keeper as the goalkeeper of the team defending that goal, whatever the kit said", () => {
    expect(view(1, 10, { info: byKit, basis: "kit" })).toEqual({ info: { team: "own", role: "goalkeeper", source: "model", confidence: 0.8 }, basis: "keeper" });
    expect(view(2, 10, { basis: null }).info).toMatchObject({ team: "opponent", role: "goalkeeper" });
  });
  it("keeps your own label", () => {
    const yours: Assignment = { team: "own", role: "player", source: "you", confidence: 1 };
    expect(view(1, 10, { info: yours, basis: "follow" })).toEqual({ info: yours, basis: "follow" });
  });
  it("shows no third keeper while both goals have one, and leaves outfield players alone", () => {
    const lookAlike: Assignment = { team: "own", role: "goalkeeper", source: "similar", confidence: 0.6 };
    expect(view(3, 10, { info: lookAlike, basis: "follow" })).toEqual({ basis: null });
    expect(view(3, 10, { info: byKit, basis: "kit" })).toEqual({ info: byKit, basis: "kit" });
    expect(view(3, 70, { info: lookAlike, basis: "follow" })).toEqual({ info: lookAlike, basis: "follow" }); // no keeper on the pitch then
  });
});
