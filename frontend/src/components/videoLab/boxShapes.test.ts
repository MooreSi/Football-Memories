import { describe, expect, it } from "vitest";
import { inQuad, boxShapeAt, defaultQuads, joinMarks, mirrored, quadsAt, restated, splitMarks, validQuad, type BoxShape, type Quad } from "./boxShapes";
import { automaticMarks, labCamera } from "./decisions";
import { matrixAt } from "./pitchPlace.testdata";
import type { Camera, PitchKeyframe } from "./pitch";
import { HASH, atlas, motion, truth } from "./syntheticCamera.testdata";
import { asReview, reviewBody } from "./useLabData";

/* Spec 1480: a penalty box you shaped is saved among the pitch marks (the review has no field for
 * it) and must never be read as one: the automatic pitch and the marks you placed stay in charge. */
const SIZE = { length_m: 60, width_m: 40 };
const CORNERS: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];
const mark = (t: number, shift = 0): PitchKeyframe => ({ time_s: t, corners: CORNERS.map(([u, v]) => truth(t, [u + shift, v])) });
const camera = (marks: PitchKeyframe[]): Camera => labCamera(motion(), atlas(), asReview({ source_sha256: HASH, pitch_keyframes: marks }), HASH)!;
const right: Quad = [[1, 0.25], [0.7812, 0.3], [0.8255, 0.72], [1.0123, 0.7]], left: Quad = [[0, 0.3], [0.15, 0.31], [0.16, 0.7], [-0.01, 0.69]];
const near = (a: Quad, b: Quad, digits = 4) => a.forEach((p, i) => p.forEach((v, k) => expect(v).toBeCloseTo(b[i][k], digits)));

describe("saving a box shape", () => {
  const pitch = [mark(0), mark(4)], shape = boxShapeAt(camera(pitch), pitch, 2, { Right: right, Left: left })!;

  it("goes out as a pitch mark the review accepts and comes back as the shape", () => {
    const sent = joinMarks(pitch, [shape]);
    expect(sent.map(k => k.time_s)).toEqual([0, 2, 4]);
    const saved = sent[1];
    expect(saved.fit_corner_indices).toEqual([]);
    expect(saved.corners).toHaveLength(4);
    expect(saved.landmarks!.length).toBeGreaterThanOrEqual(4);
    expect(saved.landmarks!.length).toBeLessThanOrEqual(28);
    for (const l of saved.landmarks!) {
      expect(l.name!.length).toBeLessThanOrEqual(80);
      expect(l.pitch.every(v => v >= 0 && v <= 1)).toBe(true);
      expect(l.image.every(v => v >= -2 && v <= 3)).toBe(true);
    }
    const back = splitMarks(JSON.parse(JSON.stringify(sent)) as PitchKeyframe[]);
    expect(back.marks).toEqual(pitch);
    expect(back.shapes).toHaveLength(1);
    near(back.shapes[0].quads.Right!, right); near(back.shapes[0].quads.Left!, left);
  });

  it("is kept apart from the pitch marks in the lab's review, and sent with them", () => {
    const loaded = asReview({ source_sha256: HASH, pitch_keyframes: joinMarks([], [shape]) });
    expect(loaded.pitch_keyframes).toEqual([]);
    expect(loaded.box_shapes).toHaveLength(1);
    const body = reviewBody(loaded);
    expect(body.pitch_keyframes).toHaveLength(1);
    expect(body).not.toHaveProperty("box_shapes");
    // A review with no shapes is sent exactly as before.
    expect(reviewBody(asReview({ source_sha256: HASH, pitch_keyframes: pitch })).pitch_keyframes).toEqual(pitch);
  });

  it("leaves the automatic pitch in charge", () => {
    const fitted = { ...motion(), pitch_calibration: { method: "painted_lines", keyframes: pitch } };
    expect(automaticMarks(fitted, asReview({ source_sha256: HASH, pitch_keyframes: joinMarks([], [shape]) }), HASH)).toBe(pitch);
  });

  it("moves by a millisecond when a pitch mark has that moment (one mark a moment)", () => {
    const at4 = { ...shape, time_s: 4 }, sent = joinMarks(pitch, [at4]), times = sent.map(k => Math.round(k.time_s * 1000));
    expect(new Set(times).size).toBe(3);
    expect(splitMarks(sent).marks).toEqual(pitch);
    expect(Math.abs(splitMarks(sent).shapes[0].time_s - 4)).toBeLessThanOrEqual(0.0021);
  });

  it("cannot be made where the camera has no pose", () => {
    expect(boxShapeAt(camera(pitch), pitch, 99, { Right: right })).toBeNull();
  });
});

