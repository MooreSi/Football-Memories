import { describe, expect, it } from "vitest";
import { labCamera } from "./decisions";
import { PITCH_CORNERS, type Point } from "./landmarks";
import { panoramaMatrixAt, type Panorama } from "./panorama";
import type { CameraMotion, PitchKeyframe } from "./pitch";
import { buildMarkers, markerMatrixAt, markerPointsAt } from "./pitchMarkers";
import { rayPanorama } from "./atlasGeometry";
import { motion as realMotion, slippedAtlas } from "./syntheticCamera.testdata";
import { outlineAt } from "./pitch";
import type { Review } from "./labTypes";
import {
  bringIntoView, dragLine, isLineMark, lineEnds, lineGround, lineMark, linesInView, markLines, markState, openState, posesOf, rectMatrix, rectOfMatrix, resolveLineMarks, startRect, toImage, toPlan, viewRect,
  type EditState, type LineName, type Plan, type Rect,
} from "./pitchLines";

/* The synthetic camera of pitchMarkers.test.ts: rotating and zooming 10 m above level ground (y down).
 * The pitch runs X -30..30 m along the near touchline and Z 20..60 m away: u = (X+30)/60, v = (Z-20)/40. */
const TILT = 0.3, HASH = "a".repeat(64), ID = "b".repeat(64);
const yawAt = (t: number) => 0.05 * t, zoomAt = (t: number) => 1 + 0.1 * t;
const mul = (a: number[], b: number[]) => [0, 1, 2].flatMap(r => [0, 1, 2].map(c => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]));
function inv(m: number[]) {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
  return [A, -(b * i - c * h), b * f - c * e, B, a * i - c * g, -(a * f - c * d), C, -(a * h - b * g), a * e - b * d].map(v => v / det);
}
function pose(yaw: number, zoom: number) {
  const k = [2 / zoom, 0, -1 / zoom, 0, 9 / 8 / zoom, -9 / 16 / zoom, 0, 0, 1];
  const rx = [1, 0, 0, 0, Math.cos(TILT), Math.sin(TILT), 0, -Math.sin(TILT), Math.cos(TILT)];
  const ry = [Math.cos(yaw), 0, Math.sin(yaw), 0, 1, 0, -Math.sin(yaw), 0, Math.cos(yaw)];
  return mul(ry, mul(rx, k));
}
/** Where pitch point (u, v) really is in the picture at time t (u, v may lie off the pitch). */
function truth(t: number, [u, v]: Point): Point {
  const w = inv(pose(yawAt(t), zoomAt(t))), p = [u * 60 - 30, 10, v * 40 + 20];
  const q = [0, 1, 2].map(r => w[r * 3] * p[0] + w[r * 3 + 1] * p[1] + w[r * 3 + 2] * p[2]);
  return [q[0] / q[2], q[1] / q[2]];
}
const TIMES = [0, 1, 2, 3, 4, 5, 6, 7, 8];
function atlas(missing: number[] = []): Panorama {
  return {
    panorama_id: ID, source_sha256: HASH, image: "pitch_atlas.jpg", width: 2000, height: 800, times: TIMES, cuts: TIMES.slice(1).map(() => false),
    frame_to_panorama: TIMES.map(() => null), frame_to_world: TIMES.map(t => missing.includes(t) ? null : pose(yawAt(t), zoomAt(t))),
    projection: { kind: "cylindrical", origin: [-1.6, -1], span: [3.2, 2] }, suggested_boundary: [], keyframe_times: [],
  };
}
/** The true world ray -> normalised pitch map: u Y = X/6 + Y/2, v Y = Z/4 - Y/2. */
const M_TRUE = [1 / 6, 0.5, 0, 0, -0.5, 0.25, 0, 1, 0];
const DATA = atlas(), G = lineGround(DATA)!, TRUE = rectOfMatrix(G, M_TRUE)!;
const poseAt = (t: number) => panoramaMatrixAt(DATA, t)!;
const apply = (m: number[], p: number[]) => [0, 1, 2].map(r => m[r * 3] * p[0] + m[r * 3 + 1] * p[1] + m[r * 3 + 2] * p[2]);
/** Pitch position of a picture point at time t under a rectangle. */
function pitchOf(rect: Rect, t: number, [x, y]: Point): Point {
  const q = apply(mul(rectMatrix(G, rect), poseAt(t)), [x, y, 1]);
  return [q[0] / q[2], q[1] / q[2]];
}
const close = (a: Point | null | undefined, b: Point, digits = 6) => { expect(a).toBeTruthy(); expect(a![0]).toBeCloseTo(b[0], digits); expect(a![1]).toBeCloseTo(b[1], digits); };
const state = (rect: Rect, touched: LineName[] = []): EditState => ({ rect, touched, dots: {} });
/** The plan position of a true pitch point (seen at time 0; the ground does not move). */
const planOf = (p: Point): Plan => toPlan(G, poseAt(0), truth(0, p))!;
const anchors = (rect: Rect): Record<LineName, Plan> => {
  const view = linesInView(G, poseAt(0), state(rect));
  return Object.fromEntries(view.map(l => [l.line, l.anchor])) as Record<LineName, Plan>;
};

describe("the pitch as a rectangle on the level ground", () => {
  it("is read off a ray-to-pitch map with its true proportions, and maps the picture back onto the pitch", () => {
    // Plan units are camera heights (10 m): the pitch is 6 long and 4 wide.
    expect(TRUE.right - TRUE.left).toBeCloseTo(6, 6);
    expect(TRUE.far - TRUE.near).toBeCloseTo(4, 6);
    for (const t of [0, 3, 8]) for (const p of [[0, 0], [1, 1], [0.5, 0.5], [0.2, 0.9]] as Point[]) close(pitchOf(TRUE, t, truth(t, p)), p);
  });
  it("places a picture point on the ground and back, and nothing above the horizon", () => {
    const p: Point = [0.4, 0.7];
    close(toImage(G, poseAt(2), toPlan(G, poseAt(2), p)!), p);
    expect(toPlan(G, poseAt(2), [0.5, -5])).toBeNull();
  });
  it("has no ground model when the atlas has no poses to level it", () => {
    expect(lineGround(undefined)).toBeNull();
    expect(lineGround({ ...DATA, frame_to_world: TIMES.map(() => null) })).toBeNull();
  });
});

