import { describe, expect, it } from "vitest";
import { readWhole, spareMask, viewBall, viewPoint, wholeAt, wholeCheck, wholeNow, wholeSightings, withWhole } from "./ballWhole";
import { geometry, L } from "./veoGeometry.testdata";
import type { PitchTracks, VeoGeometry } from "./veoPitch";
import type { BallPoint } from "./ball";

const FIELDS = ["t", "x_m", "y_m", "view_x", "view_y", "score", "lens", "L", "a", "b", "follow_track"];
const SFPS = 3;
/** Pitch tracks with balls at (t, x, y) and one person seen at every step from 0 to `until` s. */
function tracks(balls: [number, number, number][][], until = 20): PitchTracks {
  const steps = Math.round(until * SFPS);
  return {
    version: 1, sample_fps: SFPS, pitch: { length_m: L, width_m: geometry.pitch.width_m }, fields: FIELDS,
    tracks: [
      { id: 1, kind: "person", samples: Array.from({ length: steps + 1 }, (_, i) => [i / SFPS, 10, 10, 100, 100, 0.9, 0, null, null, null, null]) },
      ...balls.map((samples, k) => ({ id: 2 + k, kind: "ball", samples: samples.map(([t, x, y]) => [t, x, y, 50, 50, 0.6, 0, null, null, null, null]) })),
    ],
  };
}
/** Where a pitch spot is in the follow-cam picture at a moment (fractions), by the frame's own homography. */
function inFollow(g: VeoGeometry, t: number, x: number, y: number): [number, number] {
  const h = g.follow.ground[Math.min(g.follow.ground.length - 1, Math.round(t * g.fps))];
  const w = h[6] * x + h[7] * y + h[8];
  return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w];
}
/** A ball the Lab saw on the follow-cam at a pitch spot (r 0: the point is the ball's ground point). */
const seen = (t: number, x: number, y: number): BallPoint => { const [u, v] = inFollow(geometry, t, x, y); return { time_s: t, x: u, y: v, r: 0 }; };

describe("spareMask: the whole pitch's resting map (match_moments.static_mask)", () => {
  const steps = (n: number, at: (i: number) => [number, number][]) => Array.from({ length: n }, (_, i) => at(i));
  it("a ball resting a minute by a goal is a spare", () => {
    const m = spareMask(steps(180, () => [[2, 20]]), SFPS);
    expect(m.every(s => s[0])).toBe(true);
  });
  it("a ball resting 8 s for a free kick in a minute of play is not", () => {
    const m = spareMask(steps(180, i => (i >= 80 && i < 104 ? [[30, 20]] : [])), SFPS);
    expect(m.slice(80, 104).some(s => s[0])).toBe(false);
  });
  it("the same free kick in a 5 s window is (why the window is a minute)", () => {
    const m = spareMask(steps(180, i => (i >= 80 && i < 104 ? [[30, 20]] : [])), SFPS, 5);
    expect(m.slice(80, 104).every(s => s[0])).toBe(true);
  });
});

describe("readWhole", () => {
  it("keeps the balls by step, and none of the people", () => {
    const whole = readWhole(tracks([[[1, 30, 20], [1 + 1 / 3, 31, 20]]]))!;
    expect(whole.sfps).toBe(SFPS);
    expect(whole.steps[3]).toEqual([{ t: 1, x: 30, y: 20, vx: 50, vy: 50, spare: false, mark: false, moving: false }]);
    expect(whole.steps[4][0].x).toBe(31);
    expect(whole.steps[5]).toEqual([]);
  });
  it("is null for pitch tracks with no ball kind at all (an older run)", () => {
    expect(readWhole({ ...tracks([]), tracks: [] })).toBeNull();
  });
});

