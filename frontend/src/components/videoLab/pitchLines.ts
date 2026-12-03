import { applyRay, groundCalibration, multiply } from "./atlasGeometry";
import { fitLandmarks, fixesPitch, inverse, PITCH_CORNERS, project, type Landmark, type Point } from "./landmarks";
import { levelGround, type Level } from "./levelGround";
import { levelPitch } from "./livePitch";
import { panoramaMatrixAt, type Panorama } from "./panorama";
import { BOX_FAR, BOX_NEAR, boxCorner, boxFromCorner, markBox, marksBox, type BoxShare } from "./penaltyBox";
import type { Camera, Corners, PitchKeyframe } from "./pitch";
import { markerImageToPitch } from "./pitchMarkers";

/* The pitch as five lines you drag on the paused video (owner request, 3 December 2026: "I should be
 * able to move the pitch boundaries and halfway line on the actual video player").
 *
 * A sideline camera rarely shows four known pitch points at once, so the corner editor (spec 800) has
 * little to hold on to. It nearly always shows stretches of lines: the far touchline, the halfway
 * line, a goal line. The pitch starts as a rectangle on the camera's level ground (levelGround: a
 * plan view true up to one scale), so each line is one or two numbers and a line you can see fixes them:
 *   - a line's two dots lay it on the painted line, and the lines you have not placed turn with it;
 *   - a short stretch has one dot, which slides the line;
 *   - the halfway line is always midway between the goal lines, so placing two of the three places the third.
 * Lines out of view keep their place until a moment that shows them, or can be brought into view.
 *
 * The level ground is only an estimate, and on real footage painted lines that are square on the
 * grass are often not square on it. So the picture decides: a line laid through two dots stays
 * exactly on those dots whatever is placed afterwards, and the pitch is the one perspective map that
 * takes the placed lines to their places (planMap). The rectangle only says where the lines you have
 * not placed go: alongside the placed line of their pair where there is one, square to the line you
 * moved last otherwise. Four placed lines (both touchlines and two of goal line, goal line, halfway)
 * fix the pitch outright.
 *
 * Saving writes an ordinary spec 800 pitch mark at that moment: points of the pitch with their
 * pitch positions, which the marker model fits exactly, so the outline, halfway line, penalty boxes
 * and the live 2D pitch all follow it through the camera's pan and zoom with no other change. The
 * lines you placed are saved as named points on those lines; a line placed at one moment is passed to
 * the other line marks that never saw it (resolveLineMarks). */

export type LineName = "far" | "near" | "left" | "right" | "halfway";
export const LINES: LineName[] = ["far", "near", "left", "right", "halfway"];
export const LINE_LABEL: Record<LineName, string> = { far: "Far touchline", near: "Near touchline", left: "Left goal line", right: "Right goal line", halfway: "Halfway line" };
/** Ground position in the camera-level plan: across (to the camera's right) and away, in camera heights. */
export type Plan = [number, number];
/** The pitch on the plan: its touchlines run along `angle`; left/right are the goal lines' places along
 * that direction and near/far the touchlines' places across it. */
export type Rect = { angle: number; left: number; right: number; near: number; far: number };
export type Ground = { data: Panorama; level: Level };
/** rect: where the lines you have not placed go. touched: the lines you have placed, oldest first.
 * dots: where you left each placed line's dots; a line with two is laid exactly through them.
 * box: the penalty boxes' size, once you have set one (spec 1040); else they are drawn at the FA size. */
export type EditState = { rect: Rect; touched: LineName[]; dots: Partial<Record<LineName, Plan[]>>; box?: BoxShare };
export type LineDot = { image: Point; plan: Plan };
export type LineView = { line: LineName; path: Point[]; dots: LineDot[]; anchor: Plan };
export type LineDrag = { line: LineName; index: number; dots: Plan[]; to: Plan };

/** How far outside the picture a dot you dropped is still kept as yours. */
export const REACH = 0.15;
/** What the editor shows (owner, 3 December 2026): the picture at full size and only what lies in it.
 * A dot you dropped that the camera then carries off the picture still lays its line. */
export const IN_PICTURE = 0;
const SAMPLES = 160;
const FILL = /^Pitch fit \d+$/;
const dot3 = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const axes = (angle: number) => { const c = Math.cos(angle), s = Math.sin(angle); return { e: [c, s], n: [-s, c] }; };
const isTouchline = (line: LineName) => line === "far" || line === "near";
const mid = (a: Plan, b: Plan): Plan => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const finite = (r: Rect) => [r.angle, r.left, r.right, r.near, r.far].every(Number.isFinite) && r.right - r.left > 1e-6 && r.far - r.near > 1e-6;

/** The poses the editor works in: the run's poses carried by the frame-to-frame camera motion where it
 * has them (labCamera), else the registered poses wherever the camera holds them. */
export const posesOf = (camera: Camera | undefined): Panorama | undefined => camera?.poses ?? camera?.markers?.data ?? camera?.panorama?.data ?? camera?.proposal?.data;

/** The level ground the lines live on; null when the run has no atlas poses or its pan cannot fix the horizon. */
export function lineGround(data: Panorama | undefined): Ground | null {
  if (!data?.projection) return null;
  const level = levelGround(data);
  return level ? { data, level } : null;
}

/** A picture point's place on the ground; null at or above the horizon. */
export function toPlan({ level }: Ground, pose: number[], [x, y]: Point): Plan | null {
  const ray = applyRay(pose, [x, y, 1]), d = dot3(level.down, ray);
  if (!(d > 0.01 * Math.hypot(ray[0], ray[1], ray[2]))) return null;
  const p: Plan = [dot3(level.right, ray) / d, dot3(level.forward, ray) / d];
  return p.every(Number.isFinite) ? p : null;
}

