import { describe, expect, it } from "vitest";
import { labCamera } from "./decisions";
import { PITCH_CORNERS, type Point } from "./landmarks";
import type { Review } from "./labTypes";
import { drawnState, lineMarkers, seenLines } from "./lineMarkModel";
import { panoramaMatrixAt } from "./panorama";
import { outlineAt, type PitchKeyframe } from "./pitch";
import { buildMarkers, markerPointsAt } from "./pitchMarkers";
import { lineGround, lineMark, linesInView, markLines, openState, posesOf, rectOfMatrix, resolveLineMarks, toPlan, type EditState, type LineName, type Plan } from "./pitchLines";
import { atlas, HASH, M_TRUE, motion, truth } from "./syntheticCamera.testdata";

/* Owner, 3 December 2026 (261108 U11 v Stoke): the pitch set on the video "doesn't scale and dynamically
 * adjust/update as the camera pans". Each line mark was drawn as a whole pitch and the marks blended by
 * time, and a mark also carried lines that were out of the picture when it was saved (the editor opened
 * on the nearest mark's lines and kept them all): stale lines, 1.5 picture-widths off screen, held as
 * placed. Here a line is taken only from the marks where it was in the picture, and the pitch at each
 * moment is fitted to every line at once, nearest moments first. Synthetic camera panning right and
 * zooming in over 8 s; its frame-to-frame motion is exact. */
const DATA = atlas(), G = lineGround(DATA)!, TRUE = rectOfMatrix(G, M_TRUE)!;
const poseAt = (t: number) => panoramaMatrixAt(DATA, t)!;
const planAt = (t: number, p: Point): Plan => toPlan(G, poseAt(t), truth(t, p))!;
const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const review = (marks: PitchKeyframe[]): Review => ({ revision: 1, source_sha256: HASH, events: [], identities: [], reviewed_intervals: [], review_complete: false, track_labels: [], group_labels: [], rejected_suggestions: [], pitch_keyframes: marks });
/** How far the drawn pitch's corners and halfway ends are from the real ones at a moment (share of the picture). */
const worst = (draw: (t: number, points: Point[]) => (Point | null)[] | null, t: number) => {
  const points: Point[] = [...PITCH_CORNERS, [0.5, 0], [0.5, 1]], at = draw(t, points)!;
  return Math.max(...points.map((p, i) => gap(at[i]!, truth(t, p))));
};

// 0 s: you place the far touchline and the left goal line; the rest of that pitch is a guess, its right goal line well out.
const early: EditState = { rect: { ...TRUE, right: TRUE.right + 1, near: TRUE.near - 0.6 }, touched: ["far", "left"], dots: { far: [planAt(0, [0.2, 1]), planAt(0, [0.6, 1])], left: [planAt(0, [0, 0.3]), planAt(0, [0, 0.8])] } };
// 8 s: the editor opened on the 0 s lines; you place the near touchline and the right goal line. Its left
// goal line, off the picture, is a stale one (a tenth of the pitch out) and was saved with the rest.
const stale = (p: Point): Plan => planAt(8, [p[0] - 0.1, p[1]]);
const late: EditState = { rect: TRUE, touched: ["left", "near", "right"], dots: { left: [stale([0, 0.3]), stale([0, 0.8])], near: [planAt(8, [0.3, 0]), planAt(8, [0.8, 0])], right: [planAt(8, [1, 0.3]), planAt(8, [1, 0.8])] } };
const A = lineMark(G, 0, early)!, B = lineMark(G, 8, late)!;

