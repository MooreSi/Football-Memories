import { applyRay } from "./atlasGeometry";
import { inverse, type Point } from "./landmarks";
import { panoramaMatrixAt, type Panorama } from "./panorama";
import { marksBox } from "./penaltyBox";
import type { PitchKeyframe } from "./pitch";
import { markerMatrixAt, type MarkerModel } from "./pitchMarkers";
import { isLineMark, LINE_LABEL, LINES, lineGround, rectOfMatrix, toImage, type EditState, type Ground, type LineName, type Plan } from "./pitchLines";

/* Owner, 3 December 2026 (261108 U11 v Stoke): the pitch set on the video "doesn't scale and dynamically
 * adjust/update as the camera pans". Each line mark used to be drawn as a whole pitch and the marks
 * blended by time. A mark also held lines that were out of the picture when it was saved (the editor
 * opened on the nearest mark's lines and kept them all), so stale lines counted as placed, and between
 * two marks the pitch slid between two different guesses at the lines neither saw.
 *
 * Here a saved line counts only at a moment it was in the picture. At each moment the pitch is the one
 * map from the camera's rays to the pitch that best puts every line on where it was seen: a line seen
 * at this moment exactly, a line seen at moments either side moving from the one to the other, and
 * nearer moments counting for more where lines disagree. A line seen nowhere follows the saved pitches. */

/** A line's place on the normalised pitch: u for the goal lines and halfway line, v for the touchlines. */
const PLACE: Record<LineName, number> = { near: 0, far: 1, left: 0, right: 1, halfway: 0.5 };
const isTouchline = (line: LineName) => line === "far" || line === "near";
/** Seconds: how near a moment must be to count as the same one, in the weight 1 / (gap + NEAR)². */
const NEAR = 0.05;
/** A saved pitch's own points count this much below the weakest line, so they only fill what no line fixes. */
const FILL_WEIGHT = 1e-9;

const inPicture = ([x, y]: Point) => x >= 0 && x <= 1 && y >= 0 && y <= 1;
/** Does the segment from a to b pass through the picture? */
function crosses(a: Point, b: Point): boolean {
  let lo = 0, hi = 1;
  const d = [b[0] - a[0], b[1] - a[1]];
  for (const axis of [0, 1]) for (const [p, q] of [[-d[axis], a[axis]], [d[axis], 1 - a[axis]]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    const r = q / p;
    if (p < 0) lo = Math.max(lo, r); else hi = Math.min(hi, r);
    if (lo > hi) return false;
  }
  return true;
}
const linePoints = (k: PitchKeyframe, line: LineName) => (k.landmarks ?? []).filter(l => l.name?.startsWith(`${LINE_LABEL[line]},`));

/** The lines a line mark saved that were in the picture at its moment (in LINES order). */
export function seenLines(k: PitchKeyframe): LineName[] {
  if (!isLineMark(k)) return [];
  return LINES.filter(line => {
    const p = linePoints(k, line).map(l => l.image);
    return p.length === 1 ? inPicture(p[0]) : p.length >= 2 && crosses(p[0], p[p.length - 1]);
  });
}

const unit = (r: number[]) => { const n = Math.hypot(r[0], r[1], r[2]); return r.map(v => v / n); };
/** A ray on pitch line `line`: one equation on the ray -> pitch map (rows m1 m2 m3, u = m1.r / m3.r). */
const onLine = (line: LineName, r: number[]): number[] => {
  const c = PLACE[line];
  return isTouchline(line) ? [0, 0, 0, ...r, ...r.map(v => -c * v)] : [...r, 0, 0, 0, ...r.map(v => -c * v)];
};
const atPoint = ([u, v]: Point, r: number[]): number[][] => [[...r, 0, 0, 0, ...r.map(x => -u * x)], [0, 0, 0, ...r, ...r.map(x => -v * x)]];

/** The eigenvector of the smallest eigenvalue of a symmetric matrix (cyclic Jacobi). */
function smallest(input: number[][]): number[] {
  const n = input.length, a = input.map(r => [...r]), v: number[][] = a.map((_, i) => a.map((__, j) => (i === j ? 1 : 0)));
  const scale = a.reduce((s, r, i) => s + r[i] * r[i], 0);
  for (let sweep = 0; sweep < 80; sweep++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += a[p][q] * a[p][q];
    if (!(off > 1e-40 * scale)) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (a[p][q] === 0) continue;
      const theta = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
      const c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) { const kp = a[k][p], kq = a[k][q]; a[k][p] = c * kp - s * kq; a[k][q] = s * kp + c * kq; }
      for (let k = 0; k < n; k++) { const pk = a[p][k], qk = a[q][k]; a[p][k] = c * pk - s * qk; a[q][k] = s * pk + c * qk; }
      for (let k = 0; k < n; k++) { const kp = v[k][p], kq = v[k][q]; v[k][p] = c * kp - s * kq; v[k][q] = s * kp + c * kq; }
    }
  }
  let best = 0;
  for (let i = 1; i < n; i++) if (a[i][i] < a[best][best]) best = i;
  return v.map(r => r[best]);
}