/** A ground point in the picture; null behind the camera. */
export function toImage({ level }: Ground, pose: number[], [x, z]: Plan): Point | null {
  const q = applyRay(inverse(pose), level.down.map((v, i) => v + x * level.right[i] + z * level.forward[i]));
  const p: Point = [q[0] / q[2], q[1] / q[2]];
  return q[2] > 1e-9 && p.every(Number.isFinite) ? p : null;
}

/** World ray -> normalised pitch (near-left 0,0; far-right 1,1) for a rectangle. */
export function rectMatrix({ level }: Ground, r: Rect): number[] {
  const { e, n } = axes(r.angle), l = r.right - r.left, w = r.far - r.near;
  return [
    ...level.right.map((v, i) => (e[0] * v + e[1] * level.forward[i] - r.left * level.down[i]) / l),
    ...level.right.map((v, i) => (n[0] * v + n[1] * level.forward[i] - r.near * level.down[i]) / w),
    ...level.down,
  ];
}

const planOf = (r: Rect, [u, v]: Point): Plan => { const { e, n } = axes(r.angle), a = r.left + u * (r.right - r.left), b = r.near + v * (r.far - r.near); return [a * e[0] + b * n[0], a * e[1] + b * n[1]]; };

/** The rectangle nearest four ground corners (near-left, near-right, far-right, far-left). */
function rectOfCorners(c: Plan[]): Rect | null {
  const angle = Math.atan2(c[1][1] - c[0][1] + c[2][1] - c[3][1], c[1][0] - c[0][0] + c[2][0] - c[3][0]), { e, n } = axes(angle);
  const along = (p: Plan) => e[0] * p[0] + e[1] * p[1], across = (p: Plan) => n[0] * p[0] + n[1] * p[1];
  const r = { angle, left: (along(c[0]) + along(c[3])) / 2, right: (along(c[1]) + along(c[2])) / 2, near: (across(c[0]) + across(c[1])) / 2, far: (across(c[2]) + across(c[3])) / 2 };
  return finite(r) ? r : null;
}

/** The rectangle nearest a world ray -> normalised pitch map (your marks, reviewed corners or the outline's plan). */
export function rectOfMatrix({ level }: Ground, matrix: number[]): Rect | null {
  const back = inverse(matrix);
  if (!back.every(Number.isFinite)) return null;
  const corners: Plan[] = [];
  for (const [u, v] of PITCH_CORNERS) {
    const ray = applyRay(back, [u, v, 1]), d = dot3(level.down, ray);
    // A pitch corner is on the ground, so below the horizon whichever sign the map gave its ray.
    if (!(Math.abs(d) > 1e-9 * Math.hypot(ray[0], ray[1], ray[2]))) return null;
    corners.push([dot3(level.right, ray) / d, dot3(level.forward, ray) / d]);
  }
  return corners.every(p => p.every(Number.isFinite)) ? rectOfCorners(corners) : null;
}

/** Where the editor opens at a moment: the pitch as currently drawn (your marks, else the reviewed
 * corners, else the outline's rectangle on the ground), else a rectangle in front of the camera. The
 * drawn pitch may be placed through other poses than the editor's (registered, not motion-carried),
 * so it is taken as it lies in the picture at that moment. */
export function startRect(g: Ground, camera: Camera | undefined, time: number): Rect | null {
  const pose = panoramaMatrixAt(g.data, time), bound = camera?.panorama ?? camera?.proposal;
  const reviewed = camera?.panorama?.review.corners ? groundCalibration(camera.panorama.data, camera.panorama.review.corners, null) : null;
  const through = (data: Panorama, matrix: number[] | null | undefined) => { const at = matrix && panoramaMatrixAt(data, time); return at ? multiply(matrix!, at) : null; };
  const picture = camera?.markers ? markerImageToPitch(camera.markers, time) : reviewed ? through(camera!.panorama!.data, reviewed.matrix) : bound ? through(bound.data, camera?.plan ?? levelPitch(bound)) : null;
  const drawn = picture && pose && rectOfMatrix(g, multiply(picture, inverse(pose)));
  if (drawn) return drawn;
  return pose ? viewRect(g, pose) : null;
}

/** A rectangle in front of the camera with all five lines in the picture: where to start again. */
export function viewRect(g: Ground, pose: number[]): Rect | null {
  const corners = ([[0.15, 0.9], [0.85, 0.9], [0.75, 0.45], [0.25, 0.45]] as Point[]).map(p => toPlan(g, pose, p));
  return corners.every(Boolean) ? rectOfCorners(corners as Plan[]) : null;
}

/** A line's two ends on the plan: touchlines from the left goal line to the right, the others from the near touchline to the far. */
export function lineEnds(r: Rect, line: LineName): [Plan, Plan] {
  const h = (r.left + r.right) / 2, at = (a: number, b: number) => planOf({ ...r, left: 0, right: 1, near: 0, far: 1 }, [a, b]);
  return line === "far" ? [at(r.left, r.far), at(r.right, r.far)] : line === "near" ? [at(r.left, r.near), at(r.right, r.near)]
    : line === "left" ? [at(r.left, r.near), at(r.left, r.far)] : line === "right" ? [at(r.right, r.near), at(r.right, r.far)] : [at(h, r.near), at(h, r.far)];
}

/** A line's two ends on the normalised pitch, in the same order. */
const pitchEnds = (line: LineName): [Point, Point] => isTouchline(line) ? [[0, PLACE[line]], [1, PLACE[line]]] : [[PLACE[line], 0], [PLACE[line], 1]];

/** The nearest point of the rectangle's line to a ground point. */
function onLine(r: Rect, line: LineName, p: Plan): Plan {
  const { e, n } = axes(r.angle), across = isTouchline(line), d = across ? n : e;
  const want = line === "halfway" ? (r.left + r.right) / 2 : r[line], gap = want - (d[0] * p[0] + d[1] * p[1]);
  return [p[0] + gap * d[0], p[1] + gap * d[1]];
}

