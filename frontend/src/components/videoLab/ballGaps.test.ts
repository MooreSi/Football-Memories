import { describe, expect, it } from "vitest";
import { chainBall, type BallChains, type BallPerson, type ChainContext } from "./ballChains";
import { seenOften, type Direction } from "./ballFixed";

const W = 1920, H = 1080, STEP = 1 / 7.5;
function chain(id: number, t0: number, n: number, at: (i: number) => [number, number], score = 0.7, wide = 12, tall = 12) {
  return { id, shot: 0, points: Array.from({ length: n }, (_, i) => { const [x, y] = at(i); return [t0 + i * STEP, x / W, y / H, wide / W, tall / H, score, x / W, y / H]; }) };
}
const doc = (...chains: BallChains["chains"]): BallChains => ({ version: 1, step_s: STEP, chains });
const player = (x: number, y: number): BallPerson => ({ x: x / W, y: y / H, h: 150 / H, sideline: false });
const spectator = (x: number, y: number): BallPerson => ({ ...player(x, y), sideline: true });
const frame: ChainContext = { width: W, height: H, gaps: {} };
// The ball is played along y 600 until 1.9 s and again from `again`, 2 s later unless said.
const before = () => chain(1, 0, 15, i => [600 + i * 10, 600]);
const after = (t0 = 3.9, x = 1000) => chain(2, t0, 15, i => [x + i * 10, 600]);
/** What the path shows strictly between two moments. */
const between = (ctx: ChainContext, a: number, b: number, ...chains: BallChains["chains"]) => chainBall(doc(...chains), ctx).filter(p => p.time_s > a && p.time_s < b);

describe("chainBall: a real sighting fills a gap in the path", () => {
  const brief = () => chain(3, 2.6, 2, i => [840 + i * 5, 600]);   // two sightings: too few to be read as a chain
  it("a ball seen for a moment between two stretches of the path is shown", () => {
    expect(between(frame, 1.95, 3.85, before(), after(), brief())).toHaveLength(2);
  });
  it("is off unless asked for", () => {
    expect(between({ width: W, height: H }, 1.95, 3.85, before(), after(), brief())).toEqual([]);
  });
  it("a ball no ball could reach from where the path left it is not", () => {
    expect(between(frame, 1.95, 3.85, before(), after(), chain(3, 2, 2, () => [1800, 200]))).toEqual([]);
  });
  it("a ball that could not get to where the path is picked up is not", () => {
    expect(between(frame, 1.95, 3.85, before(), after(3.9, 760), chain(3, 3.6, 2, () => [1500, 600]))).toEqual([]);
  });
  it("a faint sighting is not", () => {
    expect(between(frame, 1.95, 3.85, before(), after(), chain(3, 2.6, 2, () => [840, 600], 0.45))).toEqual([]);
  });
  it("something by a spectator and no player is not", () => {
    expect(between({ ...frame, peopleAt: t => t > 2.5 && t < 3 ? [spectator(845, 610)] : [player(700, 610), player(1050, 610)] }, 1.95, 3.85, before(), after(), brief())).toEqual([]);
  });
  it("something on a player's body is not", () => {
    expect(between({ ...frame, peopleAt: t => t > 2.5 && t < 3 ? [player(842, 690)] : [player(700, 610), player(1050, 610)] }, 1.95, 3.85, before(), after(), brief())).toEqual([]);
  });
  it("a flat still thing is a cone", () => {
    expect(between(frame, 1.95, 3.85, before(), after(), chain(3, 2.6, 4, () => [840, 600], 0.7, 16, 10))).toEqual([]);
  });
  it("a spot where a ball is seen again and again through the match is not", () => {
    expect(between({ ...frame, gaps: { often: () => true } }, 1.95, 3.85, before(), after(), brief())).toEqual([]);
  });
  it("a ball on the next pitch is not, a high one is", () => {
    const ground = (_t: number, x: number, y: number): [number, number] => [x * 60, (1 - y) * 80 - 20];  // y 600 is 15.6 m in
    const size = { length_m: 60, width_m: 40 };
    const near = [chain(1, 0, 15, i => [600 + i * 10, 220]), chain(2, 3.9, 15, i => [1000 + i * 10, 220])] as const;
    const ctx = { ...frame, gaps: { ground, size } };                                                     // y 190 is 45.5 m, past 45
    expect(between(ctx, 1.95, 3.85, ...near, chain(3, 2.6, 2, () => [840, 190]))).toEqual([]);
    expect(between(ctx, 1.95, 3.85, ...near, chain(3, 2.6, 2, () => [840, 150]))).toHaveLength(2);
  });
  it("a ball that was lying there while another was played is not (a spare behind the goal, Norton Lindsey v Birmingham)", () => {
    const spare = chain(3, 1, 30, () => [860, 560]);   // 1 s to 4.9 s: under way at both ends of the gap
    expect(between({ ...frame, peopleAt: () => [player(700, 610), player(1050, 610)] }, 1.95, 3.85, before(), after(), spare)).toEqual([]);
  });
  it("a ball behind the goal line is not", () => {
    const ground = (_t: number, x: number): [number, number] => [x * 60 - 34, 20];   // x 840 is 7.8 m behind the line
    expect(between({ ...frame, gaps: { ground, size: { length_m: 60, width_m: 40 } } }, 1.95, 3.85, before(), after(), brief())).toEqual([]);
  });
  it("takes one ball, not two at once", () => {
    const shown = between(frame, 1.95, 3.85, before(), after(), chain(3, 2.4, 5, i => [830 + i * 5, 600], 0.8), chain(4, 2.4, 5, i => [860 + i * 5, 760], 0.6));
    expect(shown).toHaveLength(5);
    expect(shown.every(p => Math.abs(p.y - 600 / H) < 1e-9)).toBe(true);
  });
});