describe("the five lines in the picture", () => {
  it("gives each line in view two dots on the line, inside the reachable picture", () => {
    const view = linesInView(G, poseAt(0), state(TRUE));
    expect(view.map(l => l.line).sort()).toEqual(["far", "halfway", "left", "near", "right"]);
    const on: Record<LineName, (p: Point) => number> = { far: p => p[1] - 1, near: p => p[1], left: p => p[0], right: p => p[0] - 1, halfway: p => p[0] - 0.5 };
    for (const l of view) {
      expect(l.dots.length, l.line).toBe(2);
      expect(l.path.length).toBeGreaterThanOrEqual(2);
      for (const d of l.dots) {
        expect(Math.abs(on[l.line](pitchOf(TRUE, 0, d.image)))).toBeLessThan(1e-6);
        for (const v of d.image) { expect(v).toBeGreaterThanOrEqual(-0.15); expect(v).toBeLessThanOrEqual(1.15); }
      }
    }
  });
  it("gives no dots to a line the camera is not looking at", () => {
    // At 8 s the camera has panned right and zoomed in: the left goal line is far off the picture.
    const view = linesInView(G, poseAt(8), state(TRUE));
    expect(view.find(l => l.line === "left")!.dots).toEqual([]);
    expect(view.find(l => l.line === "far")!.dots.length).toBe(2);
  });
  it("keeps the dots where you put them", () => {
    const dots: [Plan, Plan] = [planOf([0.3, 1]), planOf([0.6, 1])];
    const far = linesInView(G, poseAt(0), { rect: TRUE, touched: ["far"], dots: { far: dots } }).find(l => l.line === "far")!;
    close(far.dots[0].image, truth(0, [0.3, 1]));
    close(far.dots[1].image, truth(0, [0.6, 1]));
  });
});

