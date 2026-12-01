import { describe, expect, it } from "vitest";
import { chainBall, isBallChains, type BallChains, type BallPerson } from "./ballChains";

const W = 1920, H = 1080, STEP = 1 / 15;
/** One chain: a ball seen every step from `t0`, at pixel (x(i), y(i)), 30 px wide. */
function chain(id: number, t0: number, n: number, at: (i: number) => [number, number], score: (i: number) => number = () => 0.7, shot = 0) {
  return { id, shot, points: Array.from({ length: n }, (_, i) => {
    const [x, y] = at(i);
    return [t0 + i * STEP, x / W, y / H, 30 / W, 30 / H, score(i), x / W, y / H];
  }) };
}
const doc = (...chains: ReturnType<typeof chain>[]): BallChains => ({ version: 1, step_s: STEP, chains });
const player = (x: number, y: number): BallPerson => ({ x: x / W, y: y / H, h: 150 / H, sideline: false });
const spectator = (x: number, y: number): BallPerson => ({ x: x / W, y: y / H, h: 150 / H, sideline: true });
const frame = { width: W, height: H };

describe("isBallChains", () => {
  it("accepts the worker's file and refuses anything else", () => {
    expect(isBallChains(doc(chain(1, 0, 3, i => [100 + i, 100])))).toBe(true);
    expect(isBallChains({ version: 2, chains: [] })).toBe(false);
    expect(isBallChains({ version: 1, step_s: STEP, chains: [{ id: 1, shot: 0, points: [[0, 1]] }] })).toBe(false);
    expect(isBallChains(null)).toBe(false);
  });
});

describe("chainBall", () => {
  it("follows the ball that moves and leaves out one that rests the whole time", () => {
    const moving = chain(1, 0, 45, i => [600 + i * 12, 600]);
    const spare = chain(2, 0, 45, () => [1700, 300], () => 0.9);
    const path = chainBall(doc(moving, spare), frame);
    expect(path).toHaveLength(45);
    expect(path.every(p => p.x < 1300 / W)).toBe(true);
  });

  it("keeps the faint sightings of a ball that was seen clearly on the same path", () => {
    const path = chainBall(doc(chain(1, 0, 30, i => [600 + i * 12, 600], i => (i === 3 || i === 20 ? 0.7 : 0.1))), frame);
    expect(path).toHaveLength(30);
  });

  it("shows nothing for a path that never had one clear sighting", () => {
    expect(chainBall(doc(chain(1, 0, 30, i => [600 + i * 12, 600], () => 0.1)), frame)).toEqual([]);
  });

  it("a ball kicked about among sideline people is a spare, however it moves", () => {
    const kickabout = chain(1, 0, 45, i => [400 + i * 10, 200], () => 0.9);
    const match = chain(2, 0, 45, i => [900 + i * 8, 700], () => 0.6);
    const people = () => [spectator(430, 210), spectator(700, 205), player(950, 705), player(1200, 700)];
    const path = chainBall(doc(kickabout, match), { ...frame, peopleAt: people });
    expect(path.length).toBeGreaterThan(40);
    expect(path.every(p => p.y > 0.5)).toBe(true);
  });

  it("with only the kickabout in view there is no match ball", () => {
    const kickabout = chain(1, 0, 45, i => [400 + i * 10, 200], () => 0.9);
    expect(chainBall(doc(kickabout), { ...frame, peopleAt: () => [spectator(430, 210), spectator(700, 205)] })).toEqual([]);
  });

  it("a ball that stays beyond the far touchline is a spare", () => {
    // Ground: picture y maps straight to metres across a 40 m pitch whose far touchline is at the top.
    const ground = (_t: number, x: number, y: number): [number, number] => [x * 60, 40 + (0.25 - y) * 80];
    const beyond = chain(1, 0, 45, i => [400 + i * 10, 150], () => 0.9);   // y 0.14: 9 m past the line
    const onPitch = chain(2, 0, 45, i => [900 + i * 8, 700], () => 0.6);
    const path = chainBall(doc(beyond, onPitch), { ...frame, ground, size: { length_m: 60, width_m: 40 } });
    expect(path.length).toBeGreaterThan(40);
    expect(path.every(p => p.y > 0.5)).toBe(true);
    expect(chainBall(doc(beyond), { ...frame, ground, size: { length_m: 60, width_m: 40 } })).toEqual([]);
  });

  it("a ball resting beside a player for a few seconds is kept (a free kick), one resting alone is not", () => {
    const rest = chain(1, 0, 60, () => [900, 600]);
    expect(chainBall(doc(rest), { ...frame, peopleAt: () => [player(910, 610)] })).toHaveLength(60);
    expect(chainBall(doc(rest), { ...frame, peopleAt: () => [player(300, 300)] })).toEqual([]);
  });

  it("is one ball at a time: it does not hop to a second ball and back", () => {
    const match = chain(1, 0, 60, i => [600 + i * 10, 600]);
    const other = chain(2, 1, 20, i => [1500 - i * 10, 900], () => 0.95);
    const path = chainBall(doc(match, other), frame);
    expect(path).toHaveLength(60);
    expect(path.every(p => p.y < 0.7)).toBe(true);
  });

  it("carries on along the next stretch of the same ball after a short gap", () => {
    const a = chain(1, 0, 20, i => [600 + i * 10, 600]);
    const b = chain(2, 20 * STEP + 0.4, 20, i => [860 + i * 10, 600]);
    expect(chainBall(doc(a, b), frame)).toHaveLength(40);
  });

  it("returns points as fractions of the picture with the radius a fraction of its width", () => {
    const [first] = chainBall(doc(chain(1, 0, 30, i => [600 + i * 12, 540])), frame);
    expect(first.x).toBeCloseTo(600 / W, 5);
    expect(first.y).toBeCloseTo(0.5, 5);
    expect(first.r).toBeCloseTo(15 / W, 5);
  });
});