describe("the boxes at a moment", () => {
  const base = defaultQuads(SIZE), a: Quad = [[1, 0.3], [0.8, 0.3], [0.8, 0.7], [1, 0.7]], b: Quad = [[1, 0.2], [0.7, 0.2], [0.7, 0.8], [1, 0.8]];
  const shapes: BoxShape[] = [{ time_s: 6, anchors: [], quads: { Right: b } }, { time_s: 2, anchors: [], quads: { Right: a } }, { time_s: 4, anchors: [], quads: { Left: left } }];
  it("hold before the first moment set and after the last, and move evenly between two", () => {
    expect(quadsAt(base, shapes, 0).Right).toEqual(a);
    expect(quadsAt(base, shapes, 9).Right).toEqual(b);
    near(quadsAt(base, shapes, 4).Right, [[1, 0.25], [0.75, 0.25], [0.75, 0.75], [1, 0.75]], 9);
  });
  it("change only the end that was set", () => {
    expect(quadsAt(base, shapes.slice(0, 2), 4).Left).toEqual(base.Left);
    expect(quadsAt(base, shapes, 4).Left).toEqual(left);
  });
  it("start as the FA box: 9 x 16 m on this pitch, mirrored at the other end", () => {
    near(base.Left, [[0, 0.3], [0.15, 0.3], [0.15, 0.7], [0, 0.7]], 9);
    near(mirrored(base.Left), base.Right, 9);
  });
});

describe("a shape when the pitch is corrected afterwards", () => {
  it("stays where it was put in the picture", () => {
    const before = [mark(2)], after = [mark(2, 0.06)];
    const shape = boxShapeAt(camera(before), before, 2, { Right: right })!, [moved] = restated(camera(after), after, [shape]);
    const was = matrixAt(camera(before), before, 2), now = matrixAt(camera(after), after, 2);
    right.forEach((p, i) => { const x = was(p), y = now(moved.quads.Right![i]); expect(Math.hypot(x[0] - y[0], x[1] - y[1])).toBeLessThan(1e-6); });
    expect(moved.quads.Right![1][0]).not.toBeCloseTo(right[1][0], 2);
  });
  it("is the same shape while the pitch has not moved", () => {
    const marks = [mark(2)], shape = boxShapeAt(camera(marks), marks, 2, { Right: right })!;
    expect(restated(camera(marks), marks, [shape])[0]).toBe(shape);
  });
});

describe("a box that could be one", () => {
  it("is in front of its goal line, near side nearer than far, and no deeper than half the pitch", () => {
    expect(validQuad("Right", right)).toBe(true);
    expect(validQuad("Left", left)).toBe(true);
    expect(validQuad("Right", left)).toBe(false);
    expect(validQuad("Right", [[1, 0.7], [0.8, 0.7], [0.8, 0.3], [1, 0.3]])).toBe(false);
    expect(validQuad("Left", [[0, 0.3], [0.8, 0.3], [0.8, 0.7], [0, 0.7]])).toBe(false);
    expect(validQuad("Left", [[0, 0.3], [NaN, 0.3], [0.2, 0.7], [0, 0.7]])).toBe(false);
  });
});

it("counts a point in a box only between its near and far sides, at either end", () => {
  const { Left, Right } = defaultQuads({ length_m: 60, width_m: 40 }), nearV = Left[0][1], farV = Left[3][1];
  for (const [side, quad, u] of [["Left", Left, 0.05], ["Right", Right, 0.95]] as const) {
    expect(inQuad(side, quad, [u, 0.5])).toBe(true);
    expect(inQuad(side, quad, [u, nearV - 0.02])).toBe(false);
    expect(inQuad(side, quad, [u, farV + 0.02])).toBe(false);
    expect(inQuad(side, quad, [1 - u, 0.5])).toBe(false);
  }
});
