import { describe, expect, it } from "vitest";
import { chainBall, isBallChains, readChains, type BallChains, type BallPerson } from "./ballChains";

const W = 1920, H = 1080, STEP = 1 / 15;
/** One chain: a ball seen every step from `t0`, at pixel (x(i), y(i)), 30 px wide. */
function chain(id: number, t0: number, n: number, at: (i: number) => [number, number], score: (i: number) => number = () => 0.7, shot = 0) {
  return { id, shot, points: Array.from({ length: n }, (_, i) => {
    const [x, y] = at(i);
    return [t0 + i * STEP, x / W, y / H, 30 / W, 30 / H, score(i), x / W, y / H];
  }) };
}
const doc = (...chains: BallChains["chains"]): BallChains => ({ version: 1, step_s: STEP, chains });
/** The same sightings where the picture is `zoom` times larger than when the shot began: the
 * steady places are in the first frame's scale, so they lie 1/zoom as far apart. */
const zoomed = (c: ReturnType<typeof chain>, zoom: number) => ({ ...c, zoom: c.points.map(() => zoom), points: c.points.map(p => [...p.slice(0, 6), p[6] / zoom, p[7] / zoom]) });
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
  it("accepts a chain's zoom, one number a point, and refuses one that is not", () => {
    const c = chain(1, 0, 3, i => [100 + i, 100]);
    expect(isBallChains(doc({ ...c, zoom: [1, 1.02, 1.04] }))).toBe(true);
    expect(isBallChains(doc({ ...c, zoom: [1, 1.02] }))).toBe(false);
    expect(isBallChains(doc({ ...c, zoom: [1, 0, 1.04] }))).toBe(false);
    expect(isBallChains(doc({ ...c, zoom: "1" as unknown as number[] }))).toBe(false);
  });
});

