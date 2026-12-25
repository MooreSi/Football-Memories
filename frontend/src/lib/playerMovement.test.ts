import { expect, it } from "vitest";
import type { PitchPerson } from "../components/videoLab/veoPitch";
import { matchMovement, type MovementPart } from "./playerMovement";

/* Spec 1630: how far and where, from the moments the app is sure of. Synthetic tracks, three samples a second. */
const run = (at: (t: number) => [number, number], to = 60, id = 1): PitchPerson => ({ id, samples: Array.from({ length: to * 3 + 1 }, (_, i) => { const t = i / 3, [x, y] = at(t); return { t, x, y, vx: 0, vy: 0, follow: null, lab: null }; }) });
const part = (people: PitchPerson[], over: Partial<MovementPart> = {}): MovementPart => ({ job: "a", people, size: { length_m: 60, width_m: 40 }, counts: () => true, ...over });
const always = (player: string) => () => ({ player, sure: true });
const only = (p: MovementPart, player = "4") => matchMovement([p], always(player)).get(player)!;

it("measures distance over the time followed", () => {
  const m = only(part([run(t => [10 + t * 0.5, 20])]));
  expect(m.seconds).toBeCloseTo(60, 0);
  expect(m.distance_m).toBeGreaterThan(28); expect(m.distance_m).toBeLessThan(31);
});
it("does not count shaking on the spot as running", () => {
  const m = only(part([run(t => [10 + (Math.round(t * 3) % 2 ? 0.3 : -0.3), 20])]));
  expect(m.distance_m).toBeLessThan(8); // sample by sample it would be 108 m
});
it("takes a jump to somebody else for no distance", () => {
  const m = only(part([run(t => [t < 30 ? 10 : 50, 20])]));
  expect(m.distance_m).toBeLessThan(5);
});
it("leaves out moments it is not sure of and those the part does not count", () => {
  const unsure = matchMovement([part([run(() => [10, 20])])], (_, __, t) => ({ player: "4", sure: t < 30 })).get("4")!;
  expect(unsure.seconds).toBeCloseTo(30, 0);
  expect(only(part([run(() => [10, 20])], { counts: t => t < 15 })).seconds).toBeCloseTo(15, 0);
});
it("turns each part so that we attack to the right, by where our goalkeeper stands", () => {
  const who = (_: string, track: number) => ({ player: track === 9 ? "gk" : "4", sure: true });
  const left = part([run(() => [2, 20], 60, 9), run(() => [45, 10])]), right = part([run(() => [58, 20], 60, 9), run(() => [15, 30])], { job: "b" });
  const m = matchMovement([left, right], who).get("4")!;
  expect(m.at![0]).toBeCloseTo(0.75, 2); expect(m.at![1]).toBeCloseTo(0.25, 2);
  expect(m.heat!.filter(v => v > 0)).toHaveLength(1);
});
it("draws no map for a part whose direction it cannot tell", () => {
  expect(only(part([run(() => [45, 10])])).at).toBeNull();
});