describe("chainBall and bodies", () => {
  it("a moment's sighting that sits on someone's body is not a ball (a badge, a head)", () => {
    // 6 sightings (0.33 s) at chest height on a walking player, clearer than the real ball.
    const badge = chain(1, 0, 6, i => [1000 + i * 9, 520], () => 0.8);
    const walker = (t: number) => [player(1000 + t * 135, 600)];
    expect(chainBall(doc(badge), { ...frame, peopleAt: walker })).toEqual([]);
  });
  it("a ball at a player's feet is kept however short the sighting", () => {
    const atFeet = chain(1, 0, 6, i => [1000 + i * 9, 590], () => 0.8);
    expect(chainBall(doc(atFeet), { ...frame, peopleAt: t => [player(1000 + t * 135, 600)] })).toHaveLength(6);
  });
});

describe("chainBall: which ball when two are in view", () => {
  it("takes the ball that travels in the middle over one that barely moves at the edge (RCW vs CG 2:54)", () => {
    const match = chain(1, 0, 80, i => [500 + i * 6, 430], () => 0.55);
    const edge = chain(2, 1, 80, i => [240 + (i % 20), 765], () => 0.9);
    const people = () => [player(250, 770), player(700, 440)];
    const path = chainBall(doc(match, edge), { ...frame, peopleAt: people });
    expect(path).toHaveLength(80);
    expect(path.every(p => p.y < 0.5)).toBe(true);
  });
  it("a ball resting at the edge of the picture is a spare even with someone beside it", () => {
    const rest = chain(1, 0, 75, () => [60, 760], () => 0.85);
    expect(chainBall(doc(rest), { ...frame, peopleAt: () => [player(70, 770)] })).toEqual([]);
  });
  it("a ball waiting in the middle of the picture with players by it is kept for as long as it waits", () => {
    const wait = chain(1, 0, 220, () => [1150, 535]);
    expect(chainBall(doc(wait), { ...frame, peopleAt: () => [player(1160, 545)] })).toHaveLength(220);
  });
  it("a ball going out past sideline people is still the match ball when a player was on it (a throw-in)", () => {
    const out = chain(1, 0, 39, i => [1500 + i * 5, 640]);
    const people = (t: number) => (t < 0.3 ? [player(1510, 650)] : [spectator(1500 + t * 75, 650)]);
    expect(chainBall(doc(out), { ...frame, peopleAt: people })).toHaveLength(39);
  });
});

describe("chainBall and the pitch outline", () => {
  it("a ball that stays outside the pitch outline is a spare", () => {
    const outside = chain(1, 0, 45, i => [400 + i * 10, 150], () => 0.9);
    const onPitch = chain(2, 0, 45, i => [900 + i * 8, 700], () => 0.6);
    const offPitch = (_t: number, _x: number, y: number) => y < 0.25;
    const path = chainBall(doc(outside, onPitch), { ...frame, offPitch });
    expect(path.length).toBeGreaterThan(40);
    expect(path.every(p => p.y > 0.5)).toBe(true);
    expect(chainBall(doc(outside), { ...frame, offPitch })).toEqual([]);
  });
  it("a ball that leaves the pitch for a moment (a shot wide, a high ball) is kept", () => {
    const shot = chain(1, 0, 45, i => [900, 700 - i * 13], () => 0.7); // crosses y 0.25 after two thirds of its path
    expect(chainBall(doc(shot), { ...frame, offPitch: (_t, _x, y) => y < 0.25 })).toHaveLength(45);
  });
});

