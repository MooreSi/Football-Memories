import type { Panorama } from "./panorama";
import type { CameraMotion } from "./pitch";

/* Test data only: a synthetic camera rotating and zooming 10 m above level ground (y down), as in
 * pitchMarkers.test.ts. The pitch runs X -30..30 m along the near touchline and Z 20..60 m away:
 * u = (X+30)/60, v = (Z-20)/40. Each sample's registered pose maps the picture to a world ray. */
export const HASH = "a".repeat(64), ATLAS_ID = "b".repeat(64), TIMES = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const TILT = 0.3;
const yawAt = (t: number) => 0.05 * t, zoomAt = (t: number) => 1 + 0.1 * t;
const mul = (a: number[], b: number[]) => [0, 1, 2].flatMap(r => [0, 1, 2].map(c => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]));
function inv(m: number[]) {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
  return [A, -(b * i - c * h), b * f - c * e, B, a * i - c * g, -(a * f - c * d), C, -(a * h - b * g), a * e - b * d].map(v => v / det);
}
export function pose(t: number) {
  const yaw = yawAt(t), zoom = zoomAt(t);
  const k = [2 / zoom, 0, -1 / zoom, 0, 9 / 8 / zoom, -9 / 16 / zoom, 0, 0, 1];
  const rx = [1, 0, 0, 0, Math.cos(TILT), Math.sin(TILT), 0, -Math.sin(TILT), Math.cos(TILT)];
  const ry = [Math.cos(yaw), 0, Math.sin(yaw), 0, 1, 0, -Math.sin(yaw), 0, Math.cos(yaw)];
  return mul(ry, mul(rx, k));
}
/** Where pitch point (u, v) really is in the picture at time t (u, v may lie off the pitch). */
export function truth(t: number, [u, v]: [number, number]): [number, number] {
  const w = inv(pose(t)), p = [u * 60 - 30, 10, v * 40 + 20];
  const q = [0, 1, 2].map(r => w[r * 3] * p[0] + w[r * 3 + 1] * p[1] + w[r * 3 + 2] * p[2]);
  return [q[0] / q[2], q[1] / q[2]];
}
export function atlas(missing: number[] = []): Panorama {
  return {
    panorama_id: ATLAS_ID, source_sha256: HASH, image: "pitch_atlas.jpg", width: 2000, height: 800, times: TIMES, cuts: TIMES.slice(1).map(() => false),
    frame_to_panorama: TIMES.map(() => null), frame_to_world: TIMES.map(t => missing.includes(t) ? null : pose(t)),
    projection: { kind: "cylindrical", origin: [-1.6, -1], span: [3.2, 2] }, suggested_boundary: [], keyframe_times: [],
  };
}
/** The camera's real frame-to-frame motion on the same sample times: step i takes a picture point at
 * sample i to where the same ground is at sample i + 1. `cutAfter` starts a new shot after that sample. */
export function motion(cutAfter?: number): CameraMotion {
  const step = (i: number) => { const m = mul(inv(pose(TIMES[i + 1])), pose(TIMES[i])); return m.map(v => v / m[8]); };
  return { times: TIMES, steps: TIMES.slice(1).map((_, i) => step(i)), cuts: TIMES.slice(1).map((_, i) => i === cutAfter), source_sha256: HASH };
}
/** The same camera sampled at other times (it keeps turning and zooming: 1 radian and 3x in 20 s),
 * with its registered poses and real frame-to-frame motion. */
export function sampled(times: number[]): { data: Panorama; motion: CameraMotion } {
  const step = (i: number) => { const m = mul(inv(pose(times[i + 1])), pose(times[i])); return m.map(v => v / m[8]); };
  return { data: { ...atlas(), times, cuts: times.slice(1).map(() => false), frame_to_panorama: times.map(() => null), frame_to_world: times.map(pose) },
    motion: { times, steps: times.slice(1).map((_, i) => step(i)), cuts: times.slice(1).map(() => false), source_sha256: HASH } };
}
/** An atlas whose registered poses are right up to `until` and turned about the vertical after it, as
 * a registration that has slipped: the same ground is no longer the same ray. */
export function slippedAtlas(until: number, turn = 0.06, missing: number[] = []): Panorama {
  const ry = [Math.cos(turn), 0, Math.sin(turn), 0, 1, 0, -Math.sin(turn), 0, Math.cos(turn)], base = atlas(missing);
  return { ...base, frame_to_world: base.frame_to_world!.map((m, i) => (m && TIMES[i] > until ? mul(ry, m) : m)) };
}
/** An atlas whose registered poses rock from one sample to the next, as on some Hudl footage (261108
 * U11 v Stoke: a third of the steps 8 to 85 pixels of 1920 off the camera's measured motion): every odd
 * sample's pose is rolled about the line of sight, so its picture's x axis is no longer level. The even
 * samples are right (the middle one among them when the count is odd and its middle index even). */
export function rockingAtlas(roll = 0.08, base: Panorama = atlas()): Panorama {
  return { ...base, frame_to_world: base.frame_to_world!.map((m, i) => {
    if (!m || i % 2 === 0) return m;
    const a = i % 4 === 1 ? roll : -roll, c = Math.cos(a), s = Math.sin(a);
    // A turn about the direction the camera looks (its picture centre's ray).
    const k = [m[2] + m[0] * 0.5 + m[1] * 0.5, m[5] + m[3] * 0.5 + m[4] * 0.5, m[8] + m[6] * 0.5 + m[7] * 0.5], n = Math.hypot(...k), [x, y, z] = k.map(v => v / n);
    const turn = [c + x * x * (1 - c), x * y * (1 - c) - z * s, x * z * (1 - c) + y * s, y * x * (1 - c) + z * s, c + y * y * (1 - c), y * z * (1 - c) - x * s, z * x * (1 - c) - y * s, z * y * (1 - c) + x * s, c + z * z * (1 - c)];
    return mul(turn, m);
  }) };
}
/** The true world ray -> normalised pitch map: u Y = X/6 + Y/2, v Y = Z/4 - Y/2. */
export const M_TRUE = [1 / 6, 0.5, 0, 0, -0.5, 0.25, 0, 1, 0];