describe("readWhole: painted marks", () => {
  // Cropredy 012b0233: a mark on the centre circle read as a ball at 10 separate moments, each a second or so.
  const mark = (visits: number) => Array.from({ length: visits }, (_, k) => [[k * 20, 41.2, 20.1], [k * 20 + 1 / 3, 41.25, 20.1]] as [number, number, number][]).flat();
  it("a spot the whole pitch reads as a ball at three or more separate moments is a mark", () => {
    const whole = readWhole(tracks([mark(3)], 70))!;
    expect(whole.steps.flat().every(b => b.mark && !b.spare)).toBe(true);
  });
  it("a ball that passes the same spot twice is not", () => {
    const whole = readWhole(tracks([mark(2)], 70))!;
    expect(whole.steps.flat().some(b => b.mark)).toBe(false);
  });
  it("nor is a ball seen near, not on, the spot each time", () => {
    const near = Array.from({ length: 4 }, (_, k) => [k * 20, 41.2 + k * 0.8, 20.1] as [number, number, number]);
    expect(readWhole(tracks([near], 70))!.steps.flat().some(b => b.mark)).toBe(false);
  });
  it("a follow-cam ball on a mark is neither seen in both views nor a spare (a ball waiting on the kick-off spot, Cropredy 012b0233 7:44)", () => {
    const whole = readWhole(tracks([mark(3)], 70))!;
    const [u, v] = inFollow(geometry, 20, 41.2, 20.1);
    expect(wholeCheck(geometry, whole)(20, u, v)).toBe("none");
  });
  it("a mark is never taken into a follow-cam gap", () => {
    const path = [18, 19].map(t => seen(t, 40, 20)).concat([22, 23].map(t => seen(t, 42, 20)));
    expect(wholeSightings(path, geometry, readWhole(tracks([[...mark(3), [20.3, 41.2, 20.1]]], 70))!)).toEqual([]);
  });
});

describe("wholeCheck: is a follow-cam sighting seen on the whole pitch too?", () => {
  const whole = readWhole(tracks([[[3, 30, 20]]]))!;
  const check = wholeCheck(geometry, whole);
  const at = (t: number, x: number, y: number) => { const [u, v] = inFollow(geometry, t, x, y); return check(t, u, v); };
  it("a whole-pitch ball 1 m away at the same moment: both", () => {
    expect(at(3, 31, 20)).toBe("both");
  });
  it("3.5 m away: not", () => {
    expect(at(3, 33.5, 20)).toBe("none");
  });
  it("half a second later, with no whole-pitch ball then: not", () => {
    expect(at(3.5, 30, 20)).toBe("none");
  });
  it("outside the run's whole-pitch samples: unknown", () => {
    expect(at(40, 30, 20)).toBeNull();
  });
  it("on a spot where a ball rests for a minute: a spare", () => {
    const resting = readWhole(tracks([Array.from({ length: 181 }, (_, i) => [i / SFPS, 2, 20] as [number, number, number])], 60))!;
    const c = wholeCheck(geometry, resting), [u, v] = inFollow(geometry, 3, 2.5, 20);
    expect(c(3, u, v)).toBe("spare");
  });
  it("a sighting swapped to the wrong frame's homography is not matched (the frame matters)", () => {
    // Same picture point read at frame 0 instead of frame 30: the camera has turned a radian between.
    const [u, v] = inFollow(geometry, 3, 30, 20);
    const early = readWhole(tracks([[[0, 30, 20]]]))!;
    expect(wholeCheck(geometry, early)(0, u, v)).toBe("none");
  });
});