type Seen = { time_s: number; rows: number[][] };
/** A line seen at a moment: the rays to its saved points, and (with two or more) the plane they span through the camera. */
type Sighting = { time_s: number; rays: number[][]; plane: number[] | null };
const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot3 = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** A ray moved into a plane through the camera (the plane's nearest ray to it). */
const into = (r: number[], n: number[]) => { const k = dot3(r, n); return unit(r.map((v, i) => v - k * n[i])); };

/**
 * The line between two sightings, a share f of the way from a to b, as equations on the ray -> pitch map.
 * Two sightings that disagree are two different lines: the line is turned and moved from one to the other
 * (the plane through the camera that holds it), never fitted to all their points at once. A sighting
 * with one point takes the other's direction on the ground; two with one point each move that point.
 */
function between(line: LineName, a: Sighting, b: Sighting, f: number, down: number[]): number[][] {
  if (a === b || f <= 0) return a.rays.map(r => onLine(line, r));
  if (f >= 1) return b.rays.map(r => onLine(line, r));
  const pa = planeOf(a, b, down), pb = planeOf(b, a, down);
  if (!pa || !pb) {
    const r = unit(a.rays[0].map((v, i) => v * (1 - f) + b.rays[0][i] * f));
    return [onLine(line, r)];
  }
  const sign = dot3(pa, pb) < 0 ? -1 : 1, plane = unit(pa.map((v, i) => v * (1 - f) + sign * pb[i] * f));
  const from = a.rays.length >= 2 ? a.rays : b.rays;
  return [from[0], from[from.length - 1]].map(r => onLine(line, into(r, plane)));
}
/** A sighting's plane; one with a single point gets the other's direction along the ground. */
function planeOf(s: Sighting, other: Sighting, down: number[]): number[] | null {
  if (s.plane) return s.plane;
  if (!other.plane) return null;
  const along = cross(other.plane, down), n = cross(s.rays[0], along);
  return Math.hypot(n[0], n[1], n[2]) > 1e-9 ? unit(n) : null;
}

/**
 * Your line marks as the pitch at every moment of the camera's samples (a marker model the rest of the
 * lab reads as before); null unless every mark is a line mark and one lands on a camera pose.
 */
export function lineMarkers(data: Panorama | undefined, marks: PitchKeyframe[]): MarkerModel | null {
  if (!data?.times.length || !marks.length || !marks.every(isLineMark)) return null;
  const level = lineGround(data)?.level;
  if (!level) return null;
  const seen: Record<LineName, Sighting[]> = { far: [], near: [], left: [], right: [], halfway: [] }, saved: Seen[] = [], rays: number[][] = [];
  for (const k of [...marks].sort((a, b) => a.time_s - b.time_s)) {
    const pose = panoramaMatrixAt(data, k.time_s);
    if (!pose) continue;
    const ray = (p: Point) => unit(applyRay(pose, [p[0], p[1], 1]));
    for (const line of seenLines(k)) {
      const rs = linePoints(k, line).map(l => ray(l.image));
      if (!rs.every(r => r.every(Number.isFinite))) continue;
      const n = rs.length >= 2 ? cross(rs[0], rs[rs.length - 1]) : null, plane = n && Math.hypot(n[0], n[1], n[2]) > 1e-9 ? unit(n) : null;
      seen[line].push({ time_s: k.time_s, rays: rs, plane }); rays.push(...rs);
    }
    const fill = (k.landmarks ?? []).map(l => ({ pitch: l.pitch, ray: ray(l.image) })).filter(p => p.ray.every(Number.isFinite));
    if (fill.length >= 4) { saved.push({ time_s: k.time_s, rows: fill.flatMap(p => atPoint(p.pitch, p.ray)) }); rays.push(...fill.map(p => p.ray)); }
  }
  if (!saved.length) return null;
  // One ray stands for the marked ground: every fit is scaled to give it weight 1, so fits blend between samples.
  const normal = unit([0, 1, 2].map(i => rays.reduce((s, r) => s + r[i], 0)));
  if (!normal.every(Number.isFinite)) return null;
  const fitAt = (t: number): number[] | null => {
    const s = Array.from({ length: 9 }, () => Array(9).fill(0) as number[]);
    const add = (rows: number[][], w: number) => { if (w > 0) for (const r of rows) for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) s[i][j] += w * r[i] * r[j]; };
    /** The two moments either side of t (the same one at a moment itself), and how far t is from the first to the second. */
    const around = <T extends { time_s: number }>(list: T[]) => {
      const before = list.filter(x => x.time_s <= t).at(-1), after = list.find(x => x.time_s >= t);
      const a = before ?? after!, b = after ?? before!;
      return { a, b, f: a === b ? 0 : (t - a.time_s) / (b.time_s - a.time_s), gap: Math.min(Math.abs(t - a.time_s), Math.abs(b.time_s - t)) };
    };
    let weakest = Infinity;
    for (const line of LINES) {
      if (!seen[line].length) continue;
      const { a, b, f, gap } = around(seen[line]), w = 1 / (gap + NEAR) ** 2;
      add(between(line, a, b, f, level.down), w);
      weakest = Math.min(weakest, w);
    }
    const fill = around(saved), w = FILL_WEIGHT * (Number.isFinite(weakest) ? weakest : 1);
    add(fill.a.rows, w * (1 - fill.f)); if (fill.b !== fill.a) add(fill.b.rows, w * fill.f);
    const m = smallest(s), weight = m[6] * normal[0] + m[7] * normal[1] + m[8] * normal[2];
    if (!(Math.abs(weight) > 1e-12)) return null;
    const matrix = m.map(v => v / weight);
    return matrix.every(Number.isFinite) ? matrix : null;
  };
  const times = [...new Set([...data.times, ...marks.map(k => k.time_s)])].sort((a, b) => a - b);
  const keys = times.flatMap(time_s => { const matrix = fitAt(time_s); return matrix ? [{ time_s, matrix }] : []; });
  return keys.length ? { data, normal, keys, fromLines: true } : null;
}

