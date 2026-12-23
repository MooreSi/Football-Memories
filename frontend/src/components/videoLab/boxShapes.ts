import { applyRay, multiply } from "./atlasGeometry";
import { groundLine } from "./groundLine";
import { fitLandmarks, fixesPitch, inverse, PITCH_CORNERS, project, type Landmark, type Point } from "./landmarks";
import type { PitchSize } from "./metres";
import type { BoxShare } from "./penaltyBox";
import type { Camera, Corners, PitchKeyframe } from "./pitch";
import { penaltyBoxes } from "./pitchMarkers";
import { unitPitchAt } from "./pitchPlace";

/* Spec 1480: the penalty boxes as four free corners each, so a box can be fitted to its paint or cones
 * at whatever angle the camera sees it. A shape belongs to a moment, in shares of the pitch; it never
 * places the pitch. */
export type Side = "Left" | "Right";
export const SIDES: Side[] = ["Left", "Right"];
/** Near goal-line end, near front corner, far front corner, far goal-line end (as pitchMarkers.penaltyBoxes). */
export type Quad = [Point, Point, Point, Point];
export type Quads = Record<Side, Quad>;
/** The boxes you shaped at one moment. `anchors` are four points of the pitch as it was placed then, which
 * say where in the picture the shape was, so that it stays there if the pitch is corrected afterwards. */
export type BoxShape = { time_s: number; anchors: Landmark[]; quads: Partial<Quads> };

/** Both boxes before you shape them: the size set in the line editor, else the FA box for the format. */
export function defaultQuads(size: PitchSize, box?: BoxShare | null): Quads {
  const [left, right] = penaltyBoxes(size, box).map(b => b.points.map(p => p.pitch) as Quad);
  return { Left: left, Right: right };
}

/** One end's box laid on the other end. */
export const mirrored = (q: Quad): Quad => q.map(([u, v]) => [1 - u, v]) as Quad;

/** Could this be a penalty box at that end? In front of its goal line, no deeper than about half the pitch,
 * its near side nearer than its far side, and not far off the pitch. */
export function validQuad(side: Side, q: Quad): boolean {
  if (!q.every(p => p.every(Number.isFinite))) return false;
  const [g0, f0, f1, g1] = side === "Left" ? q : mirrored(q);
  return [g0, g1].every(p => p[0] >= -0.15 && p[0] <= 0.3) && [f0, f1].every(p => p[0] <= 0.55) && q.every(p => p[1] >= -0.2 && p[1] <= 1.2)
    && f0[0] > g0[0] + 0.005 && f1[0] > g1[0] + 0.005 && f1[1] > f0[1] + 0.02 && g1[1] > g0[1] + 0.02;
}

/** Both boxes at a moment: each end's shape from the moments you set it at, moving evenly from one to the
 * next and held before the first and after the last; an end you never set keeps `base`. */
export function quadsAt(base: Quads, shapes: BoxShape[], at: number): Quads {
  const one = (side: Side): Quad => {
    let before: BoxShape | undefined, after: BoxShape | undefined;
    for (const s of shapes) {
      if (!s.quads[side]) continue;
      if (s.time_s <= at && (!before || s.time_s > before.time_s)) before = s;
      if (s.time_s >= at && (!after || s.time_s < after.time_s)) after = s;
    }
    const a = (before ?? after)?.quads[side], b = (after ?? before)?.quads[side];
    if (!a || !b) return base[side];
    if (a === b) return a;
    const f = (at - before!.time_s) / (after!.time_s - before!.time_s);
    return a.map(([u, v], i) => [u + (b[i][0] - u) * f, v + (b[i][1] - v) * f]) as Quad;
  };
  return { Left: one("Left"), Right: one("Right") };
}

/** The ends you shaped, at a moment; an end you never shaped is left out. */
export function shapedAt(shapes: BoxShape[], at: number): Partial<Quads> {
  const sides = SIDES.filter(side => shapes.some(s => s.quads[side]));
  if (!sides.length) return {};
  const all = quadsAt({} as Quads, shapes, at);
  return Object.fromEntries(sides.map(side => [side, all[side]]));
}

/** One box's three marked sides in the picture: near side, front, far side (those in front of the camera). */
export const boxSides = (toPitch: number[], quad: Quad): Corners[] => [0, 1, 2].flatMap(k => { const line = groundLine(toPitch, quad[k], quad[k + 1]); return line ? [line] : []; });
/** Both boxes' marked sides, the left box first. */
export const boxLines = (toPitch: number[], quads: Quads): Corners[] => SIDES.flatMap(side => boxSides(toPitch, quads[side]));

/** Is a pitch point (shares) in the box? Its open side is the goal line: beyond it still counts. */
export function inQuad(side: Side, quad: Quad, [u, v]: Point): boolean {
  const [g0, f0, f1, g1] = side === "Left" ? quad : mirrored(quad), x = side === "Left" ? u : 1 - u;
  const across = (a: Point, b: Point) => a[1] + (b[1] - a[1]) * Math.min(1, (x - a[0]) / (b[0] - a[0]));
  const deep = f0[0] + (f1[0] - f0[0]) * ((v - f0[1]) / (f1[1] - f0[1]));
  return x <= deep && v >= across(g0, f0) && v <= across(g1, f1);
}

const clamp = (p: Point): Point => [Math.min(3, Math.max(-2, p[0])), Math.min(3, Math.max(-2, p[1]))];
const OFF_PICTURE: Corners = [[-0.6, 1.8], [1.6, 1.8], [1.6, -0.6], [-0.6, -0.6]];
const GRID = [0.02, 0.2, 0.4, 0.6, 0.8, 0.98];
const area = (a: Point, b: Point, c: Point) => Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;

