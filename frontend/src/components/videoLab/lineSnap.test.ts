import { describe, expect, it } from "vitest";
import type { Point } from "./landmarks";
import { lineInPicture, layLine, snapLines } from "./lineSnap";
import { markingMap } from "./markingSnap";
import { cone, grass, segment } from "./markingSnap.testdata";
import { panoramaMatrixAt } from "./panorama";
import { lineGround, rectOfMatrix, slideLine, toPlan, linesInView, type EditState, type LineName, type Plan } from "./pitchLines";
import { atlas, M_TRUE, truth } from "./syntheticCamera.testdata";

/* Spec 1040: "Snap lines to the markings" on the synthetic camera (60 x 40 m pitch, panning right and
 * zooming in over 8 s), with the true pitch painted into a 960 x 540 frame from where the camera sees it. */
const DATA = atlas(), G = lineGround(DATA)!, TRUE = rectOfMatrix(G, M_TRUE)!;
const W = 960, H = 540, T = 4, POSE = panoramaMatrixAt(DATA, T)!;
const px = (p: Point): Point => [p[0] * W, p[1] * H];
const seen = (p: Point) => px(truth(T, p));
/** The true pitch's lines painted at 4 s (and the near touchline as cones instead, when asked). */
function frame({ cones = false, paintOutside = 0 } = {}) {
  const f = grass(W, H);
  const lines: [Point, Point][] = [[[0, 1], [1, 1]], [[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0.5, 0], [0.5, 1]]];
  if (!cones) lines.push([[0, 0], [1, 0]]);
  for (const [a, b] of lines) segment(f, seen(a), seen(b), 2.5);
  if (cones) for (let u = 0; u <= 1.0001; u += 1 / 12) cone(f, seen([u, 0]), 5);
  if (paintOutside) segment(f, seen([0, -paintOutside]), seen([1, -paintOutside]), 2.5);
  return f;
}
/** How far a laid line is from a true pitch line in the picture, at three places along its visible stretch, in pixels. */
function off(s: EditState, line: LineName, truePitch: [Point, Point]) {
  const got = lineInPicture(G, POSE, s, line)!.map(px), [a, b] = truePitch.map(seen);
  const n = [-(b[1] - a[1]), b[0] - a[0]], len = Math.hypot(n[0], n[1]);
  const view = linesInView(G, POSE, s, 0).find(l => l.line === line)!.path.map(px);
  return [0.1, 0.5, 0.9].map(t => {
    const q = view[Math.round(t * (view.length - 1))];
    // The laid line passes through `got`; measure the true line's distance at the laid line's point nearest q.
    const d = [got[1][0] - got[0][0], got[1][1] - got[0][1]], k = ((q[0] - got[0][0]) * d[0] + (q[1] - got[0][1]) * d[1]) / (d[0] * d[0] + d[1] * d[1]);
    const p = [got[0][0] + k * d[0], got[0][1] + k * d[1]];
    return Math.abs((p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1]) / len;
  });
}
const TRUE_LINE: Record<LineName, [Point, Point]> = { far: [[0, 1], [1, 1]], near: [[0, 0], [1, 0]], left: [[0, 0], [0, 1]], right: [[1, 0], [1, 1]], halfway: [[0.5, 0], [0.5, 1]] };
const anchorsOf = (s: EditState) => Object.fromEntries(linesInView(G, POSE, s).map(l => [l.line, l.anchor])) as Record<LineName, Plan>;
/** The pitch drawn wrong: every line a little off, turned and moved. */
function wrong(): EditState {
  let s: EditState = { rect: { ...TRUE, angle: TRUE.angle + 0.02, near: TRUE.near + 0.04, far: TRUE.far - 0.05, left: TRUE.left + 0.05, right: TRUE.right - 0.04 }, touched: [], dots: {} };
  // And the far touchline placed a little off its paint by hand.
  const dots = linesInView(G, POSE, s, 0).find(l => l.line === "far")!.dots.map(d => d.plan);
  s = slideLine(s, "far", dots, [0.01, 0.02], anchorsOf(s));
  return s;
}

describe("laying a line through two picture points", () => {
  it("puts it exactly there, and keeps the other placed lines where they are", () => {
    const s = wrong(), to: [Point, Point] = [truth(T, [0.3, 0]), truth(T, [0.8, 0])];
    const next = layLine(G, POSE, s, "near", to)!;
    const got = lineInPicture(G, POSE, next, "near")!;
    got.forEach((p, i) => { expect(p[0]).toBeCloseTo(to[i][0], 9); expect(p[1]).toBeCloseTo(to[i][1], 9); });
    expect(next.dots.far).toEqual(s.dots.far);
  });
  it("refuses points above the horizon", () => {
    expect(layLine(G, POSE, wrong(), "near", [[0.3, -5], [0.8, -5]])).toBeNull();
  });
});