describe("dragging a line", () => {
  const wrong: Rect = { ...TRUE, left: TRUE.left + 0.5, right: TRUE.right + 0.9, far: TRUE.far + 0.4 };
  const slide = (from: EditState, line: LineName, to: Point) => dragLine(from, { line, index: 0, dots: [anchors(from.rect)[line]], to: planOf(to) }, anchors(from.rect));
  it("slides the halfway line and, with nothing else placed, carries both goal lines with it", () => {
    const out = slide(state(wrong), "halfway", [0.5, 0.4]);
    expect((out.rect.left + out.rect.right) / 2).toBeCloseTo((TRUE.left + TRUE.right) / 2, 6);
    expect(out.rect.right - out.rect.left).toBeCloseTo(wrong.right - wrong.left, 6);
    expect(out.touched).toEqual(["halfway"]);
  });
  it("slides a goal line: with the halfway line placed, the other goal line mirrors it", () => {
    const out = slide(slide(state(wrong), "halfway", [0.5, 0.4]), "left", [0, 0.3]);
    expect(out.rect.left).toBeCloseTo(TRUE.left, 6);
    expect(out.rect.right).toBeCloseTo(TRUE.right, 6);
    expect(out.touched).toEqual(["halfway", "left"]);
  });
  it("slides a goal line: with nothing else placed, the other goal line stays", () => {
    const out = slide(state(wrong), "left", [0, 0.3]);
    expect(out.rect.left).toBeCloseTo(TRUE.left, 6);
    expect(out.rect.right).toBeCloseTo(wrong.right, 6);
  });
  it("a third placed line of goal lines and halfway gives up the oldest", () => {
    const two = slide(slide(state(wrong), "left", [0, 0.3]), "halfway", [0.5, 0.4]);
    const out = slide(two, "right", [1.1, 0.6]);
    // Left was placed first: it now follows from the halfway line and the right goal line.
    expect(out.touched).toEqual(["halfway", "right"]);
    expect(out.rect.left).toBeCloseTo(2 * (TRUE.left + TRUE.right) / 2 - out.rect.right, 6);
    expect(out.dots.left).toBeUndefined();
  });
  it("slides a touchline on its own", () => {
    const out = slide(state(wrong), "far", [0.4, 1]);
    expect(out.rect.far).toBeCloseTo(TRUE.far, 6);
    expect(out.rect).toMatchObject({ near: wrong.near, left: wrong.left, right: wrong.right, angle: wrong.angle });
  });
  it("turns the whole pitch when a touchline's dot is dragged about its other dot", () => {
    // A pitch turned 0.08 rad from the truth, with the halfway line already placed: lay both far-touchline dots on the painted line.
    const turned: Rect = { ...TRUE, angle: TRUE.angle + 0.08, far: TRUE.far + 0.3 };
    const from: EditState = { rect: turned, touched: ["halfway"], dots: { halfway: [planOf([0.5, 0.2]), planOf([0.5, 0.8])] } };
    const a = anchors(turned), view = linesInView(G, poseAt(0), from).find(l => l.line === "far")!;
    const start = view.dots.map(d => d.plan), A = planOf([0.25, 1]), B = planOf([0.8, 1]);
    const first = dragLine(from, { line: "far", index: 0, dots: start, to: A }, { ...a, halfway: planOf([0.5, 0.5]) });
    const second = dragLine(first, { line: "far", index: 1, dots: first.dots.far!, to: B }, { ...a, halfway: planOf([0.5, 0.5]) });
    expect(second.rect.angle).toBeCloseTo(TRUE.angle, 6);
    expect(second.rect.far).toBeCloseTo(TRUE.far, 6);
    // Negative control: the first drag alone had not yet squared the pitch.
    expect(Math.abs(first.rect.angle - TRUE.angle)).toBeGreaterThan(1e-3);
    // The halfway line you placed turns about its own dots, so it stays on its paint...
    expect((second.rect.left + second.rect.right) / 2).toBeCloseTo((TRUE.left + TRUE.right) / 2, 6);
    // ...and the near touchline, which you have not placed, turns with the pitch: its width is kept.
    expect(second.rect.far - second.rect.near).toBeCloseTo(turned.far - turned.near, 6);
    expect(second.rect.right - second.rect.left).toBeCloseTo(turned.right - turned.left, 6);
    expect(second.dots.far).toEqual([A, B]);
    expect(second.touched).toEqual(["halfway", "far"]);
  });
  it("turns the pitch from the halfway line or a goal line too, when it has two dots", () => {
    const turned: Rect = { ...TRUE, angle: TRUE.angle - 0.1 };
    const start = linesInView(G, poseAt(0), state(turned)).find(l => l.line === "halfway")!.dots.map(d => d.plan), a = anchors(turned);
    const first = dragLine(state(turned), { line: "halfway", index: 0, dots: start, to: planOf([0.5, 0.15]) }, a);
    const second = dragLine(first, { line: "halfway", index: 1, dots: first.dots.halfway!, to: planOf([0.5, 0.85]) }, a);
    expect(second.rect.angle).toBeCloseTo(TRUE.angle, 6);
    expect((second.rect.left + second.rect.right) / 2).toBeCloseTo((TRUE.left + TRUE.right) / 2, 6);
  });
  it("never flips the pitch end for end when a dot is dragged past the other", () => {
    const start = linesInView(G, poseAt(0), state(TRUE)).find(l => l.line === "far")!.dots.map(d => d.plan);
    // The left dot dragged to the right of the right dot, still on the painted line.
    const out = dragLine(state(TRUE), { line: "far", index: 0, dots: start, to: planOf([0.95, 1]) }, anchors(TRUE));
    expect(out.rect.angle).toBeCloseTo(TRUE.angle, 6);
    expect(out.rect.right).toBeGreaterThan(out.rect.left);
  });
  it("turns a badly placed pitch a long way without folding it", () => {
    // The pitch as first drawn can be far off (the reference Hudl run opens about 50 degrees out).
    const off: Rect = { angle: TRUE.angle + 0.9, left: TRUE.left, right: TRUE.right, near: TRUE.near - 8, far: TRUE.far };
    const view = linesInView(G, poseAt(0), state(off)), far = view.find(l => l.line === "far")!;
    const a = Object.fromEntries(view.map(l => [l.line, l.anchor])) as Record<LineName, Plan>;
    expect(far.dots.length).toBe(2);
    const first = dragLine(state(off), { line: "far", index: 0, dots: far.dots.map(d => d.plan), to: planOf([0.25, 1]) }, a);
    const second = dragLine(first, { line: "far", index: 1, dots: first.dots.far!, to: planOf([0.8, 1]) }, a);
    expect(second.rect.angle).toBeCloseTo(TRUE.angle, 6);
    expect(second.rect.far).toBeCloseTo(TRUE.far, 6);
    expect(second.rect.right - second.rect.left).toBeCloseTo(off.right - off.left, 6);
  });
  it("ignores a drag that would turn the pitch inside out", () => {
    const from = state(TRUE);
    expect(slide(from, "far", [0.5, -0.5])).toBe(from);
    expect(slide(from, "left", [1.5, 0.5])).toBe(from);
  });
});

describe("a line the camera is not showing", () => {
  it("can be brought into the picture to be dragged, without counting as placed", () => {
    // The near touchline behind the camera, as on the reference run.
    const from = state({ ...TRUE, near: TRUE.near - 8 });
    expect(linesInView(G, poseAt(0), from).find(l => l.line === "near")!.dots).toEqual([]);
    const out = bringIntoView(G, poseAt(0), from, "near")!;
    expect(linesInView(G, poseAt(0), out).find(l => l.line === "near")!.dots.length).toBeGreaterThan(0);
    expect(out.touched).toEqual([]);
    expect(out.rect).toMatchObject({ far: from.rect.far, left: from.rect.left, right: from.rect.right, angle: from.rect.angle });
  });
  it("is left alone when bringing it in would fold the pitch", () => {
    // The far touchline cannot come in front of a near touchline that is already close to the camera.
    const from = state({ ...TRUE, near: TRUE.far - 0.1 });
    expect(bringIntoView(G, poseAt(0), from, "far")).toBeNull();
  });
  it("starting again gives a pitch with every line in the picture", () => {
    const fresh = viewRect(G, poseAt(8))!;
    expect(linesInView(G, poseAt(8), state(fresh)).every(l => l.dots.length > 0)).toBe(true);
  });
});

