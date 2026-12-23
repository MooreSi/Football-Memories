import { applyRay } from "./atlasGeometry";
import { validQuad, type Quad, type Side } from "./boxShapes";
import { groundLine, inPicture } from "./groundLine";
import { inverse, type Point } from "./landmarks";

/* Spec 1480: moving one penalty box on the paused picture. Everything is worked out on the pitch, from
 * the box as it was when it was picked up, so a drag never drifts and the box stays on the ground. */

/** What is held: a corner; a side (its two corners move together); a side by its end at the picture's edge,
 * turning about `pivot`; or the whole box. `from` is the pitch point picked up. */
export type Hold =
  | { kind: "corner"; index: number }
  | { kind: "side"; side: number; from: Point }
  | { kind: "edge"; side: number; corner: number; pivot: Point; pivotCorner: number | null }
  | { kind: "box"; from: Point };
type Handle = { image: Point; hold: Hold };
/** Sides: 0 near, 1 front, 2 far. Corners as boxShapes.Quad. `path` is the side's part in the picture. */
export type BoxHandles = {
  corners: (Handle & { index: number })[]; edges: (Handle & { side: number; corner: number })[];
  sides: (Handle & { side: number; path: [Point, Point] })[]; middle: Handle | null;
};

/** Handles at the picture's edge sit this far in, and a side showing less than this has none to turn it by. */
const INSET = 0.025, SHORTEST = 0.06;
const between = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const inside = (p: Point) => p.every(v => v >= 0 && v <= 1);

/** A picture point on the pitch; null at or above the horizon. */
export function onPitch(toPitch: number[], [x, y]: Point): Point | null {
  const q = applyRay(toPitch, [x, y, 1]), p: Point = [q[0] / q[2], q[1] / q[2]];
  return q[2] > 1e-9 && p.every(Number.isFinite) ? p : null;
}

export function boxHandles(toPitch: number[], quad: Quad): BoxHandles {
  const back = inverse(toPitch);
  const seen = quad.map(([u, v]): Point | null => { const q = applyRay(back, [u, v, 1]), p: Point = [q[0] / q[2], q[1] / q[2]]; return q[2] > 1e-9 && inside(p) ? p : null; });
  const corners = seen.flatMap((image, index) => image ? [{ index, image, hold: { kind: "corner", index } as Hold }] : []);
  const sides: BoxHandles["sides"] = [], edges: BoxHandles["edges"] = [];
  for (const side of [0, 1, 2]) {
    const line = groundLine(toPitch, quad[side], quad[side + 1]), path = line && inPicture(line) as [Point, Point] | null;
    if (!path) continue;
    const image = between(...path), from = onPitch(toPitch, image);
    if (!from) continue;
    sides.push({ side, path, image, hold: { kind: "side", side, from } });
    const held = inPicture(line!, -INSET);
    if (!held || Math.hypot(held[1][0] - held[0][0], held[1][1] - held[0][1]) < SHORTEST) continue;
    for (const end of [0, 1]) {
      if (seen[side + end]) continue;
      const other = side + 1 - end, pivot = seen[other] ? quad[other] : onPitch(toPitch, held[1 - end]);
      if (pivot) edges.push({ side, corner: side + end, image: held[end], hold: { kind: "edge", side, corner: side + end, pivot, pivotCorner: seen[other] ? other : null } });
    }
  }
  // The middle of the box where it is in the picture, else the middle of what is.
  const centre = quad.reduce<Point>((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4], [0, 0]), c = applyRay(back, [...centre, 1]), at: Point = [c[0] / c[2], c[1] / c[2]];
  const parts = sides.map(s => s.image), mean: Point | null = parts.length ? [parts.reduce((s, p) => s + p[0], 0) / parts.length, parts.reduce((s, p) => s + p[1], 0) / parts.length] : null;
  const image = c[2] > 1e-9 && at.every(v => v >= INSET && v <= 1 - INSET) ? at : parts.length > 1 ? mean : null, from = image && onPitch(toPitch, image);
  return { corners, edges, sides, middle: image && from ? { image, hold: { kind: "box", from } } : null };
}

type Line = [number, number, number];
const through = (a: Point, b: Point): Line => [a[1] - b[1], b[0] - a[0], a[0] * b[1] - a[1] * b[0]];
function meet(a: Line, b: Line): Point | null {
  const w = a[0] * b[1] - a[1] * b[0], size = Math.hypot(a[0], a[1]) * Math.hypot(b[0], b[1]);
  return Math.abs(w) > 0.02 * size ? [(a[1] * b[2] - a[2] * b[1]) / w, (a[2] * b[0] - a[0] * b[2]) / w] : null;
}

/** The box after what is held is dropped at a picture point; null when that is above the horizon or would
 * not be a penalty box (validQuad), so the box stays as it last was. */
export function moveBox(toPitch: number[], end: Side, quad: Quad, hold: Hold, image: Point): Quad | null {
  const to = onPitch(toPitch, image);
  if (!to) return null;
  const next = quad.map(p => [...p]) as Quad;
  if (hold.kind === "corner") next[hold.index] = to;
  else if (hold.kind === "side" || hold.kind === "box") {
    const d = [to[0] - hold.from[0], to[1] - hold.from[1]];
    for (const i of hold.kind === "box" ? [0, 1, 2, 3] : [hold.side, hold.side + 1]) next[i] = [quad[i][0] + d[0], quad[i][1] + d[1]];
  } else {
    if (Math.hypot(to[0] - hold.pivot[0], to[1] - hold.pivot[1]) < 1e-6) return null;
    const line = through(hold.pivot, to);
    // Each corner of the side that is out of sight stays on the other side of the box that meets it.
    for (const i of [hold.side, hold.side + 1]) {
      if (i === hold.pivotCorner) continue;
      const beside = i === hold.side ? (i + 3) % 4 : i, at = meet(line, through(quad[beside], quad[(beside + 1) % 4]));
      if (!at) return null;
      next[i] = at;
    }
  }
  return validQuad(end, next) ? next : null;
}