/** A line on the plan: a x + b z + c = 0. */
type Line3 = [number, number, number];
const cross3 = (a: number[], b: number[]): Line3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const through = (p: Plan, q: Plan): Line3 => cross3([p[0], p[1], 1], [q[0], q[1], 1]);
const meet = (a: Line3, b: Line3): Plan | null => { const p = cross3(a, b); return Math.abs(p[2]) > 1e-12 * Math.hypot(p[0], p[1], p[2]) ? [p[0] / p[2], p[1] / p[2]] : null; };
/** Each line's place on the normalised pitch: u for the goal lines and halfway line, v for the touchlines. */
const PLACE: Record<LineName, number> = { near: 0, far: 1, left: 0, right: 1, halfway: 0.5 };
const rectLine = (r: Rect, line: LineName): Line3 => { const { e, n } = axes(r.angle), d = isTouchline(line) ? n : e; return [d[0], d[1], -(line === "halfway" ? (r.left + r.right) / 2 : r[line])]; };
type Placed = Pick<EditState, "touched" | "dots">;
/** The two dots a line is laid through, when you have placed it with two. */
const pinned = (s: Placed, line: LineName): [Plan, Plan] | null => {
  const d = s.touched.includes(line) ? s.dots[line] : undefined;
  return d?.length === 2 && Math.hypot(d[1][0] - d[0][0], d[1][1] - d[0][1]) > 1e-9 ? [d[0], d[1]] : null;
};
/** The two of goal line, goal line and halfway line that fix the pitch along its length: the ones you
 * placed (never all three: the oldest is given up), then the left and right goal lines. */
function lengthPair(s: Placed): [LineName, LineName] {
  const all: LineName[] = ["left", "right", "halfway"], picked = all.filter(l => s.touched.includes(l)).slice(0, 2);
  for (const l of all) if (picked.length < 2 && !picked.includes(l)) picked.push(l);
  return [picked[0], picked[1]];
}
/** A pair of lines on the plan. A line laid through two dots is exactly that line. Its partner, when
 * not laid itself, runs alongside it: through its own single dot, else through the rectangle's line
 * where that is nearest the laid line's middle. With neither laid, both are the rectangle's. */
function pairLines(s: EditState, a: LineName, b: LineName): [Line3, Line3] {
  const pa = pinned(s, a), pb = pinned(s, b);
  if (pa && pb) return [through(...pa), through(...pb)];
  if (!pa && !pb) return [rectLine(s.rect, a), rectLine(s.rect, b)];
  const pins = (pa ?? pb) as [Plan, Plan], other = pa ? b : a, own = s.touched.includes(other) ? s.dots[other] : undefined;
  const at = own?.length === 1 ? own[0] : onLine(s.rect, other, mid(...pins));
  const beside = through(at, [at[0] + pins[1][0] - pins[0][0], at[1] + pins[1][1] - pins[0][1]]);
  return pa ? [through(...pins), beside] : [beside, through(...pins)];
}
/** Do the pitch's corners make a proper four-sided shape on the plan, the right way round and with no
 * line of the pitch at the horizon? */
function sound(map: number[]): boolean {
  const back = inverse(map), rays = PITCH_CORNERS.map(([u, v]) => applyRay(back, [u, v, 1]));
  if (!rays.every(q => q.every(Number.isFinite) && Math.abs(q[2]) > 1e-12 * Math.hypot(q[0], q[1], q[2])) || !rays.every(q => q[2] > 0 === rays[0][2] > 0)) return false;
  const c = rays.map(q => [q[0] / q[2], q[1] / q[2]]);
  return c.every((p, i) => { const q = c[(i + 1) % 4], r = c[(i + 2) % 4]; return (q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]) > 1e-9; });
}
/** The pitch a state describes: the perspective map from the plan to the normalised pitch that takes
 * both touchlines and two of goal line, goal line and halfway line to their places. Null when those
 * four lines do not make a pitch (two of a pair crossing inside it, a line folded past its opposite). */
export function planMap(s: EditState): number[] | null {
  if (!finite(s.rect)) return null;
  const [a, b] = lengthPair(s), [near, far] = pairLines(s, "near", "far"), [la, lb] = pairLines(s, a, b);
  const points = ([[la, PLACE[a]], [lb, PLACE[b]]] as [Line3, number][]).flatMap(([lu, u]) => ([[near, 0], [far, 1]] as [Line3, number][]).map(([lv, v]) => ({ image: meet(lu, lv), pitch: [u, v] as Point })));
  if (!points.every((q): q is { image: Plan; pitch: Point } => !!q.image)) return null;
  const map = fitLandmarks(points);
  return map && sound(map) ? map : null;
}
const levelRows = ({ level }: Ground) => [...level.right, ...level.forward, ...level.down];
/** World ray -> normalised pitch for the pitch a state describes. */
export const stateMatrix = (g: Ground, s: EditState): number[] | null => { const map = planMap(s); return map && multiply(map, levelRows(g)); };

/** Where a pitch (plan -> normalised pitch) has one of its lines on the plan. */
const mapLine = (map: number[], line: LineName): Line3 => { const row = isTouchline(line) ? 3 : 0, c = PLACE[line]; return [map[row] - c * map[6], map[row + 1] - c * map[7], map[row + 2] - c * map[8]]; };

/** The rectangle a perspective map was built on (planMap), given the lines placed in it: the lines
 * nobody laid are read back off the map, so building the map again gives the same pitch. `base`
 * (the rectangle nearest the map) settles which way round it is. */
