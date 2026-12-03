import { describe, expect, it } from "vitest";
import type { AnalyticsTag, AnalyticsType } from "./analyticsTags";
import { groundArrow, pitchToImage, sceneAt, TILT, type Pt } from "./analyticsGraphic";
import type { Observation } from "./labTypes";
import type { PitchSource } from "./livePitch";

/* Spec 980: the geometry of the graphic drawn for the analytic being called. Frame 1920 x 1080;
 * boxes are fractions of the frame, the scene is in frame pixels. */
const W = 1920, H = 1080;
const person = (track_id: number, cx: number, feetY: number, height = 0.15): Observation =>
  ({ track_id, time_s: 0, team_id: null, role: "unknown", image_box: [cx - height / 6, feetY - height, cx + height / 6, feetY] });
const tag = (type: AnalyticsType, time_s: number, end_s: number, extra: Partial<AnalyticsTag> = {}): AnalyticsTag =>
  ({ id: `analytics-${type}-own-${time_s * 100}`, type, team: "own", time_s, end_s, track_id: 3, evidence: "", ...extra });
const feet = (o: Observation): Pt => [((o.image_box![0] + o.image_box![2]) / 2) * W, o.image_box![3] * H];
const span = (points: Pt[], axis: 0 | 1) => Math.max(...points.map(p => p[axis])) - Math.min(...points.map(p => p[axis]));

describe("an arrow lying on the pitch", () => {
  it("runs from its start to its end and grows with progress", () => {
    const full = groundArrow([400, 600], [1400, 600], 40, 40, 1)!, half = groundArrow([400, 600], [1400, 600], 40, 40, 0.5)!;
    expect(full.tail).toEqual([400, 600]);
    expect(full.tip[0]).toBeCloseTo(1400, 6);
    expect(full.tip[1]).toBeCloseTo(600, 6);
    expect(half.tip[0]).toBeCloseTo(900, 6);
    // Every point of the outline lies between the two ends.
    for (const [x] of full.outline) { expect(x).toBeGreaterThanOrEqual(400 - 1e-6); expect(x).toBeLessThanOrEqual(1400 + 1e-6); }
  });

  it("is flattened onto the ground: across the pitch it is a strip, into the pitch it is broad", () => {
    // The same arrow on the ground, drawn across the picture and then away from the camera.
    const across = groundArrow([400, 600], [1400, 600], 40, 40, 1)!, away = groundArrow([900, 900], [900, 900 - 1000 * TILT], 40, 40, 1)!;
    expect(span(across.outline, 1) / span(away.outline, 0)).toBeCloseTo(TILT, 6);
    expect(span(away.outline, 1)).toBeCloseTo(1000 * TILT, 6);
  });

  it("is wider at the nearer end when the two players are at different depths", () => {
    const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    // Outline order: tail left, shaft left, wing left, tip, wing right, shaft right, tail right.
    const taper = groundArrow([400, 900], [1400, 500], 60, 20, 1)!.outline, even = groundArrow([400, 900], [1400, 500], 60, 60, 1)!.outline;
    expect(dist(taper[0], taper[6])).toBeCloseTo(dist(even[0], even[6]), 6);
    expect(dist(taper[1], taper[5])).toBeLessThan(0.5 * dist(even[1], even[5]));
  });

  it("is nothing when the ends are on top of each other or it has not started", () => {
    expect(groundArrow([400, 600], [402, 600], 40, 40, 1)).toBeNull();
    expect(groundArrow([400, 600], [1400, 600], 40, 40, 0)).toBeNull();
  });
});