describe("a line mark is evidence only for the lines in its picture", () => {
  it("knows which saved lines were in the picture", () => {
    expect(markLines(B)).toEqual(["left", "near", "right"]);
    expect(seenLines(A)).toEqual(["far", "left"]);
    // The left goal line saved at 8 s lies wholly off the picture.
    expect(seenLines(B)).toEqual(["near", "right"]);
  });
  it("places every line where it was seen, at every moment, and follows the camera's pan and zoom", () => {
    const model = lineMarkers(DATA, [A, B])!;
    expect(model).toBeTruthy();
    for (const t of [0, 1, 2, 3, 4, 5, 6, 7, 8]) expect(worst((at, p) => markerPointsAt(model, at, p), t), `at ${t} s`).toBeLessThan(1e-5);
    // Negative control: drawn as two whole pitches blended by time, the stale and guessed lines pull it off.
    const old = buildMarkers(DATA, [A, B])!;
    expect(worst((at, p) => markerPointsAt(old, at, p), 4)).toBeGreaterThan(0.02);
    expect(worst((at, p) => markerPointsAt(old, at, p), 8)).toBeGreaterThan(0.02);
  });
  it("is what the Lab draws for a run whose pitch marks are line marks", () => {
    const camera = labCamera(motion(), atlas(), review([A, B]), HASH)!;
    for (const t of [2, 4, 6]) {
      const drawn = outlineAt(camera, [], t)!;
      PITCH_CORNERS.forEach((p, i) => expect(gap(drawn[i], truth(t, p)), `corner ${i} at ${t} s`).toBeLessThan(1e-5));
    }
  });
  it("keeps exactly what was placed at a moment, where two moments disagree about a line", () => {
    // 4 s: the near touchline placed a twentieth of the pitch further out than at 8 s.
    const mid = lineMark(G, 4, { rect: TRUE, touched: ["near"], dots: { near: [planAt(4, [0.3, -0.05]), planAt(4, [0.8, -0.05])] } })!;
    const model = lineMarkers(DATA, [A, mid, B])!;
    const near = (t: number) => markerPointsAt(model, t, [[0.5, 0]])![0]!;
    expect(gap(near(4), truth(4, [0.5, -0.05]))).toBeLessThan(1e-5);
    expect(gap(near(8), truth(8, [0.5, 0]))).toBeLessThan(1e-5);
    // Between them it moves from one to the other, never past either.
    const t6 = near(6), from = truth(6, [0.5, -0.05]), to = truth(6, [0.5, 0]);
    expect(gap(t6, from) + gap(t6, to)).toBeLessThan(gap(from, to) * 1.01);
    expect(gap(t6, from)).toBeGreaterThan(gap(from, to) * 0.2);
    expect(gap(t6, to)).toBeGreaterThan(gap(from, to) * 0.2);
  });
  it("needs a line mark: corner marks and a mix keep their own model", () => {
    const corner: PitchKeyframe = { time_s: 2, corners: PITCH_CORNERS.map(p => truth(2, p)) };
    expect(lineMarkers(DATA, [corner])).toBeNull();
    expect(lineMarkers(DATA, [A, corner])).toBeNull();
    expect(lineMarkers(DATA, [])).toBeNull();
  });
  it("with no line seen anywhere, draws the saved pitch as it was", () => {
    const blind = lineMark(G, 2, { rect: TRUE, touched: [], dots: {} })!;
    const model = lineMarkers(DATA, [blind])!;
    for (const t of [0, 2, 6]) expect(worst((at, p) => markerPointsAt(model, at, p), t)).toBeLessThan(1e-5);
  });
});

describe("the editor opens on the pitch exactly as it is drawn", () => {
  const camera = labCamera(motion(), atlas(), review([A, B]), HASH)!;
  const g = lineGround(posesOf(camera))!;
  const off: Record<LineName, (p: Point) => number> = { far: p => p[1] - 1, near: p => p[1], left: p => p[0], right: p => p[0] - 1, halfway: p => p[0] - 0.5 };
  /** The real pitch position of a picture point at a moment. */
  const real = (t: number, [x, y]: Point): Point => {
    const m = [M_TRUE, poseAt(t)].reduce((a, b) => [0, 1, 2].flatMap(r => [0, 1, 2].map(c => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c])));
    const q = [0, 1, 2].map(r => m[r * 3] * x + m[r * 3 + 1] * y + m[r * 3 + 2]);
    return [q[0] / q[2], q[1] / q[2]];
  };
  const onPaint = (s: EditState, t: number) => {
    for (const l of linesInView(g, poseAt(t), s)) for (const q of l.path) expect(Math.abs(off[l.line](real(t, q))), `${l.line} at ${t} s`).toBeLessThan(1e-5);
  };
  it("between two marks, with every line placed", () => {
    const s = drawnState(g, camera.markers!, [A, B], 4)!;
    expect(s).toBeTruthy();
    expect(linesInView(g, poseAt(4), s).filter(l => l.path.length > 2).length).toBeGreaterThanOrEqual(4);
    onPaint(s, 4);
    expect([...s.touched].sort()).toEqual(["far", "halfway", "left", "near", "right"]);
    // Negative control: the nearest mark's lines, where the editor used to open, are off the paint.
    const old = openState(g, camera, [A, B], 4)!;
    expect(Math.max(...linesInView(g, poseAt(4), old).flatMap(l => l.path.map(q => Math.abs(off[l.line](real(4, q))))))).toBeGreaterThan(0.01);
  });
  it("saving it untouched changes nothing drawn, there or at the other marks", () => {
    const s = drawnState(g, camera.markers!, [A, B], 4)!;
    const marks = resolveLineMarks(g, [A, B], { time_s: 4, state: s })!;
    expect(marks.map(k => k.time_s)).toEqual([0, 4, 8]);
    const after = labCamera(motion(), atlas(), review(marks), HASH)!;
    for (const t of [0, 2, 4, 6, 8]) expect(worst((at, p) => markerPointsAt(after.markers!, at, p), t), `at ${t} s`).toBeLessThan(1e-5);
  });
});