function rectOfMap(map: number[], placed: Placed, base: Rect): Rect | null {
  const [a, b] = lengthPair(placed), lineOf = (line: LineName) => mapLine(map, line);
  const laid = (l: LineName) => pinned(placed, l), slope = (l: Line3) => Math.atan2(-l[0], l[1]);
  let angle: number;
  if (!laid("near") && !laid("far")) angle = slope(lineOf("near"));
  else if (!laid(a) && !laid(b)) angle = slope(lineOf(a)) - Math.PI / 2;
  else {
    // Both pairs have a laid line, so the map does not hold the rectangle's direction: it is the line laid last.
    const last = [...placed.touched].reverse().find(laid)!, [p, q] = laid(last)!;
    angle = Math.atan2(q[1] - p[1], q[0] - p[0]) - (isTouchline(last) ? 0 : Math.PI / 2);
  }
  angle += Math.PI * Math.round((base.angle - angle) / Math.PI);
  const { e, n } = axes(angle);
  const value = (line: LineName, partner: LineName): number => {
    const d = isTouchline(line) ? n : e, now = (p: Plan) => d[0] * p[0] + d[1] * p[1], own = laid(line), beside = laid(partner), l = lineOf(line);
    if (own) return now(mid(...own));
    if (beside) {
      const dot = placed.touched.includes(line) ? placed.dots[line] : undefined;
      if (dot?.length === 1) return now(dot[0]);
      // The line passes through the rectangle's line where that is nearest its laid partner's middle.
      const m = mid(...beside);
      return now(m) - (l[0] * m[0] + l[1] * m[1] + l[2]) / (l[0] * d[0] + l[1] * d[1]);
    }
    const k = -l[2] / (l[0] * l[0] + l[1] * l[1]);
    return now([l[0] * k, l[1] * k]);
  };
  const along: Partial<Record<LineName, number>> = { [a]: value(a, b), [b]: value(b, a) };
  const left = along.left ?? 2 * along.halfway! - along.right!, right = along.right ?? 2 * along.halfway! - along.left!;
  const rect = { angle, left, right, near: value("near", "far"), far: value("far", "near") };
  return finite(rect) ? rect : null;
}

/** Each of the five lines at a moment: the stretch of it in (or just beside) the picture, its dots and
 * the ground point it turns about. A line the camera is not looking at has no path and no dots. */
export function linesInView(g: Ground, pose: number[], s: EditState, reach = REACH): LineView[] {
  const inReach = (p: Point | null): p is Point => !!p && p.every(v => v >= -reach && v <= 1 + reach);
  const map = planMap(s), back = map && inverse(map);
  return LINES.map(line => {
    const [a, b] = back ? pitchEnds(line).map(p => project(back, p)) as [Plan, Plan] : lineEnds(s.rect, line);
    const samples = Array.from({ length: SAMPLES + 1 }, (_, i) => { const t = i / SAMPLES, plan: Plan = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; return { plan, image: toImage(g, pose, plan) }; });
    // The longest unbroken stretch within reach.
    let best: [number, number] | null = null, from = -1;
    samples.forEach((p, i) => {
      if (inReach(p.image)) { if (from < 0) from = i; if (!best || i - from > best[1] - best[0]) best = [from, i]; } else from = -1;
    });
    const run = best ? samples.slice((best as [number, number])[0], (best as [number, number])[1] + 1) as { plan: Plan; image: Point }[] : [];
    // Your dots, on the line as drawn (a laid line passes through its two exactly).
    const span = [b[0] - a[0], b[1] - a[1]], foot = (p: Plan): Plan => { const t = ((p[0] - a[0]) * span[0] + (p[1] - a[1]) * span[1]) / (span[0] * span[0] + span[1] * span[1]); return [a[0] + t * span[0], a[1] + t * span[1]]; };
    const kept = (s.dots[line] ?? []).map(foot).map(plan => ({ plan, image: toImage(g, pose, plan) })).filter((d): d is LineDot => inReach(d.image));
    let dots: LineDot[] = kept;
    if (!kept.length || kept.length < (s.dots[line]?.length ?? 0)) {
      // Dots at a fifth and four fifths of the stretch as drawn; a short stretch gets one.
      const lengths = run.map((p, i) => i ? Math.hypot(p.image[0] - run[i - 1].image[0], p.image[1] - run[i - 1].image[1]) : 0);
      const total = lengths.reduce((sum, v) => sum + v, 0);
      const at = (share: number) => { let walked = 0; for (let i = 1; i < run.length; i++) { walked += lengths[i]; if (walked >= share * total) return run[i]; } return run[run.length - 1]; };
      dots = !run.length ? [] : total < 0.12 ? [at(0.5)] : [at(0.2), at(0.8)];
    }
    const anchor = dots.length === 2 ? mid(dots[0].plan, dots[1].plan) : dots.length ? dots[0].plan : mid(a, b);
    return { line, path: run.map(p => p.image), dots, anchor };
  });
}

export type BoxHandle = { end: "near" | "far"; image: Point };
export type BoxView = { side: "Left" | "Right"; runs: Point[][]; path: Point[]; handles: BoxHandle[] };

/** The two penalty boxes at a moment, on the pitch a state describes: the stretches of their three
 * sides in (or just beside) the picture, and the front corners in it, which are dragged to size them. */
