import { describe, expect, it } from "vitest";
import { analyticsTags } from "./analyticsTags";
import type { PitchPoint } from "./livePitch";
import { panoramaMatrixAt } from "./panorama";
import { boxFromCorner, formatBox, marksBox } from "./penaltyBox";
import type { PitchKeyframe } from "./pitch";
import { buildMarkers, markerBoxesAt, penaltyBoxes } from "./pitchMarkers";
import { boxesInView, lineGround, lineMark, linesInView, markState, planMap, rectOfMatrix, resolveLineMarks, slideLine, toPlan, type EditState, type LineName, type Plan } from "./pitchLines";
import { atlas, M_TRUE, truth } from "./syntheticCamera.testdata";

/* Owner, 3 December 2026 (261108 U11 v Stoke, 5:15): "i cannot pull the near touchline backwards to
 * the white cones ... moving the green dots rotates the green line, i also need to be able to
 * resize/change the penalty box and it hasn't added one". A line can now be moved whole, keeping its
 * direction, and both penalty boxes are drawn in the editor with a corner to drag. Synthetic camera
 * (syntheticCamera.testdata.ts): a 60 x 40 m pitch, panning right and zooming in over 8 s. */
const DATA = atlas(), G = lineGround(DATA)!, TRUE = rectOfMatrix(G, M_TRUE)!;
const poseAt = (t: number) => panoramaMatrixAt(DATA, t)!;
const planAt = (t: number, p: [number, number]): Plan => toPlan(G, poseAt(t), truth(t, p))!;
const SIZE = { length_m: 60, width_m: 40 };
/** Every line placed on its real line at 4 s, two dots each. */
const placed = (): EditState => ({
  rect: TRUE, touched: ["far", "left", "right", "near"],
  dots: { far: [planAt(4, [0.3, 1]), planAt(4, [0.7, 1])], left: [planAt(4, [0, 0.3]), planAt(4, [0, 0.7])], right: [planAt(4, [1, 0.3]), planAt(4, [1, 0.7])], near: [planAt(4, [0.3, 0]), planAt(4, [0.7, 0])] },
});
/** Where a ground point lies on the pitch a state describes (normalised). */
const onPitch = (s: EditState, p: Plan) => { const m = planMap(s)!, q = [m[0] * p[0] + m[1] * p[1] + m[2], m[3] * p[0] + m[4] * p[1] + m[5], m[6] * p[0] + m[7] * p[1] + m[8]]; return [q[0] / q[2], q[1] / q[2]]; };
const anchorsOf = (s: EditState) => Object.fromEntries(linesInView(G, poseAt(4), s).map(l => [l.line, l.anchor])) as Record<LineName, Plan>;

describe("moving a whole line", () => {
  it("slides the line by the step on the ground, keeping its direction, and leaves the other placed lines where they are", () => {
    const s = placed(), by: Plan = [planAt(4, [0.5, -0.05])[0] - planAt(4, [0.5, 0])[0], planAt(4, [0.5, -0.05])[1] - planAt(4, [0.5, 0])[1]];
    const next = slideLine(s, "near", s.dots.near!, by, anchorsOf(s));
    expect(next).not.toBe(s);
    // Both dots moved by the step: the line keeps its direction.
    next.dots.near!.forEach((d, i) => { expect(d[0]).toBeCloseTo(s.dots.near![i][0] + by[0], 9); expect(d[1]).toBeCloseTo(s.dots.near![i][1] + by[1], 9); });
    // Where the old near touchline lies on the new pitch: the whole line is now a twentieth of the width inside it.
    for (const u of [0.1, 0.5, 0.9]) expect(onPitch(next, planAt(4, [u, 0]))[1]).toBeCloseTo(0.05 / 1.05, 6);
    // The far touchline and both goal lines are still exactly where they were placed.
    for (const line of ["far", "left", "right"] as LineName[]) expect(next.dots[line]).toEqual(s.dots[line]);
  });
  it("refuses a slide that would fold the pitch, past the opposite touchline", () => {
    const s = placed(), across: Plan = [planAt(4, [0.5, 1.2])[0] - planAt(4, [0.5, 0])[0], planAt(4, [0.5, 1.2])[1] - planAt(4, [0.5, 0])[1]];
    expect(slideLine(s, "near", s.dots.near!, across, anchorsOf(s))).toBe(s);
  });
});