describe("the scene for a call", () => {
  const passer = person(3, 0.25, 0.7), receiver = person(5, 0.7, 0.55, 0.1);
  const pass = tag("pass", 2, 3, { to_track_id: 5, metres: 15.2 });

  it("a pass: an arrow from the passer to the receiver that grows as the ball travels, a ring under each, the length on it", () => {
    const mid = sceneAt({ tag: pass, now: 2.5, w: W, h: H, people: [passer, receiver], ball: null })!;
    const done = sceneAt({ tag: pass, now: 3.5, w: W, h: H, people: [passer, receiver], ball: null })!;
    expect(mid.rings).toHaveLength(2);
    expect(mid.arrow).not.toBeNull();
    const [px] = feet(passer), [rx] = feet(receiver);
    // The arrow leaves the passer's ring and, once the pass has arrived, reaches the receiver's.
    expect(mid.arrow!.tail[0]).toBeGreaterThan(px);
    expect(mid.arrow!.tip[0]).toBeGreaterThan(mid.arrow!.tail[0]);
    expect(mid.arrow!.tip[0]).toBeLessThan(done.arrow!.tip[0]);
    expect(done.arrow!.tip[0]).toBeLessThan(rx);
    expect(rx - done.arrow!.tip[0]).toBeLessThan(0.05 * W);
    expect(done.chip).toMatchObject({ label: "Pass", value: "15 m" });
    expect(done.strap).toBeNull();
  });

  it("puts the pass's label beside the arrow, not on it", () => {
    // Across the picture: centred above the arrow.
    const across = sceneAt({ tag: pass, now: 3.5, w: W, h: H, people: [passer, receiver], ball: null })!;
    expect(across.chip!.align).toBe("centre");
    expect(across.chip!.y).toBeLessThan(across.arrow!.mid[1] - H / 20);
    // Up the picture: starting to the right of the arrow, level with its middle.
    const up = sceneAt({ tag: pass, now: 3.5, w: W, h: H, people: [person(3, 0.4, 0.8), person(5, 0.42, 0.4, 0.08)], ball: null })!;
    expect(up.chip!.align).toBe("left");
    expect(up.chip!.x).toBeGreaterThan(Math.max(...up.arrow!.outline.map(p => p[0])));
    // And on the right of the picture it goes to the left of the arrow instead.
    const right = sceneAt({ tag: pass, now: 3.5, w: W, h: H, people: [person(3, 0.9, 0.8), person(5, 0.92, 0.4, 0.08)], ball: null })!;
    expect(right.chip!.align).toBe("right");
    expect(right.chip!.x).toBeLessThan(Math.min(...right.arrow!.outline.map(p => p[0])));
  });

  it("follows the players where they are now, not where they were", () => {
    const moved = sceneAt({ tag: pass, now: 3.5, w: W, h: H, people: [passer, person(5, 0.5, 0.55, 0.1)], ball: null })!;
    expect(moved.arrow!.tip[0]).toBeLessThan(0.5 * W);
    expect(moved.arrow!.tip[0]).toBeGreaterThan(0.45 * W);
  });

  it("draws no arrow to a receiver who is not in the picture, only the passer's ring", () => {
    const scene = sceneAt({ tag: pass, now: 2.5, w: W, h: H, people: [passer], ball: null })!;
    expect(scene.arrow).toBeNull();
    expect(scene.rings).toHaveLength(1);
  });

  it("possession: a ring and pointer under whoever is on the ball now", () => {
    const spell = tag("possession", 0, 10, { carriers: [{ time_s: 0, track_id: 3 }, { time_s: 4, track_id: 5 }] });
    const early = sceneAt({ tag: spell, now: 1, w: W, h: H, people: [passer, receiver], ball: null })!;
    const late = sceneAt({ tag: spell, now: 6, w: W, h: H, people: [passer, receiver], ball: null })!;
    expect(early.rings).toMatchObject([{ pointer: true }]);
    expect(early.rings[0].cx).toBeCloseTo(feet(passer)[0], 6);
    expect(late.rings[0].cx).toBeCloseTo(feet(receiver)[0], 6);
    expect(early.arrow).toBeNull();
    expect(early.strap).toBeNull();
    // The player on the ball is out of the picture: nothing is ringed.
    expect(sceneAt({ tag: spell, now: 6, w: W, h: H, people: [passer], ball: null })!.rings).toEqual([]);
  });

  it("a chance: an arrow from the shooter to the ball, and a strap with its speed", () => {
    const chance = tag("chance", 5, 6, { speed_ms: 14.4 });
    const scene = sceneAt({ tag: chance, now: 5.5, w: W, h: H, people: [passer], ball: { time_s: 5.5, x: 0.6, y: 0.6, r: 0.004 } })!;
    expect(scene.arrow!.tip[0]).toBeCloseTo(0.6 * W, 0);
    expect(scene.halo).not.toBeNull();
    expect(scene.strap).toEqual({ title: "Chance", detail: "14 m/s" });
    // The strap says it: no second label on the arrow.
    expect(scene.chip).toBeNull();
    // No ball in sight: no arrow, the strap still says it.
    const blind = sceneAt({ tag: chance, now: 5.5, w: W, h: H, people: [passer], ball: null })!;
    expect(blind.arrow).toBeNull();
    expect(blind.strap).toMatchObject({ title: "Chance" });
  });

  it("a restart: a ring under the taker and a strap; a moment with no player is a strap alone", () => {
    const thrown = sceneAt({ tag: tag("throw", 16, 16), now: 17, w: W, h: H, people: [passer], ball: null })!;
    expect(thrown.rings).toMatchObject([{ pointer: true }]);
    expect(thrown.strap).toMatchObject({ title: "Throw-in" });
    const model = sceneAt({ tag: tag("goal", 30, 30, { track_id: null }), now: 31, w: W, h: H, people: [passer], ball: null })!;
    expect(model.rings).toEqual([]);
    expect(model.strap).toMatchObject({ title: "Goal" });
  });

  it("fades in at the start of the call and out at its end, and is gone outside it", () => {
    expect(sceneAt({ tag: pass, now: 2.5, w: W, h: H, people: [passer, receiver], ball: null })!.opacity).toBe(1);
    const leaving = sceneAt({ tag: pass, now: 4.1, w: W, h: H, people: [passer, receiver], ball: null })!;   // the window ends at 4.2
    expect(leaving.opacity).toBeGreaterThan(0);
    expect(leaving.opacity).toBeLessThan(0.5);
    expect(sceneAt({ tag: pass, now: 4.3, w: W, h: H, people: [passer, receiver], ball: null })).toBeNull();
    expect(sceneAt({ tag: pass, now: 1.9, w: W, h: H, people: [passer, receiver], ball: null })).toBeNull();
  });
});