describe("chainBall: a long gap", () => {
  it("shows the ball waiting where play left it, with nobody by it", () => {
    const waits = chain(3, 4, 30, () => [745, 602]);
    const people = () => [player(300, 300)];
    expect(between({ ...frame, peopleAt: t => t < 2 || t > 9.9 ? [player(700, 610), player(1050, 610)] : people() }, 1.95, 9.9, before(), after(10), waits)).toHaveLength(30);
  });
  it("shows no ball lying away from both ends", () => {
    const lies = chain(3, 4, 30, () => [900, 250]);
    expect(between({ ...frame, peopleAt: t => t < 2 || t > 9.9 ? [player(700, 610), player(1050, 610)] : [player(300, 900)] }, 1.95, 9.9, before(), after(10), lies)).toEqual([]);
  });
  it("keeps the path's own chain through a wait that counts for nothing by itself", () => {
    // Played, then lying at the side for 6 s with nobody by it, then played on: one chain.
    const own = chain(1, 0, 75, i => i < 15 ? [1700 + i * 10, 600] : i < 60 ? [1840, 600] : [1840 - (i - 60) * 10, 600]);
    const peopleAt = (t: number) => t < 2 || t > 8 ? [player(1780, 610)] : [player(300, 300)];
    expect(chainBall(doc(own), { width: W, height: H, peopleAt }).length).toBeLessThan(60);
    expect(chainBall(doc(own), { ...frame, peopleAt })).toHaveLength(75);
  });
});

describe("seenOften", () => {
  const still: Direction = { at: (_t, u, v) => [u * 2000, v * 1000], sees: () => true };
  const visits = (n: number) => Array.from({ length: n }, (_, k) => chain(10 + k, 100 + k * 30, 2, () => [960, 540]));
  it("is a spot seen in eight or more other two-second slots, 20 s or more away", () => {
    expect(seenOften(doc(...visits(8)), still)(0, 0.5, 0.5)).toBe(true);
    expect(seenOften(doc(...visits(7)), still)(0, 0.5, 0.5)).toBe(false);
  });
  it("does not count the wait itself", () => {
    expect(seenOften(doc(chain(1, 0, 130, () => [960, 540])), still)(8, 0.5, 0.5)).toBe(false);
  });
  it("another spot is not that spot", () => {
    expect(seenOften(doc(...visits(12)), still)(0, 0.6, 0.5)).toBe(false);
  });
});