/**
 * The pitch line editor's start at a moment, on a run drawn from line marks: the pitch exactly as it
 * is drawn there, every line laid through two dots (in the picture where the line is), so saving it
 * untouched keeps what is drawn. Lines are listed stalest first (longest since seen in a picture), so
 * when a third of goal lines and halfway line is placed, the stalest gives way. Null where the camera
 * has no pose at that moment.
 */
export function drawnState(g: Ground, model: MarkerModel, marks: PitchKeyframe[], time: number): EditState | null {
  const pose = panoramaMatrixAt(g.data, time);
  if (!pose) return null;
  const matrix = markerMatrixAt(model, time), rect = rectOfMatrix(g, matrix), back = inverse(matrix);
  if (!rect || !back.every(Number.isFinite)) return null;
  const plan = (p: Point): Plan | null => {
    const ray = applyRay(back, [p[0], p[1], 1]), d = dot3(g.level.down, ray);
    if (!(Math.abs(d) > 1e-9 * Math.hypot(ray[0], ray[1], ray[2]))) return null;
    const q: Plan = [dot3(g.level.right, ray) / d, dot3(g.level.forward, ray) / d];
    return q.every(Number.isFinite) ? q : null;
  };
  const dots: EditState["dots"] = {}, steps = 40;
  for (const line of LINES) {
    const at = (s: number): Point => (isTouchline(line) ? [s, PLACE[line]] : [PLACE[line], s]);
    // The stretch of the line in the picture; dots at a fifth and four fifths of it, else a quarter and three quarters of the line.
    const shown = Array.from({ length: steps + 1 }, (_, i) => i / steps).filter(s => { const p = plan(at(s)), image = p && toImage(g, pose, p); return !!image && inPicture(image); });
    const [lo, hi] = shown.length ? [shown[0], shown[shown.length - 1]] : [0, 1];
    const span = Math.max(hi - lo, 0.1), middle = (lo + hi) / 2, ends = [middle - 0.3 * span, middle + 0.3 * span].map(plan_ => plan(at(plan_)));
    if (ends[0] && ends[1]) dots[line] = [ends[0], ends[1]];
  }
  const since = (line: LineName) => Math.min(...marks.filter(k => seenLines(k).includes(line)).map(k => Math.abs(k.time_s - time)));
  const touched = LINES.filter(line => dots[line]).sort((a, b) => since(b) - since(a)), box = marksBox(marks);
  return { rect, touched, dots, ...(box ? { box } : {}) };
}