describe("a zone on the placed pitch", () => {
  // A camera looking down the pitch from behind the near touchline: the horizon is at 0.3 of the
  // picture's height, pitch metres x = 50 + 30 (px - 0.5) / (py - 0.3), y = 12 / (py - 0.3) - 15.
  const source: PitchSource = { exact: true, project: (_t, [x, y]) => (y > 0.3 ? [50 + (30 * (x - 0.5)) / (y - 0.3), 12 / (y - 0.3) - 15] : null) };
  const size = { length_m: 100, width_m: 60 };
  const toFrame = (x: number, y: number): Pt => { const d = 12 / (y + 15); return [(0.5 + ((x - 50) * d) / 30) * W, (0.3 + d) * H]; };
  const entry = tag("attacking_third_entry", 8, 8, { track_id: null, zone: { x0: 66.667, x1: 100, y0: 0, y1: 60 }, attack: 1 });

  it("finds where a pitch point is in the picture from the placement the tags were read with", () => {
    const toImage = pitchToImage(source, 8, size)!;
    for (const [x, y] of [[50, 30], [10, 5], [90, 55], [66.667, 0]] as Pt[]) {
      const got = toImage.project([x, y])!, want = toFrame(x, y);
      expect(got[0] * W).toBeCloseTo(want[0], 3);
      expect(got[1] * H).toBeCloseTo(want[1], 3);
    }
    // A point behind the camera is nowhere in the picture.
    expect(toImage.project([50, -20])).toBeNull();
  });

  it("shades the zone the team entered, with chevrons the way it attacks", () => {
    const scene = sceneAt({ tag: entry, now: 8.5, w: W, h: H, people: [], ball: null, toImage: () => pitchToImage(source, 8.5, size) })!;
    const want = [toFrame(66.667, 0), toFrame(100, 0), toFrame(100, 60), toFrame(66.667, 60)];
    expect(scene.zone!.outline).toHaveLength(4);
    scene.zone!.outline.forEach((p, i) => { expect(p[0]).toBeCloseTo(want[i][0], 2); expect(p[1]).toBeCloseTo(want[i][1], 2); });
    expect(scene.zone!.chevrons.length).toBeGreaterThanOrEqual(2);
    // Each chevron points towards x = 100: its apex is further along the pitch than its wings.
    const along = (p: Pt) => source.project(0, [p[0] / W, p[1] / H])![0];
    for (const [a, apex, b] of scene.zone!.chevrons) { expect(along(apex)).toBeGreaterThan(along(a)); expect(along(apex)).toBeGreaterThan(along(b)); }
    expect(scene.strap).toBeNull();
  });

  it("puts the chevrons and the label in the part of the zone that is in the picture", () => {
    // A longer lens on the same spot: x = 50 + 12 (px - 0.5) / (py - 0.3). Most of this third is off
    // the right of the picture, and so is its own middle (x 83, y 30).
    const long: PitchSource = { exact: true, project: (_t, [x, y]) => (y > 0.3 ? [50 + (12 * (x - 0.5)) / (y - 0.3), 12 / (y - 0.3) - 15] : null) };
    const middleX = (0.5 + ((83.333 - 50) * (12 / 45)) / 12) * W;
    expect(middleX).toBeGreaterThan(W);
    const scene = sceneAt({ tag: entry, now: 8.5, w: W, h: H, people: [], ball: null, toImage: () => pitchToImage(long, 8.5, size) })!;
    expect(scene.zone!.chevrons.length).toBeGreaterThanOrEqual(1);
    for (const p of [scene.zone!.centre, ...scene.zone!.chevrons.map(c => c[1])]) {
      expect(p[0]).toBeGreaterThan(0); expect(p[0]).toBeLessThan(W); expect(p[1]).toBeGreaterThan(0); expect(p[1]).toBeLessThan(H);
    }
  });

  it("cuts a zone at the camera instead of wrapping it round the horizon", () => {
    const behind = { ...entry, zone: { x0: 40, x1: 60, y0: -40, y1: 30 } };
    const scene = sceneAt({ tag: behind, now: 8.5, w: W, h: H, people: [], ball: null, toImage: () => pitchToImage(source, 8.5, size) })!;
    expect(scene.zone!.outline.length).toBeGreaterThanOrEqual(3);
    for (const [x, y] of scene.zone!.outline) { expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true); expect(y).toBeGreaterThan(0.3 * H); }
  });

  it("without a pitch placement there is no zone, and the strap says it instead", () => {
    const scene = sceneAt({ tag: entry, now: 8.5, w: W, h: H, people: [], ball: null })!;
    expect(scene.zone).toBeNull();
    expect(scene.strap).toMatchObject({ title: "Attacking third entry" });
    expect(pitchToImage({ exact: false, project: () => null }, 8, size)).toBeNull();
  });
});