/** Four pitch points that pin the placement at a moment, in or near the picture; null without a placement. */
function anchorsAt(toPitch: number[]): Landmark[] | null {
  const back = inverse(toPitch);
  const seen = GRID.flatMap(u => GRID.flatMap(v => {
    const q = applyRay(back, [u, v, 1]), image: Point = [q[0] / q[2], q[1] / q[2]];
    return q[2] > 1e-9 && image.every(n => n >= -1.9 && n <= 2.9) ? [{ pitch: [u, v] as Point, image }] : [];
  })).sort((a, b) => Math.hypot(a.image[0] - 0.5, a.image[1] - 0.5) - Math.hypot(b.image[0] - 0.5, b.image[1] - 0.5)).slice(0, 24);
  let best: { score: number; four: typeof seen } | null = null;
  const n = seen.length;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) for (let d = c + 1; d < n; d++) {
    const four = [seen[a], seen[b], seen[c], seen[d]], p = four.map(x => x.pitch);
    const score = Math.min(area(p[0], p[1], p[2]), area(p[0], p[1], p[3]), area(p[0], p[2], p[3]), area(p[1], p[2], p[3]));
    if (!best || score > best.score) best = { score, four };
  }
  return best && fixesPitch(best.four.map(p => p.pitch)) ? best.four.map((p, i) => ({ name: `Box anchor ${i + 1}`, ...p })) : null;
}

/** Shapes to save at a moment; null where the pitch is not placed then (or too little of it is ahead). */
export function boxShapeAt(camera: Camera, marks: PitchKeyframe[], time_s: number, quads: Partial<Quads>): BoxShape | null {
  const toPitch = unitPitchAt(camera, marks, time_s), anchors = toPitch && anchorsAt(toPitch);
  return anchors ? { time_s, anchors, quads } : null;
}

const STILL = 1e-5;
/** The shapes on the pitch as it is placed now: each moved so that it is where it was put in the picture. */
export function restated(camera: Camera | undefined, marks: PitchKeyframe[], shapes: BoxShape[]): BoxShape[] {
  if (!camera) return shapes;
  return shapes.map(s => {
    const was = s.anchors.length >= 4 ? fitLandmarks(s.anchors) : null, now = was && unitPitchAt(camera, marks, s.time_s);
    if (!was || !now) return s;
    const move = multiply(now, inverse(was)), quads: Partial<Quads> = {};
    let moved = false;
    for (const side of SIDES) {
      const q = s.quads[side];
      if (!q) continue;
      const next = q.map(p => project(move, p)) as Quad, ok = validQuad(side, next);
      quads[side] = ok ? next : q;
      if (ok && next.some((p, i) => Math.hypot(p[0] - q[i][0], p[1] - q[i][1]) > STILL)) moved = true;
    }
    return moved ? { ...s, quads } : s;
  });
}

/* Saved among the pitch marks, which the gateway checks field by field and allows one of a moment: the
 * anchors, and a point per box whose name holds its corners. */
const NAME = /^(Left|Right) box shape((?: -?\d+\.\d+){8})$/;
const isShape = (k: PitchKeyframe) => !!k.landmarks?.some(l => NAME.test(l.name ?? ""));

/** A review's pitch marks as sent, apart from the box shapes among them. */
export function splitMarks(saved: PitchKeyframe[]): { marks: PitchKeyframe[]; shapes: BoxShape[] } {
  return {
    marks: saved.filter(k => !isShape(k)),
    shapes: saved.filter(isShape).flatMap(k => {
      const quads: Partial<Quads> = {};
      for (const l of k.landmarks!) {
        const m = NAME.exec(l.name ?? "");
        if (!m) continue;
        const n = m[2].trim().split(" ").map(Number), q = [0, 2, 4, 6].map(i => [n[i], n[i + 1]]) as Quad;
        if (validQuad(m[1] as Side, q)) quads[m[1] as Side] = q;
      }
      return Object.keys(quads).length ? [{ time_s: k.time_s, anchors: k.landmarks!.filter(l => /^Box anchor \d$/.test(l.name ?? "")), quads }] : [];
    }),
  };
}

/** The pitch marks to send: yours untouched, with each box shape beside them at a moment of its own. */
export function joinMarks(marks: PitchKeyframe[], shapes: BoxShape[]): PitchKeyframe[] {
  if (!shapes.length) return marks;
  const ms = (t: number) => Math.round(t * 1000), taken = new Set(marks.map(k => ms(k.time_s)));
  const out = shapes.map(({ time_s, anchors, quads }): PitchKeyframe => {
    let t = ms(time_s);
    for (let n = 1; taken.has(t); n++) t = ms(time_s) - n >= 0 && !taken.has(ms(time_s) - n) ? ms(time_s) - n : ms(time_s) + n;
    taken.add(t);
    const pinned = fitLandmarks(anchors), back = pinned && inverse(pinned);
    const corners = PITCH_CORNERS.map((p, i) => { const at = back && project(back, p); return at?.every(Number.isFinite) ? clamp(at) : OFF_PICTURE[i]; });
    const named = SIDES.flatMap((side, i): Landmark[] => { const q = quads[side]; return q ? [{ ...anchors[i], name: `${side} box shape ${q.flat().map(v => v.toFixed(4)).join(" ")}` }] : []; });
    return { time_s: t / 1000, corners, landmarks: [...anchors, ...named], fit_corner_indices: [] };
  });
  return [...marks, ...out].sort((a, b) => a.time_s - b.time_s);
}