describe("saving the lines as a pitch mark", () => {
  const edit: EditState = { rect: TRUE, touched: ["far", "halfway"], dots: { far: [planOf([0.3, 1]), planOf([0.7, 1])], halfway: [planOf([0.5, 0.2]), planOf([0.5, 0.9])] } };
  const saved = lineMark(G, 2, edit)!;
  it("fits the review's limits: four corners, named points on the pitch, no corner used in the fit", () => {
    expect(saved.time_s).toBe(2);
    expect(saved.corners).toHaveLength(4);
    expect(saved.fit_corner_indices).toEqual([]);
    expect(saved.landmarks!.length).toBeGreaterThanOrEqual(4);
    expect(saved.landmarks!.length).toBeLessThanOrEqual(28);
    for (const p of saved.corners) for (const v of p) { expect(v).toBeGreaterThanOrEqual(-2); expect(v).toBeLessThanOrEqual(3); }
    for (const l of saved.landmarks!) {
      for (const v of l.image) { expect(v).toBeGreaterThanOrEqual(-2); expect(v).toBeLessThanOrEqual(3); }
      for (const v of l.pitch) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
      expect(l.name!.length).toBeLessThanOrEqual(80);
    }
  });
  it("places the pitch exactly, and it follows the camera's pan and zoom", () => {
    const model = buildMarkers(DATA, [saved])!;
    for (const t of [0, 2, 5, 8]) { const at = markerPointsAt(model, t, PITCH_CORNERS)!; PITCH_CORNERS.forEach((p, i) => close(at[i], truth(t, p), 5)); }
    // Negative control: the camera really moved between those moments.
    expect(Math.hypot(truth(8, [1, 1])[0] - truth(0, [1, 1])[0], truth(8, [1, 1])[1] - truth(0, [1, 1])[1])).toBeGreaterThan(0.05);
  });
  it("records which lines you placed, as points on those lines", () => {
    expect(isLineMark(saved)).toBe(true);
    expect(markLines(saved)).toEqual(["far", "halfway"]);
    const far = saved.landmarks!.filter(l => l.name!.startsWith("Far touchline"));
    expect(far).toHaveLength(2);
    close(far[0].image, truth(2, [0.3, 1]));
    expect(far[0].pitch[1]).toBe(1);
    expect(saved.landmarks!.filter(l => l.name!.startsWith("Halfway line")).every(l => l.pitch[0] === 0.5)).toBe(true);
  });
  it("reads back as the same rectangle, placed lines and dots", () => {
    const back = markState(G, saved)!;
    for (const k of ["angle", "left", "right", "near", "far"] as const) expect(back.rect[k]).toBeCloseTo(TRUE[k], 6);
    expect(back.touched).toEqual(["far", "halfway"]);
    expect(back.dots.far![0][0]).toBeCloseTo(edit.dots.far![0][0], 6);
  });
  it("moves a dot dragged past the end of the pitch back onto it, so the saved point is a pitch point", () => {
    const beyond = lineMark(G, 2, { rect: TRUE, touched: ["far"], dots: { far: [planOf([-0.2, 1]), planOf([0.7, 1])] } })!;
    const far = beyond.landmarks!.filter(l => l.name!.startsWith("Far touchline"));
    expect(far[0].pitch).toEqual([0, 1]);
    close(far[0].image, truth(2, [0, 1]));
  });
  it("is not an ordinary corner mark, and cannot be saved where the camera has no solved position", () => {
    const ordinary: PitchKeyframe = { time_s: 1, corners: PITCH_CORNERS.map(p => truth(1, p)) };
    expect(isLineMark(ordinary)).toBe(false);
    expect(markLines(ordinary)).toEqual([]);
    expect(lineMark(lineGround(atlas([4]))!, 4, edit)).toBeNull();
  });
});

describe("saving beside earlier line marks", () => {
  // At 0 s you placed the far touchline and left goal line; the right goal line (never seen there) was wrong.
  const early: EditState = { rect: { ...TRUE, right: TRUE.right + 1 }, touched: ["far", "left"], dots: { far: [planOf([0.2, 1]), planOf([0.6, 1])], left: [planOf([0, 0.3]), planOf([0, 0.8])] } };
  const first = lineMark(G, 0, early)!;
  // At 6 s you place the halfway line.
  const later: EditState = { rect: TRUE, touched: ["halfway"], dots: { halfway: [planOf([0.5, 0.2]), planOf([0.5, 0.9])] } };
  it("an earlier mark learns a line you place later, without moving the lines you placed in it", () => {
    // Negative control: on its own the early mark has the right goal line a pitch-sixth out.
    const alone = markerPointsAt(buildMarkers(DATA, [first])!, 0, [[1, 0.5]])![0]!;
    expect(Math.hypot(alone[0] - truth(0, [1, 0.5])[0], alone[1] - truth(0, [1, 0.5])[1])).toBeGreaterThan(0.02);
    const out = resolveLineMarks(G, [first], { time_s: 6, state: later })!;
    expect(out.map(k => k.time_s)).toEqual([0, 6]);
    const model = buildMarkers(DATA, [out[0]])!;
    for (const p of [[1, 0.5], [0.5, 0.5], [0, 0.5], [0.3, 1]] as Point[]) close(markerPointsAt(model, 0, [p])![0], truth(0, p), 5);
    expect(markLines(out[0])).toEqual(["far", "left"]);
  });
  it("the new mark takes the lines it did not place from the nearest mark that did", () => {
    const stale: EditState = { ...later, rect: { ...TRUE, far: TRUE.far + 0.7 } };
    const out = resolveLineMarks(G, [first], { time_s: 6, state: stale })!;
    expect(markState(G, out[1])!.rect.far).toBeCloseTo(TRUE.far, 6);
  });
  it("lines nobody has placed keep their place", () => {
    const out = resolveLineMarks(G, [], { time_s: 6, state: { ...later, rect: { ...TRUE, near: TRUE.near - 0.4 } } })!;
    expect(out).toHaveLength(1);
    expect(markState(G, out[0])!.rect.near).toBeCloseTo(TRUE.near - 0.4, 6);
  });
  it("leaves ordinary corner marks alone and replaces a line mark saved at the same moment", () => {
    const ordinary: PitchKeyframe = { time_s: 3, corners: PITCH_CORNERS.map(p => truth(3, p)) };
    const out = resolveLineMarks(G, [first, ordinary], { time_s: 0, state: { ...early, rect: TRUE } })!;
    expect(out.map(k => k.time_s)).toEqual([0, 3]);
    expect(out[1]).toBe(ordinary);
    expect(markState(G, out[0])!.rect.right).toBeCloseTo(TRUE.right, 6);
  });
  it("gives nothing when the new mark cannot be saved at its moment", () => {
    expect(resolveLineMarks(lineGround(atlas([4]))!, [first], { time_s: 4, state: later })).toBeNull();
  });
});