describe("wholeSightings: the whole pitch fills a follow-cam gap", () => {
  // The follow-cam saw the ball at (20, 20) until 2 s and at (30, 20) from 5 s; nothing between.
  const path = [0, 1, 2].map(t => seen(t, 20, 20)).concat([5, 6].map(t => seen(t, 30, 20)));
  // A ball rolling across the pitch, seen by the whole pitch every third of a second.
  const rolling = (t0: number, n: number, x0: number, y: number, step = 2): [number, number, number][] => Array.from({ length: n }, (_, k) => [t0 + k / SFPS, x0 + k * step, y]);
  it("takes a whole-pitch ball on the way from one end to the other", () => {
    const whole = readWhole(tracks([rolling(3 + 1 / 3, 3, 23, 20)]))!;
    const s = wholeSightings(path, geometry, whole);
    expect(s).toHaveLength(3);
    expect(s[1]).toMatchObject({ x_m: 25, y_m: 20, view_x: 50, view_y: 50 });
    expect(s[1].time_s).toBeCloseTo(3 + 2 / 3, 9);
    const [u, v] = inFollow(geometry, 3 + 2 / 3, 25, 20);
    expect(s[1].u).toBeCloseTo(u, 6);
    expect(s[1].v).toBeCloseTo(v, 6);
  });
  it("leaves out a whole-pitch ball that stays put (a ball in a coach's hands by the touchline, Cropredy a7e69fa6)", () => {
    expect(wholeSightings(path, geometry, readWhole(tracks([rolling(3, 4, 25, 20, 0.3)]))!)).toEqual([]);
  });
  it("leaves out a ball no kick could reach from either end (another ball)", () => {
    expect(wholeSightings(path, geometry, readWhole(tracks([[[3.5, 55, 40]], [[3.5, 60, 5]]]))!)).toEqual([]);
  });
  it("follows one ball through the gap: a sighting no ball could reach from the one before is left out (Cropredy a7e69fa6 7:35)", () => {
    const ball: [number, number, number][] = [[3, 22, 20], [3 + 2 / 3, 26, 20]];
    const other: [number, number, number][] = [[3, 24.5, 35], [3 + 1 / 3, 24.5, 32], [3 + 2 / 3, 24.5, 29]];
    const s = wholeSightings(path, geometry, readWhole(tracks([ball, other]))!);
    expect(s.map(x => x.y_m)).toEqual([20, 20]);
  });
  it("leaves out a spare", () => {
    const resting = readWhole(tracks([Array.from({ length: 181 }, (_, i) => [i / SFPS, 25, 20] as [number, number, number])], 60))!;
    expect(wholeSightings(path, geometry, resting)).toEqual([]);
  });
  it("adds nothing where the follow-cam saw the ball (a short miss is not a gap)", () => {
    const busy = [0, 1, 2, 2.4, 2.8, 3.2, 3.6, 4, 4.4, 5].map(t => seen(t, 20 + t * 2, 20));
    expect(wholeSightings(busy, geometry, readWhole(tracks([[[3, 26, 20]]]))!)).toEqual([]);
  });
  it("a ball the Lab only carries at a player's feet (a guess) is a gap the whole pitch may fill", () => {
    const carried = [2.5, 3, 3.5, 4, 4.5].map(t => ({ ...seen(t, 25, 21), carried: true }));
    const whole = readWhole(tracks([rolling(3 + 1 / 3, 3, 23, 20)]))!;
    expect(wholeSightings([...path.slice(0, 3), ...carried, ...path.slice(3)], geometry, whole)).toHaveLength(3);
  });
  it("adds nothing before the first or after the last sighting (no end to judge by)", () => {
    expect(wholeSightings(path, geometry, readWhole(tracks([[[8, 30, 20]]]))!)).toEqual([]);
  });
  it("says whether the whole-pitch ball is inside the follow-cam picture then", () => {
    // A ball behind the camera's turn: far left of a picture looking at the right half.
    const right = [0, 1, 2].map(t => seen(t, 34, 20)).concat([5, 6].map(t => seen(t, 34, 20)));
    const s = wholeSightings(right, geometry, readWhole(tracks([rolling(3, 4, 31, 20)]))!);
    expect(s.length).toBeGreaterThan(0);
    for (const x of s) expect(x.inFrame).toBe(x.u >= 0 && x.u <= 1 && x.v >= 0 && x.v <= 1);
  });
});

