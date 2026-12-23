import { applyRay } from "./atlasGeometry";
import { inverse, type Point } from "./landmarks";
import type { Corners } from "./pitch";

/** The furthest off the picture a line is drawn, in picture widths: a line meets the edge of what is in
 * front of the camera at infinity. */
const REACH = 20;

/**
 * A straight line on the ground between two pitch points (shares of the pitch), in the picture. `toPitch`
 * takes a picture point to the pitch with a positive weight for ground in front of the camera
 * (pitchPlace.unitPitchAt). The line is cut where it runs behind the camera, before dividing, so the part
 * ahead is exact; null when none of it is ahead.
 */
export function groundLine(toPitch: number[], a: Point, b: Point): Corners | null {
  const back = inverse(toPitch);
  let p = applyRay(back, [a[0], a[1], 1]), q = applyRay(back, [b[0], b[1], 1]);
  if (![...p, ...q].every(Number.isFinite)) return null;
  const ahead: ((v: number[]) => number)[] = [v => v[2] - 1e-9, v => REACH * v[2] - v[0], v => REACH * v[2] + v[0], v => REACH * v[2] - v[1], v => REACH * v[2] + v[1]];
  for (const depth of ahead) {
    const dp = depth(p), dq = depth(q);
    if (dp < 0 && dq < 0) return null;
    if (dp < 0 || dq < 0) { const f = dp / (dp - dq), cut = p.map((v, i) => v + (q[i] - v) * f); if (dp < 0) p = cut; else q = cut; }
  }
  const out: Corners = [[p[0] / p[2], p[1] / p[2]], [q[0] / q[2], q[1] / q[2]]];
  return out.every(v => v.every(Number.isFinite)) ? out : null;
}

/** The part of a line in the picture inside the picture itself (or `pad` beyond it); null when it misses it. */
export function inPicture([a, b]: Corners, pad = 0): Corners | null {
  let t0 = 0, t1 = 1;
  const d = [b[0] - a[0], b[1] - a[1]];
  for (const k of [0, 1]) for (const [side, edge] of [[-1, -pad], [1, 1 + pad]]) {
    // Inside: side * (a + t d) <= side * edge.
    const room = side * (edge - a[k]), run = side * d[k];
    if (Math.abs(run) < 1e-12) { if (room < 0) return null; continue; }
    if (run > 0) t1 = Math.min(t1, room / run); else t0 = Math.max(t0, room / run);
  }
  if (t0 > t1) return null;
  const at = (t: number): Point => [a[0] + d[0] * t, a[1] + d[1] * t];
  return [at(t0), at(t1)];
}