describe("painted lines that do not square with the level ground", () => {
  /* The level ground is an estimate from the camera's pan. Here the real pitch is tipped a little
   * against it and the lens is a touch off, so no rectangle on the estimated ground lies on all of
   * the painted lines: the picture decides, and a placed line stays where it was put. */
  const turn = (axis: 0 | 2, a: number) => axis === 0 ? [1, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a)] : [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1];
  const M_TIPPED = mul(M_TRUE, mul(turn(0, 0.05), mul(turn(2, -0.04), [1, 0, 0, 0, 1.02, 0, 0, 0, 1])));
  /** Where pitch point (u, v) of the tipped pitch is painted in the picture at time t. */
  const painted = (t: number, [u, v]: Point): Point => { const q = apply(mul(inv(poseAt(t)), inv(M_TIPPED)), [u, v, 1]); return [q[0] / q[2], q[1] / q[2]]; };
  /** The tipped pitch's position of a picture point. */
  const paintedPitch = (t: number, [x, y]: Point): Point => { const q = apply(mul(M_TIPPED, poseAt(t)), [x, y, 1]); return [q[0] / q[2], q[1] / q[2]]; };
  const plant = (t: number, p: Point): Plan => toPlan(G, poseAt(t), painted(t, p))!;
  const START = state(rectOfMatrix(G, M_TIPPED)!);
  const anchorsOf = (view: ReturnType<typeof linesInView>) => Object.fromEntries(view.map(l => [l.line, l.anchor])) as Record<LineName, Plan>;
  /** Lay a line as the editor does: pick up each of its two dots in turn and drop it on the paint. */
  function lay(from: EditState, line: LineName, a: Point, b: Point): EditState {
    let out = from;
    [a, b].forEach((p, index) => {
      const view = linesInView(G, poseAt(0), out), l = view.find(v => v.line === line)!;
      expect(l.dots.length, `${line} dots`).toBe(2);
      const next = dragLine(out, { line, index, dots: l.dots.map(d => d.plan), to: plant(0, p) }, anchorsOf(view));
      expect(next, `${line} dot ${index + 1} took`).not.toBe(out);
      out = next;
    });
    return out;
  }
  const DROPS: Partial<Record<LineName, [Point, Point]>> = { near: [[0.2, 0], [0.7, 0]], halfway: [[0.5, 0.1], [0.5, 0.8]], left: [[0, 0.2], [0, 0.8]], far: [[0.3, 1], [0.8, 1]] };
  const off: Record<LineName, (p: Point) => number> = { far: p => p[1] - 1, near: p => p[1], left: p => p[0], right: p => p[0] - 1, halfway: p => p[0] - 0.5 };
  /** Every named line lies on its paint along its whole drawn length, with its dots where they were dropped. */
  function onPaint(s: EditState, lines: LineName[], dropped = true) {
    const view = linesInView(G, poseAt(0), s);
    for (const line of lines) {
      const l = view.find(v => v.line === line)!;
      expect(l.path.length, line).toBeGreaterThan(2);
      for (const q of l.path) expect(Math.abs(off[line](paintedPitch(0, q))), `${line} on its paint`).toBeLessThan(1e-6);
      if (dropped) DROPS[line]!.forEach((p, i) => close(l.dots[i].image, painted(0, p)));
    }
  }
  const one = () => lay(START, "near", ...DROPS.near!);
  const two = () => lay(one(), "halfway", ...DROPS.halfway!);
  const three = () => lay(two(), "left", ...DROPS.left!);
  const four = () => lay(three(), "far", ...DROPS.far!);
  const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  it("a line you have placed stays on its paint when you place the next", () => {
    // Negative control: on the estimated ground the painted near touchline and halfway line are not square.
    const d = (a: Plan, b: Plan) => [b[0] - a[0], b[1] - a[1]], n = d(plant(0, [0.2, 0]), plant(0, [0.7, 0])), h = d(plant(0, [0.5, 0.1]), plant(0, [0.5, 0.8]));
    expect(Math.abs(n[0] * h[0] + n[1] * h[1]) / Math.hypot(...n) / Math.hypot(...h)).toBeGreaterThan(0.01);
    onPaint(one(), ["near"]);
    onPaint(two(), ["near", "halfway"]);
    onPaint(three(), ["near", "halfway", "left"]);
  });
  it("a line you have not placed runs alongside the placed line of its pair", () => {
    const view = linesInView(G, poseAt(0), two()), plan = (line: LineName) => view.find(l => l.line === line)!.path.map(q => toPlan(G, poseAt(0), q)!);
    const along = (line: LineName) => { const p = plan(line), a = p[0], b = p[p.length - 1]; return [(b[0] - a[0]) / Math.hypot(b[0] - a[0], b[1] - a[1]), (b[1] - a[1]) / Math.hypot(b[0] - a[0], b[1] - a[1])]; };
    const skew = (a: number[], b: number[]) => Math.abs(a[0] * b[1] - a[1] * b[0]);
    expect(skew(along("far"), along("near"))).toBeLessThan(1e-6);
    expect(skew(along("left"), along("halfway"))).toBeLessThan(1e-6);
    // Negative control: the two pairs are not square to each other here.
    expect(Math.abs(along("near")[0] * along("halfway")[0] + along("near")[1] * along("halfway")[1])).toBeGreaterThan(0.01);
  });
  it("four placed lines fix the pitch exactly, the fifth follows, and it holds as the camera moves", () => {
    const model = buildMarkers(DATA, [lineMark(G, 0, four())!])!;
    for (const t of [0, 3, 6]) for (const p of [[0, 0], [1, 0], [1, 1], [0, 1], [1, 0.5], [0.5, 0.5], [0.25, 0.7]] as Point[]) close(markerPointsAt(model, t, [p])![0], painted(t, p), 5);
    // Negative control: the nearest rectangle on the estimated ground misses the paint.
    const rough = markerPointsAt(buildMarkers(DATA, [lineMark(G, 0, START)!])!, 0, PITCH_CORNERS)!;
    expect(Math.max(...PITCH_CORNERS.map((p, i) => gap(rough[i]!, painted(0, p))))).toBeGreaterThan(0.005);
  });
  it("reopens as it was saved: the lines, the dots you placed, and nothing moves on saving again", () => {
    const s = three(), mark = lineMark(G, 0, s)!, back = markState(G, mark)!;
    expect(back.touched).toEqual(s.touched);
    // The near touchline's dots were dropped inside the pitch: they come back where they were.
    back.dots.near!.forEach((p, i) => { expect(p[0]).toBeCloseTo(s.dots.near![i][0], 6); expect(p[1]).toBeCloseTo(s.dots.near![i][1], 6); });
    // A dot dropped beyond the far touchline as drawn (the left goal line's second) comes back at the pitch's end of its line.
    for (const line of s.touched) { expect(back.dots[line]).toHaveLength(2); for (const p of back.dots[line]!) expect(Math.abs(off[line](paintedPitch(0, toImage(G, poseAt(0), p)!)))).toBeLessThan(1e-6); }
    onPaint(back, ["near", "halfway", "left"], false);
    const ends = (x: EditState) => linesInView(G, poseAt(0), x).map(l => [l.path[0], l.path[l.path.length - 1]]);
    ends(back).forEach((pair, i) => pair.forEach((p, j) => close(p, ends(s)[i][j])));
    // With only two lines placed, the three that follow them come back where they were too.
    const fewer = two(), reopened = markState(G, lineMark(G, 0, fewer)!)!;
    ends(reopened).forEach((pair, i) => pair.forEach((p, j) => close(p, ends(fewer)[i][j])));
    const again = lineMark(G, 0, back)!;
    expect(again.landmarks!.map(l => l.name)).toEqual(mark.landmarks!.map(l => l.name));
    again.landmarks!.forEach((l, i) => { close(l.image, mark.landmarks![i].image); close(l.pitch, mark.landmarks![i].pitch); });
  });
  it("saving at another moment, with no line placed there, leaves a mark exactly as it was", () => {
    const mark = lineMark(G, 0, four())!;
    const later: EditState = { rect: TRUE, touched: [], dots: {} };
    const out = resolveLineMarks(G, [mark], { time_s: 6, state: later })!;
    expect(out.map(k => k.time_s)).toEqual([0, 6]);
    expect(out[0]).toEqual(mark);
  });
  it("ignores a drag that would cross two placed lines inside the pitch", () => {
    // The far touchline dragged across the near one between the left goal line and the halfway line, all three placed.
    const from: EditState = { rect: TRUE, touched: ["near", "left", "halfway"], dots: { near: [planOf([0.2, 0]), planOf([0.8, 0])], left: [planOf([0, 0.2]), planOf([0, 0.8])], halfway: [planOf([0.5, 0.2]), planOf([0.5, 0.8])] } };
    const view = linesInView(G, poseAt(0), from), far = view.find(l => l.line === "far")!;
    expect(dragLine(from, { line: "far", index: 0, dots: far.dots.map(d => d.plan), to: planOf([0.2, -0.3]) }, anchorsOf(view))).toBe(from);
    // Negative control: the same dot dropped on the far side of the near touchline is taken.
    expect(dragLine(from, { line: "far", index: 0, dots: far.dots.map(d => d.plan), to: planOf([0.2, 0.9]) }, anchorsOf(view))).not.toBe(from);
  });
  it("a dot always follows the pointer: where laying the line through its other dot would fold the pitch, the line slides instead", () => {
    // Near touchline and left goal line placed. The halfway line's near dot is dragged left, to where the
    // line through its other dot would cross the left goal line inside the pitch.
    const from: EditState = { rect: TRUE, touched: ["near", "left"], dots: { near: [planOf([0.2, 0]), planOf([0.8, 0])], left: [planOf([0, 0.2]), planOf([0, 0.8])] } };
    const view = linesInView(G, poseAt(0), from), start = view.find(l => l.line === "halfway")!.dots.map(d => d.plan), to = planOf([0.3, 0.5]);
    const out = dragLine(from, { line: "halfway", index: 0, dots: start, to }, anchorsOf(view));
    expect(out).not.toBe(from);
    expect(out.dots.halfway![0]).toEqual(to);
    // The other dot moved with it, so the line kept its direction...
    expect(out.dots.halfway![1][0]).toBeCloseTo(start[1][0] + to[0] - start[0][0], 9);
    expect(out.dots.halfway![1][1]).toBeCloseTo(start[1][1] + to[1] - start[0][1], 9);
    // ...and the placed lines did not move.
    expect(out.dots.near).toEqual(from.dots.near);
    expect(out.dots.left).toEqual(from.dots.left);
    // Negative control: a drop that keeps the pitch whole lays the line through the other dot, which stays put.
    const laid = dragLine(from, { line: "halfway", index: 0, dots: start, to: planOf([0.45, 0.2]) }, anchorsOf(view));
    expect(laid.dots.halfway![1]).toEqual(start[1]);
  });
  describe("two moments where the camera's solved position disagrees", () => {
    /* The camera's position is solved moment by moment and is never quite the same twice: on the Hudl
     * reference run the same painted line, carried from one marked moment to another 32 seconds on,
     * lands 40 to 90 pixels of 1920 away from where it is painted there. So what you place at a moment
     * is the truth for that moment, and another moment's dots may only supply a line this one never placed. */
    const SLIP = mul(turn(2, 0.03), turn(0, 0.012)), M_LATER = mul(M_TIPPED, SLIP);
    /** Where the later moment's camera position puts pitch point p, as a ground point. */
    const later = ([u, v]: Point): Plan => { const q = apply(mul(inv(poseAt(0)), inv(M_LATER)), [u, v, 1]); return toPlan(G, poseAt(0), [q[0] / q[2], q[1] / q[2]])!; };
    // Looking left at 0 s: both touchlines, the left goal line and the halfway line.
    const leftView: EditState = { rect: START.rect, touched: ["near", "far", "left", "halfway"], dots: {
      near: [plant(0, [0.05, 0]), plant(0, [0.45, 0])], far: [plant(0, [0.05, 1]), plant(0, [0.45, 1])], left: [plant(0, [0, 0.2]), plant(0, [0, 0.8])], halfway: [plant(0, [0.5, 0.2]), plant(0, [0.5, 0.8])] } };
    // Looking right at 6 s: far touchline, halfway line and right goal line; the near touchline, out of view, was left well out.
    const rightView: EditState = { rect: { ...START.rect, near: START.rect.near - 0.5 }, touched: ["far", "halfway", "right"], dots: {
      far: [later([0.55, 1]), later([0.95, 1])], halfway: [later([0.5, 0.2]), later([0.5, 0.8])], right: [later([1, 0.2]), later([1, 0.8])] } };
    const alone = lineMark(G, 0, leftView)!;
    const both = resolveLineMarks(G, [alone], { time_s: 6, state: rightView })!;
    /** The pitch position a mark gives a ground point at its own moment. */
    const pitchAt = (mark: PitchKeyframe, dot: Plan): Point => { const i = toImage(G, poseAt(mark.time_s), dot)!, q = apply(mul(markerMatrixAt(buildMarkers(DATA, [mark])!, mark.time_s), poseAt(mark.time_s)), [i[0], i[1], 1]); return [q[0] / q[2], q[1] / q[2]]; };
    it("every line stays exactly on the dots dropped at its own moment", () => {
      // Negative control: the two moments disagree about the lines both saw, by over 1% of the pitch on
      // the far touchline and half a percent on the halfway line.
      expect(Math.abs(off.far(pitchAt(alone, rightView.dots.far![1])))).toBeGreaterThan(0.01);
      expect(Math.abs(off.halfway(pitchAt(alone, rightView.dots.halfway![0])))).toBeGreaterThan(0.005);
      expect(both.map(k => k.time_s)).toEqual([0, 6]);
      for (const line of leftView.touched) for (const dot of leftView.dots[line]!) expect(Math.abs(off[line](pitchAt(both[0], dot))), `${line} at 0 s`).toBeLessThan(1e-6);
      for (const line of rightView.touched) for (const dot of rightView.dots[line]!) expect(Math.abs(off[line](pitchAt(both[1], dot))), `${line} at 6 s`).toBeLessThan(1e-6);
    });
    it("a mark that fixed its pitch with four lines is not changed by a later one", () => {
      expect(both[0]).toEqual(alone);
    });
    it("a line placed at only one of them is passed to the other, through the middle of its dots", () => {
      const [a, b] = leftView.dots.near!, middle: Plan = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      expect(Math.abs(off.near(pitchAt(both[1], middle)))).toBeLessThan(1e-6);
      // Negative control: saved on its own, the later mark's near touchline is well away from there.
      expect(Math.abs(off.near(pitchAt(lineMark(G, 6, rightView)!, middle)))).toBeGreaterThan(0.05);
    });
    it("both reopen with the dots where they were dropped, and saving again moves nothing", () => {
      for (const [mark, view] of [[both[0], leftView], [both[1], rightView]] as const) {
        const saved = markState(G, mark)!;
        expect(saved).toBeTruthy();
        expect(saved.touched).toEqual(view.touched);
        for (const line of view.touched) saved.dots[line]!.forEach((p, i) => { expect(p[0]).toBeCloseTo(view.dots[line]![i][0], 6); expect(p[1]).toBeCloseTo(view.dots[line]![i][1], 6); });
      }
      const again = resolveLineMarks(G, both, { time_s: 6, state: markState(G, both[1])! })!;
      again.forEach((k, i) => k.landmarks!.forEach((l, j) => { expect(l.name).toBe(both[i].landmarks![j].name); close(l.image, both[i].landmarks![j].image); close(l.pitch, both[i].landmarks![j].pitch); }));
    });
  });
  it("opening at another moment starts from the lines of the nearest line mark, exactly where the pitch is drawn there", () => {
    const first = lineMark(G, 0, four())!, other = lineMark(G, 8, three())!;
    // 3 s is nearer the mark at 0 s than the one at 8 s.
    const at3 = openState(G, undefined, [first, other], 3)!;
    expect(at3.touched).toEqual(four().touched);
    const view = linesInView(G, poseAt(3), at3);
    for (const line of ["near", "far", "left", "halfway"] as LineName[]) for (const q of view.find(v => v.line === line)!.path) expect(Math.abs(off[line](paintedPitch(3, q))), `${line} at 3 s`).toBeLessThan(1e-6);
    // Negative control: the nearest rectangle on the estimated ground, where the editor used to open, misses the paint.
    const rough = linesInView(G, poseAt(3), state(rectOfMatrix(G, mul(M_TIPPED, [1, 0, 0, 0, 1, 0, 0, 0, 1]))!));
    expect(Math.max(...rough.flatMap(l => l.path.map(q => Math.abs(off[l.line](paintedPitch(3, q))))))).toBeGreaterThan(0.005);
    // A mark saved at the moment itself is the one reopened, and with no line mark the pitch as drawn is the start.
    expect(openState(G, undefined, [first, other], 8)!.touched).toEqual(three().touched);
    expect(openState(G, undefined, [{ time_s: 2, corners: PITCH_CORNERS.map(p => truth(2, p)) }], 5)!.touched).toEqual([]);
  });
  it("saves two points for a line whose dots both lie past the end of the pitch", () => {
    const mark = lineMark(G, 2, { rect: TRUE, touched: ["near"], dots: { near: [planOf([1.1, 0]), planOf([1.3, 0])] } })!;
    const near = mark.landmarks!.filter(l => l.name!.startsWith("Near touchline"));
    expect(near).toHaveLength(2);
    expect(Math.abs(near[0].pitch[0] - near[1].pitch[0])).toBeGreaterThanOrEqual(0.05);
    for (const l of near) { expect(l.pitch[1]).toBe(0); close(l.image, truth(2, l.pitch)); }
    expect(markState(G, mark)!.dots.near).toHaveLength(2);
  });
});