describe("snapping every line in the picture", () => {
  it("lays each painted line it can see on its paint, to a fraction of a pixel", () => {
    const s = wrong(), r = snapLines(G, POSE, s, markingMap(frame()));
    const inView = linesInView(G, POSE, s, 0).filter(l => l.path.length >= 2 && l.dots.length).map(l => l.line);
    expect(r.snapped.map(x => x.line).sort()).toEqual([...inView].sort());
    expect(r.missed).toEqual([]);
    for (const x of r.snapped) {
      expect(x.kind).toBe("paint");
      if (r.state.touched.includes(x.line)) for (const d of off(r.state, x.line, TRUE_LINE[x.line])) expect(d, x.line).toBeLessThan(0.5);
    }
  });
  it("takes the cone row for the near touchline when the line is dragged near the cones, not the paint outside it", () => {
    // The near touchline placed just inside the cones (1.2% of the width); the big pitch's paint is 4% outside them.
    const at = (u: number, v: number) => toPlan(G, POSE, truth(T, [u, v]))!;
    const s: EditState = { ...wrong(), touched: ["far", "near"], dots: { far: wrong().dots.far, near: [at(0.3, 0.012), at(0.8, 0.012)] } };
    const r = snapLines(G, POSE, s, markingMap(frame({ cones: true, paintOutside: 0.04 })));
    const near = r.snapped.find(x => x.line === "near")!;
    expect(near.kind).toBe("cones");
    for (const d of off(r.state, "near", TRUE_LINE.near)) expect(d).toBeLessThan(0.75);
  });
  it("takes the paint when the near touchline is dragged near the paint", () => {
    const at = (u: number, v: number) => toPlan(G, POSE, truth(T, [u, v]))!;
    const s: EditState = { ...wrong(), touched: ["far", "near"], dots: { far: wrong().dots.far, near: [at(0.3, -0.05), at(0.8, -0.05)] } };
    const r = snapLines(G, POSE, s, markingMap(frame({ cones: true, paintOutside: 0.04 })));
    expect(r.snapped.find(x => x.line === "near")!.kind).toBe("paint");
    for (const d of off(r.state, "near", [[0, -0.04], [1, -0.04]])) expect(d).toBeLessThan(0.5);
  });
  it("lays a line on the other kind of marking when asked: the paint, though the cones are nearer", () => {
    const at = (u: number, v: number) => toPlan(G, POSE, truth(T, [u, v]))!;
    const s: EditState = { ...wrong(), touched: ["far", "near"], dots: { far: wrong().dots.far, near: [at(0.3, 0.012), at(0.8, 0.012)] } };
    const map = markingMap(frame({ cones: true, paintOutside: 0.04 }));
    const near = snapLines(G, POSE, s, map).snapped.find(x => x.line === "near")!;
    // Snapped to the cones, it names the paint beside them.
    expect(near.other?.kind).toBe("paint");
    const r = snapLines(G, POSE, s, map, { prefer: { near: "paint" } });
    expect(r.snapped.find(x => x.line === "near")!.kind).toBe("paint");
    for (const d of off(r.state, "near", [[0, -0.04], [1, -0.04]])) expect(d).toBeLessThan(0.5);
  });
  it("keeps a line you put back where it was, and snaps the others as before", () => {
    const s = wrong(), map = markingMap(frame()), all = snapLines(G, POSE, s, map), r = snapLines(G, POSE, s, map, { skip: ["far"] });
    expect(r.kept).toEqual(["far"]);
    expect(r.snapped.map(x => x.line)).toEqual(all.snapped.map(x => x.line).filter(l => l !== "far"));
    expect(r.state.dots.far).toEqual(s.dots.far);
    for (const x of r.snapped) if (r.state.touched.includes(x.line) && x.line !== "halfway") for (const d of off(r.state, x.line, TRUE_LINE[x.line])) expect(d, x.line).toBeLessThan(0.5);
  });
  it("leaves a line alone where no marking lies beside it", () => {
    const f = grass(W, H), s = wrong(), r = snapLines(G, POSE, s, markingMap(f));
    expect(r.snapped).toEqual([]);
    expect(r.state).toBe(s);
    expect(r.missed.length).toBeGreaterThan(0);
  });
});