describe("chainBall: the camera has zoomed since the shot began", () => {
  // 5 px a step in the picture: 55 px inside 0.8 s, more than the 40 px that makes a ball one that moved.
  const rolling = () => chain(1, 0, 45, i => [600 + i * 5, 600]);
  it("a ball that moves in the picture has moved, however far the camera has zoomed in (NL vs Boldmere 3:55)", () => {
    expect(chainBall(doc(zoomed(rolling(), 2)), frame)).toHaveLength(45);
  });
  it("the same steady places with no zoom are a ball that barely moves", () => {
    const { points } = zoomed(rolling(), 2);
    expect(chainBall(doc({ id: 1, shot: 0, points }), frame)).toEqual([]);
  });
  it("a ball that barely moves in the picture has not moved because the camera zoomed out", () => {
    const spare = chain(1, 0, 45, i => [600 + i * 3, 600]);  // 33 px inside 0.8 s
    expect(chainBall(doc(zoomed(spare, 0.5)), frame)).toEqual([]);
  });
  it("the same ball again is judged by how far it went in the picture", () => {
    // 250 px in a quarter of a second: half a picture width a second, the same ball. In the first
    // frame's scale (four times larger) that reads two widths a second, too fast to be the same
    // ball, and the path gave up the end of the first stretch to reach the second.
    const first = chain(1, 0, 20, i => [600 + i * 10, 900]);
    const again = chain(2, 20 * STEP + 0.2, 20, i => [1040 + i * 10, 900]);
    expect(chainBall(doc(zoomed(first, 0.25), zoomed(again, 0.25)), frame)).toHaveLength(40);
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
  it("a ball that lies outside the pitch outline is a spare, even with a player by it", () => {
    const outside = chain(1, 0, 45, () => [900, 150], () => 0.9);
    const onPitch = chain(2, 0, 45, i => [900 + i * 8, 700], () => 0.6);
    const offPitch = (_t: number, _x: number, y: number) => y < 0.25;
    const peopleAt = () => [player(910, 160)];
    const path = chainBall(doc(outside, onPitch), { ...frame, offPitch, peopleAt });
    expect(path.length).toBeGreaterThan(40);
    expect(path.every(p => p.y > 0.5)).toBe(true);
    expect(chainBall(doc(outside), { ...frame, peopleAt })).toHaveLength(45);
    expect(chainBall(doc(outside), { ...frame, offPitch, peopleAt })).toEqual([]);
  });
  // The owner's yes, 28 December 2026: a high ball is drawn beyond where it is, so a moving ball
  // outside the outline is kept (40 Hudl runs judged by eye: 466 sightings right, 81 wrong, none lost).
  it("a ball that moves outside the pitch outline all the time it is seen is kept (a high ball)", () => {
    const high = chain(1, 0, 45, i => [400 + i * 10, 150], () => 0.9);
    expect(chainBall(doc(high), { ...frame, offPitch: (_t, _x, y) => y < 0.25 })).toHaveLength(45);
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

describe("chainBall: a chain that hops onto a spare", () => {
  // One chain: the match ball played beside a player, then (the ball hidden for a moment) the
  // sightings carry on at a spare that lies still with nobody by it (NL vs Boldmere 3:37).
  const hopped = () => chain(1, 0, 60, i => (i < 35 ? [600 + i * 10, 600] : [1100, 420]));
  const people = (t: number) => [player(Math.min(600 + t * 150, 940) + 10, 610)];
  it("is followed while the ball is played and not on at the spare", () => {
    // The first sightings after the hop still read as moving: the travel just before it is inside
    // their 0.8 s. After that the spare is at rest with nobody by it.
    const path = chainBall(doc(hopped()), { ...frame, peopleAt: people });
    expect(path.length).toBeGreaterThanOrEqual(35);
    expect(path.every(p => p.time_s < 35 * STEP + 0.8)).toBe(true);
  });
  it("is followed to where the ball comes to rest when a player is by it there", () => {
    const beside = (t: number) => [...people(t), player(1110, 430)];
    expect(chainBall(doc(hopped()), { ...frame, peopleAt: beside })).toHaveLength(60);
  });
});

describe("chainBall: a ball lying still while another is played", () => {
  // Spare balls beside a goal, with the keeper by them: in view for seven seconds as the camera
  // passes, never moving, while the match ball is played in front (U11 v Sheffield Wednesday 1:14).
  const spare = () => chain(1, 0, 105, () => [1100, 300], () => 0.9);
  const keeper = player(1110, 310);
  it("is a spare for as long as it lies there", () => {
    const match = chain(2, 3, 30, i => [500 + i * 10, 700]);
    const people = (t: number) => [keeper, player(510 + Math.max(0, t - 3) * 150, 710)];
    const path = chainBall(doc(spare(), match), { ...frame, peopleAt: people });
    expect(path).toHaveLength(30);
    expect(path.every(p => p.y > 0.5)).toBe(true);
  });
  it("is kept when it is the only ball there (a goal kick waiting to be taken)", () => {
    expect(chainBall(doc(spare()), { ...frame, peopleAt: () => [keeper] })).toHaveLength(105);
  });
  it("is kept while a ball is kicked about among sideline people", () => {
    const kickabout = chain(2, 3, 30, i => [500 + i * 10, 150]);
    const people = (t: number) => [keeper, spectator(510 + Math.max(0, t - 3) * 150, 160), spectator(700, 170)];
    const path = chainBall(doc(spare(), kickabout), { ...frame, peopleAt: people });
    expect(path).toHaveLength(105);
    expect(path.every(p => Math.abs(p.y - 300 / H) < 1e-9)).toBe(true);
  });
  it("a ball that waits and is then played is not a spare, whatever else moves meanwhile", () => {
    const waits = chain(1, 0, 90, i => (i < 45 ? [1100, 600] : [1100 + (i - 45) * 10, 600]));
    const other = chain(2, 1, 20, i => [400 + i * 10, 250]);
    const people = (t: number) => [player(1110 + Math.max(0, t - 3) * 150, 610), player(410 + Math.max(0, t - 1) * 150, 260)];
    // The path is on the other ball while that one moves (1 to 2.3 s); after it, the wait and the play.
    const path = chainBall(doc(waits, other), { ...frame, peopleAt: people });
    expect(path.filter(p => p.y > 0.5 && p.time_s > 2.35)).toHaveLength(54);
  });
});

describe("chainBall: the ball hidden among players (spec 1300)", () => {
  // The match ball is played (0-2 s), hidden among players for 3 s, and seen again beside the
  // same group (5 s). A cone lies still 600 px away with a defender standing by it.
  const played = () => chain(2, 0, 30, i => [500 + i * 5, 700]);
  const again = () => chain(3, 5, 30, i => [700 + i * 5, 700]);
  const cone = () => chain(1, 2.1, 40, () => [1200, 300], () => 0.9);
  const people = (t: number) => [player(505 + Math.min(t, 6) * 40, 710), player(1210, 310)];
  it("a still object by someone else is not the ball while the played ball is hidden", () => {
    const path = chainBall(doc(played(), cone(), again()), { ...frame, peopleAt: people, hide: true });
    expect(path.filter(p => p.y < 0.5)).toEqual([]);
    expect(path).toHaveLength(60);
  });
  it("is off unless asked for: today's path takes the cone", () => {
    const path = chainBall(doc(played(), cone(), again()), { ...frame, peopleAt: people });
    expect(path.filter(p => p.y < 0.5).length).toBeGreaterThan(0);
  });
  it("the ball resting where play stopped (a free kick) is still the ball", () => {
    const rests = chain(4, 2.1, 40, () => [652, 700], () => 0.9);
    const path = chainBall(doc(played(), rests, again()), { ...frame, peopleAt: () => [player(655, 710)], hide: true });
    expect(path.filter(p => p.time_s > 2 && p.time_s < 5)).toHaveLength(40);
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

describe("chainBall on a whole-pitch run: the ball from both Veo views (spec 1250)", () => {
  const both = () => "both" as const, none = () => "none" as const, spare = () => "spare" as const;
  it("a short stretch the whole pitch sees too is the match ball, though it barely moves and nobody is beside it", () => {
    const rest = chain(1, 0, 8, () => [900, 600]);
    const ctx = { ...frame, peopleAt: () => [player(300, 300)] };
    expect(chainBall(doc(rest), ctx)).toEqual([]);
    expect(chainBall(doc(rest), { ...ctx, whole: both })).toHaveLength(8);
    expect(chainBall(doc(rest), { ...ctx, whole: none })).toEqual([]);
  });
  it("a ball among sideline people in the picture is kept when the whole pitch sees it there (people by the rail behind play)", () => {
    const ball = chain(1, 0, 14, i => [900 + i * 2, 300]);
    const ctx = { ...frame, peopleAt: () => [spectator(910, 310)] };
    expect(chainBall(doc(ball), ctx)).toEqual([]);
    expect(chainBall(doc(ball), { ...ctx, whole: both })).toHaveLength(14);
  });
  it("a ball both views see lying alone for many seconds is still not the match ball (a second ball on the pitch, Cropredy 010e2a30 6:20)", () => {
    const lying = chain(1, 0, 105, () => [400, 500]);
    const played = chain(2, 6, 12, i => [900 + i * 3, 600]);
    const ctx = { ...frame, peopleAt: (t: number) => (t >= 6 ? [player(910, 610)] : [player(1500, 900)]), whole: both };
    const path = chainBall(doc(lying, played), ctx);
    expect(path.length).toBeGreaterThan(0);
    expect(path.every(p => p.x > 800 / W)).toBe(true);
  });
  it("needs both views on at least half its sightings", () => {
    const rest = chain(1, 0, 8, () => [900, 600]);
    const some = (t: number) => (t < 3 * STEP ? "both" as const : "none" as const);
    expect(chainBall(doc(rest), { ...frame, peopleAt: () => [player(300, 300)], whole: some })).toEqual([]);
  });
  it("a ball resting on a spot where the whole pitch sees a spare lie is a spare, even beside a player", () => {
    const rest = chain(1, 0, 60, () => [900, 600]);
    const ctx = { ...frame, peopleAt: () => [player(910, 610)] };
    expect(chainBall(doc(rest), { ...ctx, whole: none })).toHaveLength(60);
    expect(chainBall(doc(rest), { ...ctx, whole: spare })).toEqual([]);
  });
  it("a ball played among players is not a spare however often the whole pitch sees a ball on that spot (a goalmouth scramble)", () => {
    const scramble = chain(1, 0, 45, i => [900 + (i % 10) * 12, 600]);
    expect(chainBall(doc(scramble), { ...frame, peopleAt: () => [player(950, 610)], whole: spare })).toHaveLength(45);
  });
  it("both views do not overrule the far touchline", () => {
    const ground = (_t: number, x: number, y: number): [number, number] => [x * 60, 40 + (0.25 - y) * 80];
    const beyond = chain(1, 0, 45, i => [400 + i * 10, 150], () => 0.9);
    expect(chainBall(doc(beyond), { ...frame, ground, size: { length_m: 60, width_m: 40 }, whole: both })).toEqual([]);
  });
  it("readings say how many sightings both views saw, and only on a whole-pitch run", () => {
    const rest = chain(1, 0, 8, () => [900, 600]);
    const [withWhole] = readChains(doc(rest), { ...frame, whole: (t: number) => (t < 2 * STEP ? "spare" as const : "both" as const) });
    expect(withWhole).toMatchObject({ both: 6, spare: 2, chosen: true });
    const [without] = readChains(doc(rest), frame);
    expect("both" in without || "spare" in without).toBe(false);
  });
});

describe("chainBall: restarts pin the ball (spec 1300 step 4)", () => {
  // A 60 x 40 m pitch seen flat, the picture 60 m wide with the centre spot a quarter of the way
  // across: picture x 0..1920 -> 15..75 m, picture y 1080..0 -> 0..40 m.
  const size = { length_m: 60, width_m: 40 };
  const ground = (_t: number, x: number, y: number): [number, number] => [15 + x * 60, (1 - y) * 40];
  const px = (mx: number, my: number): [number, number] => [(mx - 15) / 60 * 1920, (1 - my / 40) * 1080];
  // Before a kick-off both balls wait still with players by them: the one on the centre spot and a
  // spare 15 m away in the middle of the picture, which reads as the better wait.
  const spot = () => chain(1, 0, 30, () => px(30, 20), () => 0.5);
  const spare = () => chain(2, 0, 30, () => px(45, 20), () => 0.9);
  const people = () => [player(...px(30.5, 20)), player(...px(45.5, 20))];
  const ctx = { ...frame, ground, size, peopleAt: people };
  const kickOff = [{ time_s: 2.1, kind: "kick_off" }];
  it("the ball on the centre spot at a kick-off is the ball", () => {
    const path = chainBall(doc(spot(), spare()), { ...ctx, restarts: kickOff });
    expect(path.length).toBeGreaterThan(0);
    expect(path.every(p => Math.abs(p.x - px(30, 20)[0] / W) < 1e-9)).toBe(true);
  });
  it("without the restart today's path takes the other ball", () => {
    const path = chainBall(doc(spot(), spare()), ctx);
    expect(path.some(p => Math.abs(p.x - px(30, 20)[0] / W) > 0.1)).toBe(true);
  });
  it("a throw-in pins the ball to a touchline, and a run with no ground reads as today", () => {
    const line = chain(3, 0, 30, () => px(20, 0.5), () => 0.5);
    const mid = chain(4, 0, 30, () => px(20, 20), () => 0.9);
    const throwers = () => [player(...px(20, 1)), player(...px(20.5, 20))];
    const throwIn = [{ time_s: 2.1, kind: "throw_in" }];
    expect(chainBall(doc(line, mid), { ...ctx, peopleAt: throwers, restarts: throwIn }).every(p => p.y > 0.9)).toBe(true);
    const flat = { ...frame, peopleAt: throwers };
    expect(chainBall(doc(line, mid), { ...flat, restarts: throwIn })).toEqual(chainBall(doc(line, mid), flat));
  });
});