describe("where the editor starts", () => {
  const motion = realMotion();
  const review = (extra: Partial<Review>): Review => ({ revision: 1, source_sha256: HASH, events: [], identities: [], reviewed_intervals: [], review_complete: false, track_labels: [], group_labels: [], rejected_suggestions: [], ...extra });
  it("is the pitch your marks place, when you have marked it", () => {
    const camera = labCamera(motion, atlas(), review({ pitch_keyframes: [lineMark(G, 2, state(TRUE))!] }), HASH)!;
    const start = startRect(G, camera, 5)!;
    for (const k of ["angle", "left", "right", "near", "far"] as const) expect(start[k]).toBeCloseTo(TRUE[k], 5);
  });
  it("is the accepted outline's rectangle on the ground, when only an outline places the pitch", () => {
    // An outline accepted on the atlas: the true pitch corners, as atlas points.
    const points = PITCH_CORNERS.map(p => rayPanorama(DATA, [p[0] * 60 - 30, 10, p[1] * 40 + 20]));
    const camera = labCamera(motion, atlas(), review({ pitch_panorama: { panorama_id: ID, points, accepted: true } }), HASH)!;
    const start = startRect(G, camera, 5)!;
    expect(start.right - start.left).toBeCloseTo(6, 3);
    expect(start.far - start.near).toBeCloseTo(4, 3);
  });
  it("is a rectangle in front of the camera when nothing places the pitch yet", () => {
    const camera = labCamera(motion, atlas(), review({}), HASH)!;
    const start = startRect(G, camera, 5)!;
    expect(start.right).toBeGreaterThan(start.left);
    expect(start.far).toBeGreaterThan(start.near);
    // Every line of it can be reached in the picture at that moment.
    expect(linesInView(G, poseAt(5), state(start)).every(l => l.dots.length > 0)).toBe(true);
  });
});

