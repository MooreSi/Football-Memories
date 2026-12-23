import { describe, expect, it } from "vitest";
import { boxHandles, moveBox, onPitch as ground, type Hold } from "./boxEdit";
import { defaultQuads, type Quad } from "./boxShapes";
import { inverse, project, type Point } from "./landmarks";
import { matrixAt } from "./pitchPlace.testdata";
import { unitPitchAt } from "./pitchPlace";
import type { Camera, PitchKeyframe } from "./pitch";
import { labCamera } from "./decisions";
import { HASH, atlas, motion, truth } from "./syntheticCamera.testdata";
import { asReview } from "./useLabData";

/* Spec 1480: fitting one penalty box to its paint on the paused picture. The camera sees part of the
 * pitch, so a box is often half out of the picture. */
const MARKS: PitchKeyframe[] = [{ time_s: 0, corners: ([[0, 0], [1, 0], [1, 1], [0, 1]] as Point[]).map(p => truth(0, p)) }];
const CAMERA: Camera = labCamera(motion(), atlas(), asReview({ source_sha256: HASH, pitch_keyframes: MARKS }), HASH)!;
const T = unitPitchAt(CAMERA, MARKS, 8)!, picture = matrixAt(CAMERA, MARKS, 8), onPitch = (p: Point) => project(T, p);
const RIGHT = defaultQuads({ length_m: 60, width_m: 40 }).Right;
const apart = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const inside = (p: Point) => p.every(v => v >= 0 && v <= 1);
const by = (p: Point, dx: number, dy: number): Point => [p[0] + dx, p[1] + dy];
const drop = (q: Quad, hold: Hold, to: Point) => moveBox(T, "Right", q, hold, to);

describe("dragging a box on the picture", () => {
  it("offers every corner in the picture, each where it is drawn", () => {
    const { corners } = boxHandles(T, RIGHT), seen = RIGHT.map(picture).map(inside);
    expect(seen.some(Boolean)).toBe(true);
    expect(corners.map(c => c.index)).toEqual([0, 1, 2, 3].filter(i => seen[i]));
    for (const c of corners) expect(apart(c.image, picture(RIGHT[c.index]))).toBeLessThan(1e-9);
  });

  it("moves one corner to where it is dropped and nothing else", () => {
    const [c] = boxHandles(T, RIGHT).corners, to = by(c.image, 0.01, 0.015), next = drop(RIGHT, c.hold, to)!;
    expect(apart(picture(next[c.index]), to)).toBeLessThan(1e-9);
    for (const i of [0, 1, 2, 3]) if (i !== c.index) expect(next[i]).toEqual(RIGHT[i]);
  });

  it("moves a side with both its corners, keeping its direction on the pitch", () => {
    const front = boxHandles(T, RIGHT).sides.find(s => s.side === 1)!, to = by(front.image, 0.02, 0), next = drop(RIGHT, front.hold, to)!;
    const d = [next[1][0] - RIGHT[1][0], next[1][1] - RIGHT[1][1]];
    expect(d[0]).not.toBeCloseTo(0, 3);
    expect(next[2][0] - RIGHT[2][0]).toBeCloseTo(d[0], 9);
    expect(next[2][1] - RIGHT[2][1]).toBeCloseTo(d[1], 9);
    expect([next[0], next[3]]).toEqual([RIGHT[0], RIGHT[3]]);
  });

  it("moves the whole box by its middle", () => {
    const { middle } = boxHandles(T, RIGHT), next = drop(RIGHT, middle!.hold, by(middle!.image, -0.02, 0.01))!;
    const d = next.map((p, i) => [p[0] - RIGHT[i][0], p[1] - RIGHT[i][1]]);
    for (const m of d) { expect(m[0]).toBeCloseTo(d[0][0], 9); expect(m[1]).toBeCloseTo(d[0][1], 9); }
    expect(Math.hypot(...d[0])).toBeGreaterThan(0.001);
  });

  it("gives a side a handle at the picture's edge where its corner is out of sight, which turns the side", () => {
    // Zoomed on the front line of the right box: its near front corner is below the picture.
    const zoom = (() => { const c = picture(RIGHT[2]), k = 0.12, x0 = c[0] - k / 2, y0 = c[1] - k / 3; return [k, 0, x0, 0, k, y0, 0, 0, 1]; })();
    const Z = [0, 1, 2].flatMap(r => [0, 1, 2].map(c => T[r * 3] * zoom[c] + T[r * 3 + 1] * zoom[3 + c] + T[r * 3 + 2] * zoom[6 + c]));
    const view = (p: Point) => project(inverse(Z), p), handles = boxHandles(Z, RIGHT);
    expect(handles.corners.map(c => c.index)).toEqual([2]);
    const edge = handles.edges.find(e => e.side === 1 && e.corner === 1)!;
    expect(handles.edges.map(e => e.corner)).not.toContain(2); // in sight: dragged itself
    expect(inside(edge.image)).toBe(true);
    const to = by(edge.image, 0.05, 0), next = moveBox(Z, "Right", RIGHT, edge.hold, to)!;
    // The corner in sight stays; the front line now runs through the drop; the hidden corner is still on the near side line.
    expect(next[2]).toEqual(RIGHT[2]);
    const [a, b, p] = [view(next[1]), view(next[2]), to];
    expect(Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / apart(a, b)).toBeLessThan(1e-6);
    expect(next[1][1]).toBeCloseTo(RIGHT[1][1], 6);
    expect(next[1][0]).not.toBeCloseTo(RIGHT[1][0], 3);
  });

  it("refuses a move that makes no box, or a drop above the horizon", () => {
    const corner = (i: number): Hold => ({ kind: "corner", index: i });
    expect(drop(RIGHT, corner(1), picture([0.2, 0.3]))).toBeNull();
    expect(drop(RIGHT, corner(1), picture([0.85, 0.9]))).toBeNull();
    expect(drop(RIGHT, corner(1), [0.5, -3])).toBeNull();
  });

  it("offers nothing for a box out of the picture", () => {
    const off = boxHandles(T, defaultQuads({ length_m: 60, width_m: 40 }).Left), seen = defaultQuads({ length_m: 60, width_m: 40 }).Left.map(picture).some(inside);
    expect(seen).toBe(false);
    expect(off).toMatchObject({ corners: [], edges: [], sides: [], middle: null });
    expect(onPitch(picture([0.5, 0.5]))[0]).toBeCloseTo(0.5, 9);
  });

  it("knows no pitch above the horizon", () => {
    const horizon = (x: number) => -(T[6] * x + T[8]) / T[7], down = Math.sign(T[7]);
    expect(ground(T, [0.5, horizon(0.5) + 0.2 * down])).not.toBeNull();
    expect(ground(T, [0.5, horizon(0.5) - 0.2 * down])).toBeNull();
  });
});