describe("wholeAt", () => {
  const roll: [number, number, number][] = [3, 3 + 1 / 3, 3 + 2 / 3, 4].map((t, k) => [t, 22 + k * 2, 20]);
  const s = wholeSightings([0, 1, 2].map(t => seen(t, 20, 20)).concat([5, 6].map(t => seen(t, 30, 20))), geometry, readWhole(tracks([roll]))!);
  it("is the sighting within a sample step of the moment, else null", () => {
    expect(s).toHaveLength(4);
    expect(wholeAt(s, 3.7, SFPS)?.time_s).toBeCloseTo(3 + 2 / 3, 6);
    expect(wholeAt(s, 4.6, SFPS)).toBeNull();
  });
});

describe("viewPoint: pitch metres to whole-pitch view pixels", () => {
  // Real numbers from 261130 RCW vs Cropredy (job 42d55088): Veo's view and three ball samples the
  // worker placed on the pitch and drew in the view (pitch_tracks.json x_m, y_m, view_x, view_y).
  const view = { width: 4096, height: 1120, projection: "equirectangular", camera_m: [-0.8098, -4.3114, -27.2125], theta0: -1.54553608, phi0: 0.02763855, focal: 1324.643048, pitch_lines: [] };
  const g: VeoGeometry = { ...geometry, pitch: { length_m: 68, width_m: 46.59619903564453 }, view };
  it("agrees with the worker within 2 px", () => {
    const to = viewPoint(g)!;
    for (const [x, y, px, py] of [[53.0, 20.468, 2951.1, 144.1], [50.885, 23.216, 2812.8, 138.7], [55.704, 23.516, 2957.7, 123.5]]) {
      const [u, v] = to(x, y)!;
      expect(Math.hypot(u - px, v - py)).toBeLessThan(2);
    }
  });
  it("is null without Veo's camera in the geometry", () => {
    expect(viewPoint({ ...g, view: { ...view, camera_m: undefined } })).toBeNull();
  });
});