describe("line marks ride the camera's frame-to-frame motion", () => {
  /* The registered poses here are right up to 4 s and turned after it, as on the Hudl reference run,
   * where two moments' poses disagree by more than the lines can bear. The frame-to-frame motion is true. */
  const slipped = slippedAtlas(4);
  const review = (extra: Partial<Review>): Review => ({ revision: 1, source_sha256: HASH, events: [], identities: [], reviewed_intervals: [], review_complete: false, track_labels: [], group_labels: [], rejected_suggestions: [], ...extra });
  const corner: PitchKeyframe = { time_s: 2, corners: PITCH_CORNERS.map(p => truth(2, p)) };
  const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  it("a saved line mark holds where the registered poses have slipped", () => {
    const g = lineGround(posesOf(labCamera(realMotion(), slipped, review({}), HASH)))!;
    const mark = lineMark(g, 2, state(rectOfMatrix(g, M_TRUE)!))!;
    const drawn = outlineAt(labCamera(realMotion(), slipped, review({ pitch_keyframes: [mark] }), HASH)!, [], 6)!;
    PITCH_CORNERS.forEach((p, i) => close(drawn[i], truth(6, p), 5));
    // Negative control: an ordinary corner mark at the same moment follows the registered poses, and is off at 6 s.
    const old = outlineAt(labCamera(realMotion(), slipped, review({ pitch_keyframes: [corner] }), HASH)!, [], 6)!;
    expect(Math.max(...PITCH_CORNERS.map((p, i) => gap(old[i], truth(6, p))))).toBeGreaterThan(0.02);
  });
  it("the editor opens on the pitch as it is drawn, though that was placed through the registered poses", () => {
    const camera = labCamera(realMotion(), slipped, review({ pitch_keyframes: [corner] }), HASH)!;
    const g = lineGround(posesOf(camera))!, start = startRect(g, camera, 6)!, drawn = outlineAt(camera, [], 6)!;
    const near = lineEnds(start, "near"), far = lineEnds(start, "far");
    [near[0], near[1], far[1], far[0]].forEach((p, i) => close(toImage(g, panoramaMatrixAt(g.data, 6)!, p), drawn[i], 5));
  });
  it("without camera motion on the registration's sample times, the editor and its marks keep the registered poses", () => {
    const other: CameraMotion = { times: [0, 4, 8], steps: [[1, 0, 0, 0, 1, 0, 0, 0, 1], [1, 0, 0, 0, 1, 0, 0, 0, 1]], cuts: [false, false], source_sha256: HASH };
    const camera = labCamera(other, atlas(), review({ pitch_keyframes: [lineMark(G, 2, state(TRUE))!] }), HASH)!;
    const drawn = outlineAt(camera, [], 6)!;
    PITCH_CORNERS.forEach((p, i) => close(drawn[i], truth(6, p), 5));
    expect(panoramaMatrixAt(posesOf(camera)!, 6)).toEqual(poseAt(6));
  });
});