describe("penalty boxes", () => {
  it("start at the FA size for the pitch's format", () => {
    // 60 m is nearest the 7v7 pitch (55 x 37 m): a box 9 m deep and 16 m wide.
    expect(formatBox(SIZE).depth).toBeCloseTo(9 / 60, 9);
    expect(formatBox(SIZE).width).toBeCloseTo(16 / 40, 9);
  });
  it("take the size from where a front corner is dragged, the same at both ends", () => {
    expect(boxFromCorner("Right", [0.8, 0.25])).toEqual({ depth: expect.closeTo(0.2, 9), width: expect.closeTo(0.5, 9) });
    expect(boxFromCorner("Left", [0.2, 0.75])).toEqual({ depth: expect.closeTo(0.2, 9), width: expect.closeTo(0.5, 9) });
    // Never past halfway, never wider than the pitch, never inside out.
    expect(boxFromCorner("Left", [0.7, 0.5])).toBeNull();
    expect(boxFromCorner("Right", [1.1, 0.3])).toBeNull();
  });
  it("are drawn in the editor with a corner to drag, where the camera sees them", () => {
    const s = { ...placed(), box: { depth: 0.2, width: 0.5 } };
    const boxes = boxesInView(G, poseAt(8), s, s.box);
    const right = boxes.find(b => b.side === "Right")!;
    expect(right.path.length).toBeGreaterThan(2);
    // Every drawn point is on the box: on its front line (u 0.8) or a side (v 0.25 or 0.75) between the goal line and the front.
    const pose = poseAt(8);
    for (const p of right.path) {
      const [u, v] = onPitch(s, toPlan(G, pose, p)!);
      const front = Math.abs(u - 0.8) < 1e-6 && v > 0.25 - 1e-6 && v < 0.75 + 1e-6, side = (Math.abs(v - 0.25) < 1e-6 || Math.abs(v - 0.75) < 1e-6) && u > 0.8 - 1e-6 && u < 1 + 1e-6;
      expect(front || side, `${u}, ${v}`).toBe(true);
    }
    expect(right.handles.length).toBeGreaterThan(0);
  });
  it("are saved with the pitch mark and read back, and every line mark takes the new size", () => {
    const box = { depth: 0.2, width: 0.5 }, s = { ...placed(), box };
    const mark = lineMark(G, 4, s)!;
    expect(mark.landmarks!.length).toBeLessThanOrEqual(28);
    expect(marksBox([mark])).toEqual({ depth: expect.closeTo(0.2, 9), width: expect.closeTo(0.5, 9) });
    expect(markState(G, mark)!.box).toEqual({ depth: expect.closeTo(0.2, 9), width: expect.closeTo(0.5, 9) });
    // A second mark saved earlier without a box, then the box changed at 4 s: both marks carry it.
    const early = lineMark(G, 0, { ...placed(), dots: { far: [planAt(0, [0.3, 1]), planAt(0, [0.6, 1])], left: [planAt(0, [0, 0.3]), planAt(0, [0, 0.8])] }, touched: ["far", "left"] })!;
    const marks = resolveLineMarks(G, [early], { time_s: 4, state: s })!;
    expect(marks.length).toBe(2);
    for (const k of marks) { expect(marksBox([k]), `${k.time_s}`).toEqual({ depth: expect.closeTo(0.2, 9), width: expect.closeTo(0.5, 9) }); expect(k.landmarks!.length).toBeLessThanOrEqual(28); }
  });
  it("draw at the saved size in the Lab", () => {
    const box = { depth: 0.2, width: 0.5 };
    const own = penaltyBoxes(SIZE, box), fa = penaltyBoxes(SIZE);
    expect(own[1].points.map(p => p.pitch)).toEqual([[1, 0.25], [0.8, 0.25], [0.8, 0.75], [1, 0.75]]);
    expect(fa[1].points[1].pitch[0]).toBeCloseTo(1 - 9 / 60, 9);
    const marks: PitchKeyframe[] = [lineMark(G, 4, { ...placed(), box })!];
    const m = buildMarkers(DATA, marks)!;
    const drawn = markerBoxesAt(m, 8, SIZE, box), front = drawn[4];
    // The right box's front line: from the near front corner to the far one.
    expect(Math.hypot(front[0][0] - truth(8, [0.8, 0.25])[0], front[0][1] - truth(8, [0.8, 0.25])[1])).toBeLessThan(1e-6);
  });
  it("decide the analytics' box entries", () => {
    // Our 3 carries the ball from x 10 to x 47 m: 13 m from their goal line. Inside a 15 m box, not a 9 m one.
    const step = (t0: number, t1: number, x0: number, x1: number, y: number): PitchPoint[] => Array.from({ length: Math.round((t1 - t0) / 0.2) + 1 }, (_, i) => ({ time_s: Math.round((t0 + i * 0.2) * 100) / 100, x: x0 + (x1 - x0) * i * 0.2 / (t1 - t0), y }));
    const paths = new Map<number, PitchPoint[]>([[1, step(0, 10, 2, 2, 20)], [2, step(0, 10, 58, 58, 20)], [3, step(0, 8, 10, 47, 20.5)]]);
    const roles: Record<number, ["own" | "opponent", "goalkeeper" | "player"]> = { 1: ["own", "goalkeeper"], 2: ["opponent", "goalkeeper"], 3: ["own", "player"] };
    const teamAt = (track: number) => roles[track] ? { team: roles[track][0], role: roles[track][1], source: "you" as const, confidence: 1 } : undefined;
    const ball = step(0, 8, 10, 47, 20);
    const entries = (box?: { depth: number; width: number }) => analyticsTags({ paths, ball, size: SIZE, teamAt, box }).filter(t => t.type === "penalty_area_entry");
    expect(entries()).toEqual([]);
    expect(entries({ depth: 0.25, width: 0.5 })).toMatchObject([{ team: "own" }]);
  });
});