export function boxesInView(g: Ground, pose: number[], s: EditState, box: BoxShare, reach = REACH): BoxView[] {
  const map = planMap(s), back = map && inverse(map);
  if (!back) return [];
  const inReach = (p: Point | null): p is Point => !!p && p.every(v => v >= -reach && v <= 1 + reach);
  const at = (pitch: Point) => toImage(g, pose, project(back, pitch) as Plan);
  return (["Left", "Right"] as const).map(side => {
    const goal = side === "Left" ? 0 : 1, corners: Point[] = [[goal, boxCorner(side, box, "near")[1]], boxCorner(side, box, "near"), boxCorner(side, box, "far"), [goal, boxCorner(side, box, "far")[1]]];
    const runs: Point[][] = [];
    let run: Point[] = [];
    for (let k = 0; k < 3; k++) for (let i = k ? 1 : 0; i <= SAMPLES / 4; i++) {
      const t = i / (SAMPLES / 4), [a, b] = [corners[k], corners[k + 1]], p = at([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      if (inReach(p)) run.push(p); else if (run.length) { if (run.length > 1) runs.push(run); run = []; }
    }
    if (run.length > 1) runs.push(run);
    const handles = (["near", "far"] as const).flatMap(end => { const image = at(boxCorner(side, box, end)); return image && inReach(image) ? [{ end, image }] : []; });
    return { side, runs, path: runs.flat(), handles };
  });
}

/** The box size after dragging a box's front corner to a ground point; the state as it was when that is no box. */
export function dragBox(s: EditState, side: "Left" | "Right", to: Plan): EditState {
  const map = planMap(s), box = map && boxFromCorner(side, project(map, to));
  return box ? { ...s, box } : s;
}

/** Keep the halfway line midway between the goal lines by giving up whichever was placed longest ago
 * (rank: higher is more recent, -1 never). Ties: the halfway line follows the goal lines; two goal
 * lines that were never placed move together, keeping the pitch's length. */
function midline(v: { left: number; right: number; halfway: number }, rank: (line: LineName) => number): { left: number; right: number; given: LineName[] } {
  const ranks = { left: rank("left"), right: rank("right"), halfway: rank("halfway") }, low = Math.min(ranks.left, ranks.right, ranks.halfway);
  if (ranks.halfway === low) return { left: v.left, right: v.right, given: ["halfway"] };
  if (ranks.left === low && ranks.right === low) { const half = (v.right - v.left) / 2; return { left: v.halfway - half, right: v.halfway + half, given: ["left", "right"] }; }
  return ranks.left === low ? { left: 2 * v.halfway - v.right, right: v.right, given: ["left"] } : { left: v.left, right: 2 * v.halfway - v.left, given: ["right"] };
}

/** The pitch after dragging one dot of a line to a ground point. A line with two dots is laid through
 * both, and stays exactly there whatever is placed afterwards; the lines you have not placed turn
 * with it about the other dot. Where that would fold the pitch (the line crossing its pair inside
 * it), the line slides with the dot instead, keeping its direction, so the dot still follows the
 * pointer and the other dot can be laid next. A line with one dot slides. A drag that would fold the
 * pitch either way (a line past its opposite) changes nothing. */
export function dragLine(from: EditState, drag: LineDrag, anchors: Record<LineName, Plan>): EditState {
  return withBox((drag.dots.length === 2 ? moved(from, drag, anchors, true) : null) ?? moved(from, drag, anchors, false), from) ?? from;
}

/** The pitch after moving a whole line by a step on the ground, keeping its direction (owner, 3
 * December 2026: "i cannot pull the near touchline backwards to the white cones ... moving the green
 * dots rotates the green line"). `dots` are the line's dots as the editor shows them; both move by the
 * step, so the line is laid through them where it now lies. The other placed lines stay where they are.
 * A slide that would fold the pitch (the line past its opposite) changes nothing. */
export function slideLine(from: EditState, line: LineName, dots: Plan[], by: Plan, anchors: Record<LineName, Plan>): EditState {
  if (!dots.length || !by.every(Number.isFinite)) return from;
  return withBox(moved(from, { line, index: 0, dots, to: [dots[0][0] + by[0], dots[0][1] + by[1]] }, anchors, false), from) ?? from;
}

/** A new state keeps the box size of the state it came from. */
const withBox = (next: EditState | null, from: EditState): EditState | null => next && from.box && !next.box ? { ...next, box: from.box } : next;

function moved(from: EditState, drag: LineDrag, anchors: Record<LineName, Plan>, turn: boolean): EditState | null {
  const { rect } = from, { line, to } = drag, was = axes(rect.angle);
  let angle = rect.angle;
  const pivot = turn ? drag.dots[1 - drag.index] : null;
  if (pivot) {
    const d = [to[0] - pivot[0], to[1] - pivot[1]];
    if (Math.hypot(d[0], d[1]) < 1e-6) return null;
    // The line through the two dots has no front or back: take the turn nearer the pitch as it was,
    // so a dot dragged past the other never flips the pitch end for end.
    angle = Math.atan2(d[1], d[0]) - (isTouchline(line) ? 0 : Math.PI / 2);
    if (Math.cos(angle - rect.angle) < 0) angle += Math.PI;
  }
  const { e, n } = axes(angle);
  const along = (p: Plan) => e[0] * p[0] + e[1] * p[1], across = (p: Plan) => n[0] * p[0] + n[1] * p[1];
  const placed = [...from.touched.filter(l => l !== line), line];
  const build = (keep: boolean): Rect & { given: LineName[] } => {
    // Turning: a placed line (when kept) passes through its own anchor; any other keeps its distance from the pivot.
    const carried = (name: LineName, old: number, d: number[], now: (p: Plan) => number) => !pivot ? old
      : keep && from.touched.includes(name) ? now(anchors[name]) : now(pivot) + old - (d[0] * pivot[0] + d[1] * pivot[1]);
    const touchline = (name: "near" | "far") => name === line ? across(to) : carried(name, rect[name], was.n, across);
    const goal = (name: "left" | "right" | "halfway") => name === line ? along(to) : carried(name, name === "halfway" ? (rect.left + rect.right) / 2 : rect[name], was.e, along);
    const m = midline({ left: goal("left"), right: goal("right"), halfway: goal("halfway") }, l => placed.indexOf(l));
    return { angle, left: m.left, right: m.right, near: touchline("near"), far: touchline("far"), given: m.given };
  };
  // The dragged line's dots: laid through the other dot, or both carried along with the slide.
  const held = drag.dots[drag.index], mine = drag.dots.map((p, i): Plan => i === drag.index ? to : pivot ? p : [p[0] + to[0] - held[0], p[1] + to[1] - held[1]]);
  // If holding the rectangle to the placed lines would fold it, it turns as one piece instead.
  for (const keep of pivot ? [true, false] : [true]) {
    const built = build(keep);
    if (!finite(built)) continue;
    const { given, ...next } = built;
    const touched = placed.filter(l => !given.includes(l));
    const dots: EditState["dots"] = {};
    for (const l of touched) {
      const old = l === line ? mine : from.dots[l];
      // Two dots are kept where they were dropped; a single dot rides on the rectangle's line.
      if (old) dots[l] = old.length === 2 ? old : old.map(p => onLine(next, l, p));
    }
    const state = { rect: next, touched, dots };
    if (planMap(state)) return state;
  }
  return null;
}

/** Where each line goes when it is brought into view: a picture point it will pass through. */
const IN_VIEW: Record<LineName, Point> = { near: [0.5, 0.9], far: [0.5, 0.45], left: [0.2, 0.67], right: [0.8, 0.67], halfway: [0.5, 0.67] };

/** Put a line the camera is not showing through the picture, so it can be dragged; it does not count
 * as placed until you drag it. Null when that would fold the pitch. */
export function bringIntoView(g: Ground, pose: number[], s: EditState, line: LineName): EditState | null {
  const to = toPlan(g, pose, IN_VIEW[line]);
  if (!to) return null;
  const anchors = Object.fromEntries(linesInView(g, pose, s).map(l => [l.line, l.anchor])) as Record<LineName, Plan>;
  const next = dragLine(s, { line, index: 0, dots: [to], to }, anchors);
  if (next === s) return null;
  const { [line]: _dropped, ...dots } = next.dots;
  return s.touched.includes(line) ? next : { rect: next.rect, touched: next.touched.filter(l => l !== line), dots, ...(next.box ? { box: next.box } : {}) };
}

/** Is this a mark the line editor saved (rather than a corner mark)? */
export const isLineMark = (k: PitchKeyframe): boolean => k.fit_corner_indices?.length === 0 && !!k.landmarks?.some(l => FILL.test(l.name ?? ""));

/** The lines placed in a line mark, in the order they were saved. */
export function markLines(k: PitchKeyframe): LineName[] {
  if (!isLineMark(k)) return [];
  const out: LineName[] = [];
  for (const l of k.landmarks ?? []) { const line = LINES.find(n => l.name?.startsWith(`${LINE_LABEL[n]},`)); if (line && !out.includes(line)) out.push(line); }
  return out;
}

/** A saved line mark back as the editor's state; null where its moment has no camera pose. */
export function markState(g: Ground, k: PitchKeyframe): EditState | null {
  const pose = panoramaMatrixAt(g.data, k.time_s), fit = pose && fitLandmarks((k.landmarks ?? []).map(l => ({ image: l.image, pitch: l.pitch })));
  const matrix = pose && fit ? multiply(fit, inverse(pose)) : null, base = matrix && rectOfMatrix(g, matrix);
  if (!pose || !matrix || !base) return null;
  const dots: EditState["dots"] = {}, touched = markLines(k);
  for (const line of touched) dots[line] = (k.landmarks ?? []).filter(l => l.name?.startsWith(`${LINE_LABEL[line]},`)).flatMap(l => { const p = toPlan(g, pose, l.image); return p ? [p] : []; });
  const rect = rectOfMap(multiply(matrix, inverse(levelRows(g))), { touched, dots }, base) ?? base, box = markBox(k);
  return { rect, touched, dots, ...(box ? { box } : {}) };
}

/** The editor's state on opening at a moment. A line mark saved at this moment reopens as saved. Else
 * the nearest line mark in time: its lines lie on the ground, so they are the pitch at every moment,
 * exactly where it is drawn before the first mark and after the last (and close to it between two).
 * Else the pitch as drawn by anything else (startRect), else a rectangle in view. Null where the
 * camera has no pose or is not looking at the ground. */
export function openState(g: Ground, camera: Camera | undefined, marks: PitchKeyframe[], time: number): EditState | null {
  const lines = marks.filter(isLineMark).sort((a, b) => Math.abs(a.time_s - time) - Math.abs(b.time_s - time));
  // The run has one box size, whichever mark holds it (a mark whose moment shows no box cannot).
  const box = marksBox(lines), sized = (s: EditState): EditState => box ? { ...s, box } : s;
  for (const k of lines) { const state = markState(g, k); if (state && planMap(state)) return sized(state); }
  const rect = startRect(g, camera, time);
  return rect ? sized({ rect, touched: [], dots: {} }) : null;
}

const OFF_SCREEN: Corners = [[-0.6, 1.8], [1.6, 1.8], [1.6, -0.6], [-0.6, -0.6]];
const clamp = (p: Point): Point => [Math.min(3, Math.max(-2, p[0])), Math.min(3, Math.max(-2, p[1]))];
const GRID = [0.08, 0.36, 0.64, 0.92];
/** The least two saved points of one laid line may be apart, as a share of the pitch. */
const SPREAD = 0.1;
const area = (a: Point, b: Point, c: Point) => Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;

/** The pitch as a pitch mark at a moment: pitch points that pin it exactly, plus each placed line's
 * dots as named points on that line. Null where the camera has no pose or too little of the pitch
 * lies in front of it to pin. */
export function lineMark(g: Ground, time_s: number, s: EditState): PitchKeyframe | null {
  const pose = panoramaMatrixAt(g.data, time_s), map = planMap(s);
  if (!pose || !map) return null;
  const back = inverse(map), image = (pitch: Point) => toImage(g, pose, project(back, pitch));
  const safe = (p: Point | null): p is Point => !!p && p.every(v => v >= -1.9 && v <= 2.9);
  // Spread pitch points in front of the camera: every one in or around the picture, or the best four.
  const all = GRID.flatMap(u => GRID.map(v => ({ pitch: [u, v] as Point, image: image([u, v]) }))).filter((c): c is { pitch: Point; image: Point } => safe(c.image));
  const around = all.filter(c => c.image.every(v => v >= -0.75 && v <= 1.75)), seen = all.filter(c => c.image.every(v => v >= -0.2 && v <= 1.2));
  const quad = (pool: typeof all) => {
    let best: { score: number; points: typeof all } | null = null;
    for (let a = 0; a < pool.length; a++) for (let b = a + 1; b < pool.length; b++) for (let c = b + 1; c < pool.length; c++) for (let d = c + 1; d < pool.length; d++) {
      const q = [pool[a], pool[b], pool[c], pool[d]], score = Math.min(area(q[0].pitch, q[1].pitch, q[2].pitch), area(q[0].pitch, q[1].pitch, q[3].pitch), area(q[0].pitch, q[2].pitch, q[3].pitch), area(q[1].pitch, q[2].pitch, q[3].pitch));
      if (!best || score > best.score) best = { score, points: q };
    }
    return best as { score: number; points: typeof all } | null;
  };
  const inPicture = quad(seen), four = inPicture && inPicture.score >= 0.03 ? inPicture : quad(all);
  const pins = around.length >= 6 && fixesPitch(around.map(p => p.pitch)) ? around : four?.points;
  if (!pins || !fixesPitch(pins.map(p => p.pitch))) return null;
  const landmarks: Landmark[] = pins.map((p, i) => ({ name: `Pitch fit ${i + 1}`, pitch: p.pitch, image: p.image }));
  for (const line of s.touched) {
    const onPitch = (t: number): Point => isTouchline(line) ? [t, PLACE[line]] : [PLACE[line], t], unit = (x: number) => Math.min(1, Math.max(0, x));
    const dots = s.dots[line] ?? [], axis = isTouchline(line) ? 0 : 1, along = dots.map(dot => project(map, dot)[axis]);
    // A dot is saved where you dropped it, at its place along its line. One dragged past the end of
    // the pitch is saved as the pitch's end of that line...
    let points = dots.map((dot, i) => {
      const t = unit(along[i]), at = project(map, dot)[1 - axis], across = Math.abs(at - PLACE[line]) < 1e-9 ? PLACE[line] : unit(at);
      return t === along[i] ? { pitch: (axis ? [across, t] : [t, across]) as Point, image: toImage(g, pose, dot) } : { pitch: onPitch(t), image: image(onPitch(t)) };
    });
    if (points.length === 2) {
      // ...and a laid line is always saved as two points apart, so it reads back as the same line.
      const [t0, t1] = points.map(q => q.pitch[axis]);
      let places: number[] | null = null;
      if (Math.abs(t1 - t0) < SPREAD) { const c = Math.min(1 - SPREAD / 2, Math.max(SPREAD / 2, (t0 + t1) / 2)), way = t1 < t0 ? -1 : 1; places = [c - way * SPREAD / 2, c + way * SPREAD / 2]; }
      if (!(places ? places.map(t => image(onPitch(t))) : points.map(q => q.image)).every(safe)) { const ok = Array.from({ length: 21 }, (_, i) => i / 20).filter(t => safe(image(onPitch(t)))); places = ok.length >= 2 ? [ok[0], ok[ok.length - 1]] : []; }
      if (places) points = places.map(t => ({ pitch: onPitch(t), image: image(onPitch(t)) }));
    }
    points.forEach((q, i) => { if (safe(q.image)) landmarks.push({ name: `${LINE_LABEL[line]}, point ${i + 1}`, pitch: q.pitch, image: q.image }); });
  }
  if (s.box) {
    // The box size, as one front corner where the camera sees it (in the picture if one is, else
    // the nearest the picture a review can hold); a moment that sees no box cannot hold it.
    const corners = (["Left", "Right"] as const).flatMap(side => (["near", "far"] as const).map(end => { const pitch = boxCorner(side, s.box!, end); return { name: end === "near" ? BOX_NEAR(side) : BOX_FAR(side), pitch, image: image(pitch) }; }))
      .filter((c): c is { name: string; pitch: Point; image: Point } => safe(c.image));
    const off = (p: Point) => Math.max(0, -p[0], p[0] - 1, -p[1], p[1] - 1);
    const best = corners.sort((a, b) => off(a.image) - off(b.image))[0];
    if (best) landmarks.push(best);
  }
  const corners = PITCH_CORNERS.map((p, i) => { const at = image(p); return at ? clamp(at) : OFF_SCREEN[i]; });
  return { time_s, corners, landmarks, fit_corner_indices: [] };
}

type Entry = { time_s: number; state: EditState };
const nearestTo = (entry: Entry, others: Entry[], has: (o: Entry) => boolean): Entry | undefined => others.filter(has).sort((a, b) => Math.abs(a.time_s - entry.time_s) - Math.abs(b.time_s - entry.time_s))[0];
/** A mark whose pitch direction you set: one of its lines was laid through two dots. */
const turns = (o: Entry) => o.state.touched.some(l => (o.state.dots[l]?.length ?? 0) >= 2);

/** One line mark's pitch once the other line marks have had their say: a line this mark never placed
 * comes from the nearest mark in time that did (as the ground point it passes through); a line nobody
 * placed turns with the pitch. The pitch's direction is this mark's own when it set one, else the nearest mark's.
 *
 * A line this mark did place is never moved by another mark's dots for the same line. The camera's
 * solved position is not the same from moment to moment (on the Hudl reference run a painted line
 * carried 32 seconds on lands 40 to 90 pixels of 1920 off its paint), so fitting two moments' dots
 * together pulls both off the lines that were placed on them. Each moment keeps what was placed at it. */
function resolved(entry: Entry, others: Entry[]): EditState {
  const { rect, touched, dots } = entry.state, was = axes(rect.angle);
  const nearest = (has: (o: Entry) => boolean) => nearestTo(entry, others, has);
  const angle = turns(entry) ? rect.angle : nearest(turns)?.state.rect.angle ?? rect.angle, { e, n } = axes(angle);
  const centre = (points: Plan[]): Plan => [points.reduce((s, p) => s + p[0], 0) / points.length, points.reduce((s, p) => s + p[1], 0) / points.length];
  const own = (line: LineName) => touched.includes(line) && dots[line]?.length ? centre(dots[line]!) : null;
  const lent = (line: LineName) => { const o = nearest(x => x.state.touched.includes(line) && !!x.state.dots[line]?.length); return o ? centre(o.state.dots[line]!) : null; };
  const rank = (line: LineName) => own(line) ? 2 : lent(line) ? 1 : 0;
  const along = (p: Plan) => e[0] * p[0] + e[1] * p[1], across = (p: Plan) => n[0] * p[0] + n[1] * p[1];
  // A line nobody placed keeps its distance from the middle of what this mark did place (or of its pitch).
  const mine = touched.flatMap(l => dots[l] ?? []), hub = mine.length ? centre(mine) : centre(PITCH_CORNERS.map(p => planOf(rect, p)));
  const value = (line: LineName, old: number, d: number[], now: (p: Plan) => number) => { const p = own(line) ?? lent(line); return p ? now(p) : now(hub) + old - (d[0] * hub[0] + d[1] * hub[1]); };
  const m = midline({ left: value("left", rect.left, was.e, along), right: value("right", rect.right, was.e, along), halfway: value("halfway", (rect.left + rect.right) / 2, was.e, along) }, rank);
  const next: Rect = { angle, left: m.left, right: m.right, near: value("near", rect.near, was.n, across), far: value("far", rect.far, was.n, across) };
  if (!finite(next)) return entry.state;
  // Nothing borrowed: the mark stays exactly as it was saved.
  if ((["angle", "left", "right", "near", "far"] as const).every(k => Math.abs(next[k] - rect[k]) < 1e-9)) return entry.state;
  let out: EditState = { rect: next, touched, dots: Object.fromEntries(touched.flatMap(l => dots[l] ? [[l, dots[l]!.length === 2 ? dots[l]! : dots[l]!.map(p => onLine(next, l, p))]] : [])), ...(entry.state.box ? { box: entry.state.box } : {}) };
  // Beside a line laid through two dots, an unplaced line runs alongside it, not along the rectangle:
  // slide it until the line that was lent passes through the ground point it was lent.
  const aim = ([a, b]: [LineName, LineName], third?: LineName) => {
    const free = pinned(out, a) && !pinned(out, b) ? b : pinned(out, b) && !pinned(out, a) ? a : null;
    if (!free || free === "halfway" || touched.includes(free)) return;
    const target = [free, third].find((l): l is LineName => !!l && !own(l) && !!lent(l));
    if (target) out = aimed(out, free, target, lent(target)!);
  };
  aim(["near", "far"]);
  const pair = lengthPair(out);
  aim(pair, (["left", "right", "halfway"] as LineName[]).find(l => !pair.includes(l)));
  return planMap(out) ? out : entry.state;
}

/** A state with one unplaced line of its rectangle slid until the pitch's `line` passes through a
 * ground point; the state as it was when no such place makes a pitch. */
function aimed(s: EditState, slide: "left" | "right" | "near" | "far", line: LineName, at: Plan): EditState {
  const moved = (v: number): EditState => ({ ...s, rect: { ...s.rect, [slide]: v } });
  const miss = (v: number) => { const map = planMap(moved(v)); if (!map) return null; const l = mapLine(map, line); return (l[0] * at[0] + l[1] * at[1] + l[2]) / Math.hypot(l[0], l[1]); };
  let a = s.rect[slide], fa = miss(a), b = a + 0.01, fb = miss(b);
  for (let i = 0; i < 8 && fa !== null && fb !== null && Math.abs(fb) > 1e-12 && fb !== fa; i++) { const c = b - fb * (b - a) / (fb - fa); a = b; fa = fb; b = c; fb = miss(b); }
  return fb !== null && Math.abs(fb) < 1e-9 ? moved(b) : s;
}

/** The run's pitch marks after saving the lines at one moment: that mark, with every other line mark
 * brought up to date with what it placed (and it with them), and with the box size it was saved with.
 * Corner marks are left as they are. Null when the new mark cannot be saved at its moment. */
export function resolveLineMarks(g: Ground, marks: PitchKeyframe[], edited: Entry): PitchKeyframe[] | null {
  const rest = marks.filter(k => Math.abs(k.time_s - edited.time_s) >= 0.001), box = edited.state.box;
  const parsed = rest.flatMap(k => { const state = isLineMark(k) ? markState(g, k) : null; return state ? [{ mark: k, entry: { time_s: k.time_s, state } }] : []; });
  const entries = [...parsed.map(p => p.entry), edited];
  const saved = lineMark(g, edited.time_s, resolved(edited, entries.filter(o => o !== edited)));
  if (!saved) return null;
  const sameBox = (a: BoxShare | undefined | null) => !box || (!!a && Math.abs(a.depth - box.depth) < 1e-9 && Math.abs(a.width - box.width) < 1e-9);
  const updated = new Map(parsed.map(p => {
    const state = resolved(p.entry, entries.filter(o => o !== p.entry));
    if (state === p.entry.state && sameBox(markBox(p.mark))) return [p.mark, p.mark];
    return [p.mark, lineMark(g, p.entry.time_s, box ? { ...state, box } : state) ?? p.mark];
  }));
  return [...rest.map(k => updated.get(k) ?? k), saved].sort((a, b) => a.time_s - b.time_s);
}