describe("chainBall: stretches of one chain", () => {
  it("a ball that lay at the side of the picture and is then played counts from when it moves", () => {
    const lay = chain(1, 0, 180, i => (i < 150 ? [60, 760] : [60 + (i - 150) * 14, 760 - (i - 150) * 6]));
    const path = chainBall(doc(lay), { ...frame, peopleAt: () => [player(70, 770)] });
    expect(path.length).toBeGreaterThanOrEqual(30);
    expect(path.length).toBeLessThan(50);
    expect(path[0].time_s).toBeGreaterThan(8);
  });
  it("a ball nobody is near for many seconds is not the match ball (another pitch, RCW vs CG 3:06)", () => {
    const far = chain(1, 0, 120, i => [300 + i * 8, 350]);
    expect(chainBall(doc(far), { ...frame, peopleAt: () => [player(1500, 800)] })).toEqual([]);
  });
  it("a pass with nobody near for a moment is kept", () => {
    const pass = chain(1, 0, 30, i => [600 + i * 20, 500]);
    expect(chainBall(doc(pass), { ...frame, peopleAt: () => [player(1700, 900)] })).toHaveLength(30);
  });
});

describe("chainBall: a head is not a ball", () => {
  it("something that rides on a person's body for seconds is not a ball (a bald head, Wolves 1:28)", () => {
    const walker = (t: number): BallPerson[] => [player(600 + t * 90, 700)];
    const head = chain(1, 0, 60, i => [600 + i * 6, 700 - 140], () => 0.8);
    expect(chainBall(doc(head), { ...frame, peopleAt: walker })).toEqual([]);
  });
  it("a ball dribbled at the feet of the same walker is kept", () => {
    const walker = (t: number): BallPerson[] => [player(600 + t * 90, 700)];
    const dribble = chain(1, 0, 60, i => [620 + i * 6, 695], () => 0.8);
    expect(chainBall(doc(dribble), { ...frame, peopleAt: walker })).toHaveLength(60);
  });
});

describe("chainBall: a hop is not movement", () => {
  it("a chain that jumps once between two resting balls has not moved (spares by the bags, NL vs Boldmere 3:13)", () => {
    const hop = chain(1, 0, 60, i => (i < 30 ? [800, 400] : [900, 410]), () => 0.8);
    expect(chainBall(doc(hop), { ...frame, peopleAt: () => [player(300, 900)] })).toEqual([]);
  });
});

describe("chainBall: after the ball was out of sight", () => {
  it("a short sighting of a ball at a player's feet is shown again after seconds unseen", () => {
    const first = chain(1, 0, 40, i => [600 + i * 10, 600]);
    const later = chain(2, 8, 5, () => [640, 232], () => 0.7);   // resting at a player's feet, 5 sightings
    const people = (t: number) => (t < 4 ? [player(700, 610)] : [player(650, 240)]);
    expect(chainBall(doc(first, later), { ...frame, peopleAt: people })).toHaveLength(45);
  });
  it("a far-side ball that players are on is kept even where the pitch measure puts it past the line", () => {
    const ground = (_t: number, x: number, y: number): [number, number] => [x * 60, 40 + (0.25 - y) * 80];
    const dribble = chain(1, 0, 45, i => [400 + i * 10, 200]);  // y 0.185: 5 m "past" the far line by the measure
    const people = (t: number) => [player(400 + t * 150, 205), player(900, 215)];
    expect(chainBall(doc(dribble), { ...frame, ground, size: { length_m: 60, width_m: 40 }, peopleAt: people })).toHaveLength(45);
  });
});

describe("chainBall: a cone is not a ball", () => {
  it("something flat that never moves is a disc cone, even with a player beside it (NL vs Boldmere 1:29)", () => {
    const cone = { id: 1, shot: 0, points: Array.from({ length: 30 }, (_, i) => [i * STEP, 900 / W, 600 / H, 14 / W, 10 / H, 0.6, 900 / W, 600 / H]) };
    expect(chainBall({ version: 1, step_s: STEP, chains: [cone] }, { ...frame, peopleAt: () => [player(910, 610)] })).toEqual([]);
  });
});