describe("the ball to draw on each view", () => {
  const path = [0, 1, 2].map(t => seen(t, 20, 20)).concat([5, 6].map(t => seen(t, 30, 20)));
  const roll: [number, number, number][] = [3, 3 + 1 / 3, 3 + 2 / 3, 4].map((t, k) => [t, 22 + k * 2, 20]);
  const whole = { sfps: SFPS, sightings: wholeSightings(path, geometry, readWhole(tracks([roll]))!) };
  it("on the whole-pitch view: the follow-cam ball where the follow-cam saw it, through Veo's geometry", () => {
    const at = viewBall(path, whole, geometry)!, [x, y] = viewPoint(geometry)!(20, 20)!;
    const b = at(1)!;
    expect(b.whole).toBe(false);
    expect(Math.hypot(b.x - x, b.y - y)).toBeLessThan(0.5);
  });
  it("and the whole-pitch sighting in a follow-cam gap, marked as one", () => {
    const b = viewBall(path, whole, geometry)!(3 + 1 / 3)!, [x, y] = viewPoint(geometry)!(24, 20)!;
    expect(b.whole).toBe(true);
    expect(Math.hypot(b.x - x, b.y - y)).toBeLessThan(0.5);
  });
  it("a whole-pitch sighting before a ball the Lab only carries at a player's feet, and the carried ball where the whole pitch has none", () => {
    const carried = [3 + 1 / 3, 4.5].map(t => ({ ...seen(t, 25, 21), carried: true }));
    const at = viewBall([...path.slice(0, 3), ...carried, ...path.slice(3)].sort((a, b) => a.time_s - b.time_s), whole, geometry)!;
    expect(at(3 + 1 / 3)!.whole).toBe(true);
    expect(at(4.5)).toMatchObject({ whole: false });
  });
  it("moves the follow-cam ball by the run's steady disagreement with the whole pitch's own ball (Cropredy: 0.9 m across)", () => {
    const steps = Array.from({ length: 10 }, (_, k) => k / SFPS);
    const follow = steps.map((t, k) => seen(t, 20 + k, 20));
    const balls = readWhole(tracks([steps.map((t, k): [number, number, number] => [t, 20 + k, 20.9])]))!;
    const b = viewBall(follow, null, geometry, balls)!(1)!, [x, y] = viewPoint(geometry)!(23, 20.9)!;
    expect(Math.hypot(b.x - x, b.y - y)).toBeLessThan(0.5);
  });
  it("and places a whole-pitch sighting on the follow-cam by the same disagreement", () => {
    // Both views see the ball at 0 and from 4/3 s on (0.9 m apart across the pitch); the follow-cam misses it between.
    const both = [0, ...Array.from({ length: 9 }, (_, k) => (4 + k) / SFPS)];
    const follow = both.map(t => seen(t, 20 + t * 3, 20));
    const pairs = both.map((t): [number, number, number] => [t, 20 + t * 3, 20.9]);
    const roll: [number, number, number][] = [[1 / 3, 21, 20.9], [2 / 3, 22.5, 20.9], [1, 24, 20.9]];
    const s = wholeSightings(follow, geometry, readWhole(tracks([pairs, roll]))!);
    expect(s).toHaveLength(1);
    const [u, v] = inFollow(geometry, s[0].time_s, s[0].x_m, s[0].y_m - 0.9);
    expect(s[0].u).toBeCloseTo(u, 4);
    expect(s[0].v).toBeCloseTo(v, 4);
  });
  it("leaves the follow-cam ball where it is with too few moments both views saw", () => {
    const steps = [0, 1 / 3, 2 / 3];
    const follow = steps.map((t, k) => seen(t, 20 + k, 20));
    const balls = readWhole(tracks([steps.map((t, k): [number, number, number] => [t, 20 + k, 20.9])]))!;
    const b = viewBall(follow, null, geometry, balls)!(1 / 3)!, [x, y] = viewPoint(geometry)!(21, 20)!;
    expect(Math.hypot(b.x - x, b.y - y)).toBeLessThan(0.5);
  });
  it("nothing where neither view has the ball", () => {
    expect(viewBall(path, whole, geometry)!(4.6)).toBeNull();
  });
  it("on the 2D pitch: the follow-cam path with the whole-pitch sightings in its gaps, in time order", () => {
    const merged = withWhole(path, whole.sightings);
    expect(merged).toHaveLength(path.length + 4);
    expect(merged.map(b => b.time_s)).toEqual([...merged.map(b => b.time_s)].sort((a, b) => a - b));
    expect(merged.filter(b => b.whole)).toHaveLength(4);
    expect(withWhole(path, [])).toEqual(path);
    // A carried guess where the whole pitch saw the ball gives way to the sighting.
    const carried = { ...seen(3 + 1 / 3, 25, 21), carried: true };
    const withCarry = withWhole([...path.slice(0, 3), carried, ...path.slice(3)], whole.sightings);
    expect(withCarry.some(b => b.carried)).toBe(false);
    expect(withCarry).toHaveLength(path.length + 4);
  });
});

describe("wholeNow: when the whole pitch's sighting is drawn", () => {
  const roll: [number, number, number][] = [1.5, 1.5 + 1 / 3, 1.5 + 2 / 3].map((t, k) => [t, 21 + k * 1.5, 20]);
  // Follow-cam sightings 1.4 s apart: the Lab glides the ball between them.
  const path = [0, 0.5, 1].map(t => seen(t, 20, 20)).concat([2.4, 3].map(t => seen(t, 24, 20)));
  const whole = { sfps: SFPS, sightings: wholeSightings(path, geometry, readWhole(tracks([roll]))!) };
  it("over the Lab's glide between two follow-cam sightings (a guess)", () => {
    expect(whole.sightings.length).toBeGreaterThan(0);
    expect(wholeNow(path, whole, 1.6)).not.toBeNull();
  });
  it("not within 0.2 s of a follow-cam sighting", () => {
    expect(wholeNow(path, whole, 1.15)).toBeNull();
  });
  it("not on a run without whole-pitch balls", () => {
    expect(wholeNow(path, null, 1.6)).toBeNull();
  });
});
