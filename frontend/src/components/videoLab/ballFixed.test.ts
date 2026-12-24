import { describe, expect, it } from "vitest";
import type { BallChains } from "./ballChains";
import { dropFixed, veoDirection, type Direction } from "./ballFixed";
import type { VeoGeometry } from "./veoPitch";

const STEP = 1 / 7.5;
/** A still camera: a picture fraction is a direction 2,000 view pixels wide, always in view. */
const still: Direction = { at: (_t, u, v) => [u * 2000, v * 1000], sees: () => true };
function chain(id: number, t0: number, n: number, at: (i: number) => [number, number], score = 0.7) {
  return { id, shot: 0, zoom: Array.from({ length: n }, (_, i) => 1 + i / 1000), points: Array.from({ length: n }, (_, i) => { const [x, y] = at(i); return [t0 + i * STEP, x, y, .01, .01, score, x, y]; }) };
}
const doc = (...chains: BallChains["chains"]): BallChains => ({ version: 1, step_s: STEP, chains });
/** A sign that shows a "ball" for 4 s in every 20 s over 400 s. */
const sign = (x = .5, y = .2) => Array.from({ length: 20 }, (_, k) => chain(100 + k, k * 20, 30, () => [x, y]));

describe("dropFixed", () => {
  it("drops a sign the camera keeps seeing, and leaves a rolling ball", () => {
    const roll = chain(1, 50, 30, i => [.1 + i * .01, .7]);
    expect(dropFixed(doc(roll, ...sign()), still).chains).toEqual([roll]);
  });
  it("keeps the ball's part of a chain that hops onto the sign, its zoom with it", () => {
    const hop = chain(1, 50, 30, i => i < 15 ? [.1 + i * .01, .7] : [.5, .2]);
    const [left] = dropFixed(doc(hop, ...sign()), still).chains;
    expect(left).toEqual({ ...hop, points: hop.points.slice(0, 15), zoom: hop.zoom.slice(0, 15) });
  });
  it("keeps a ball rolling past the sign's spot", () => {
    const past = chain(1, 50, 30, i => [.35 + i * .01, .2]);
    expect(dropFixed(doc(past, ...sign()), still).chains[0]).toEqual(past);
  });
  it("keeps a ball that waits long for one set piece", () => {
    const wait = chain(1, 100, 225, () => [.5, .5]); // 30 s, all at one time
    expect(dropFixed(doc(wait), still).chains).toEqual([wait]);
  });
  it("keeps a spot seen a small share of the time it is in view", () => {
    const few = Array.from({ length: 11 }, (_, k) => chain(k, k * 60, 30, () => [.5, .5])); // about 22 to 33 slots of 330
    expect(dropFixed(doc(...few, chain(99, 3000, 10, i => [.1 + i * .02, .1])), still).chains).toHaveLength(12);
  });
  it("counts only the time the spot is in the picture", () => {
    const few = Array.from({ length: 11 }, (_, k) => chain(k, k * 60, 30, () => [.5, .5]));
    const looks: Direction = { ...still, sees: (_d, t) => t % 60 < 6 };
    expect(dropFixed(doc(...few, chain(99, 3000, 10, i => [.1 + i * .02, .1])), looks).chains.map(c => c.id)).toEqual([99]);
  });
  it("leaves sightings whose direction is not known", () => {
    const all = doc(...sign());
    expect(dropFixed(all, { ...still, at: () => null })).toEqual(all);
  });
});

describe("veoDirection", () => {
  // A camera 10 m up at the near side, level, turned by `turn`: its ground homography is built by
  // projecting pitch points, so the direction read back can be checked against the turn itself.
  const L = 60, W = 40, cam = [0, -10, -W / 2 - 5], focal = 1000;
  const ground = (turn: number) => {
    const c = Math.cos(turn), s = Math.sin(turn), k = 1; // picture width = 1 at distance 1
    // right = c*dx - s*dz, ahead = s*dx + c*dz, down = 10; u = .5 + k*right/ahead, v = .5 + k*down/ahead
    const ox = -(L / 2 + cam[0]), oz = -(W / 2 + cam[2]); // dx = x + ox, dz = y + oz
    const ahead = [s, c, s * ox + c * oz], right = [c, -s, c * ox - s * oz];
    return [0, 1, 2].map(i => .5 * ahead[i] + k * right[i]).concat([0, 1, 2].map(i => .5 * ahead[i] + (i === 2 ? 10 * k : 0)), ahead);
  };
  const geometry = { version: 1, pitch: { length_m: L, width_m: W }, first_frame: 0, frames: 2, fps: 1, follow: { width: 1920, height: 1080, ground: [ground(0), ground(.3)] },
    view: { width: 4096, height: 1120, pitch_lines: [], camera_m: cam, focal } } as VeoGeometry;
  const dir = veoDirection(geometry)!;
  it("gives a sign above the horizon one direction however the camera turns", () => {
    const [a, b] = dir.at(0, .5, .4)!;
    expect(a).toBeCloseTo(0, 6); expect(b).toBeCloseTo(Math.atan(-.1) * focal, 6); // above level
    // the same direction in the turned picture: ahead cos .3, right -sin .3, up .1
    const u = .5 - Math.tan(.3), v = .5 - .1 / Math.cos(.3), back = dir.at(1, u, v)!;
    expect(back[0]).toBeCloseTo(a, 6); expect(back[1]).toBeCloseTo(b, 6);
  });
  it("knows what is in the picture, above the horizon and behind the camera", () => {
    expect(dir.sees([0, -100], 0)).toBe(true);
    expect(dir.sees([0, 100], 0)).toBe(true);
    expect(dir.sees([Math.PI * focal, 100], 0)).toBe(false);
    expect(dir.sees([-.9 * focal, 0], 0)).toBe(false);
  });
  it("is off without Veo's camera", () => {
    expect(veoDirection({ ...geometry, view: { ...geometry.view, camera_m: undefined } })).toBeNull();
  });
});
