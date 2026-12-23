import { applyRay, aspectBounds, groundCalibration, multiply, rayPanorama, type GroundCalibration } from "./atlasGeometry";
import { SIDES, type Quads } from "./boxShapes";
import type { Review } from "./labTypes";
import { inverse } from "./landmarks";
import type { PitchPoint } from "./livePitch";
import type { PitchSize } from "./metres";
import { bindPanorama, type CylinderProjection, type Panorama } from "./panorama";
import type { Camera } from "./pitch";
import { lineMarkers } from "./lineMarkModel";
import { buildMarkers, markerMatrixAt } from "./pitchMarkers";
import { pitchPaths, type PitchPerson, type VeoGeometry } from "./veoPitch";

/* App spec 910: a whole-pitch Veo run keeps every pitch calibration tool. Veo's whole-pitch view
 * (panorama_view.mp4: equal steps of direction round Veo's fixed camera and of angle below level)
 * is the run's atlas, so nothing is stitched from the panning follow-cam: the bird's-eye view, the
 * boundary, goal contacts, corners and halfway line are all drawn on one picture of the whole pitch.
 * Veo's camera path gives each follow-cam frame its exact ray pose, so your marks follow every pan.
 * Veo's own calibration is the starting proposal; your confirmed corners or pitch marks replace it. */

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Pitch metres (x from the left goal line, y from the near touchline) and the direction from Veo's
 * camera (world: x along the pitch, y down, z away, origin at the pitch centre). A ray's third pitch
 * coordinate is its downward part, so a ray at or above the horizon has no ground position. */
export function veoWorld(g: VeoGeometry): { toPitch: number[]; fromPitch: number[] } | null {
  const c = g.view.camera_m, L = g.pitch.length_m, W = g.pitch.width_m;
  if (!Array.isArray(c) || c.length !== 3 || !c.every(num) || !(c[1] < 0)) return null;
  // Direction to the pitch point (x, y): (x - L/2 - cx, -cy, y - W/2 - cz).
  const fromPitch = [1, 0, -L / 2 - c[0], 0, 0, -c[1], 0, 1, -W / 2 - c[2]];
  const toPitch = inverse(fromPitch);
  return toPitch.every(Number.isFinite) ? { toPitch, fromPitch } : null;
}

const STEPS = 400;
/** The halfway line's two ends inside the view: the far end, and the near end pulled in along the
 * line where the view stops (the near touchline in front of the camera is below the view). */
function halfwayInView(inView: (x: number, y: number) => [number, number], L: number, W: number): [number, number][] | null {
  const seen = ([u, v]: [number, number]) => u >= 0.001 && u <= 0.999 && v >= 0.001 && v <= 0.999;
  const ends: [number, number][] = [];
  for (const from of [W, 0]) {
    for (let k = 0; k <= STEPS / 2; k++) {
      const p = inView(L / 2, from === W ? W - (W * k) / STEPS : (W * k) / STEPS);
      if (seen(p)) { ends.push(p); break; }
    }
  }
  return ends.length === 2 ? ends : null;
}

/** Where the goal contacts editor starts on a Veo run: each goal line's middle, 5 m apart (a 9v9 goal is
 * 4.9 m), in the order the editor asks for: left near and far post, right far and near post. A start for
 * your adjustment only, never shown or saved as found posts. */
export function veoGoalStart(g: VeoGeometry, atlas: Panorama): [number, number][] | null {
  const world = veoWorld(g);
  if (!world) return null;
  const L = g.pitch.length_m, W = g.pitch.width_m;
  const out = ([[0, W / 2 - 2.5], [0, W / 2 + 2.5], [L, W / 2 + 2.5], [L, W / 2 - 2.5]] as const).map(([x, y]) => rayPanorama(atlas, applyRay(world.fromPitch, [x, y, 1])));
  return out.every(p => p.every(n => Number.isFinite(n) && n >= 0 && n <= 1)) ? out : null;
}

/** Veo's whole-pitch view as the run's atlas, posed by Veo's camera path; null without the view. */
export function veoAtlas(g: VeoGeometry, sourceSha: string, panoramaId: string): Panorama | null {
  const v = g.view, world = veoWorld(g);
  if (v.projection !== "equirectangular" || !world || !num(v.theta0) || !num(v.phi0) || !num(v.focal) || !(v.focal > 0) || !(v.width > 0) || !(v.height > 0)) return null;
  if (!/^[a-f0-9]{64}$/.test(panoramaId) || !/^[a-f0-9]{64}$/.test(sourceSha)) return null;
  const projection: CylinderProjection = { kind: "equirectangular", origin: [v.theta0, v.phi0], span: [v.width / v.focal, v.height / v.focal] };
  const shell = { projection } as Panorama;
  const inView = (x: number, y: number) => rayPanorama(shell, applyRay(world.fromPitch, [x, y, 1]));
  const L = g.pitch.length_m, W = g.pitch.width_m;
  // Pitch metres -> frame fraction for each frame (veo_geometry.json); its inverse then to Veo's ray.
  const poses = g.follow.ground.map(h => { const m = multiply(world.fromPitch, inverse(h)); return m.every(Number.isFinite) ? m : null; });
  const times = poses.map((_, i) => i / g.fps);
  const clamp = ([x, y]: [number, number]): [number, number] => [Math.min(0.999, Math.max(0.001, x)), Math.min(0.999, Math.max(0.001, y))];
  return {
    panorama_id: panoramaId, source_sha256: sourceSha, image: "panorama_view.mp4", width: v.width, height: v.height, projection,
    times, cuts: times.slice(1).map(() => false), frame_to_world: poses, frame_to_panorama: poses, keyframe_times: [],
    // Near-left, near-right, far-right, far-left: Veo's own pitch corners.
    suggested_boundary: ([[0, 0], [L, 0], [L, W], [0, W]] as const).map(([x, y]) => clamp(inView(x, y))),
    pitch_outline: { method: "veo", halfway: halfwayInView(inView, L, W) },
  };
}

/** The follow-cam's camera from Veo's path: frame-to-frame moves from each frame's own homography,
 * Veo's pitch as the proposal, your accepted calibration and your marks on top. */
export function veoCamera(g: VeoGeometry, atlas: Panorama, review: Review | null | undefined, sourceSha: string): Camera {
  const ground = g.follow.ground, start = inverse(ground[0]), world = veoWorld(g)!;
  const total = ground.map(h => multiply(h, start));
  // Lines you set on the follow-cam video (the pitch line editor) place each line where you saw it, as
  // on every other run (decisions.labCamera); corner marks keep the registered fit.
  const marks = review?.pitch_keyframes ?? [], markers = lineMarkers(atlas, marks) ?? buildMarkers(atlas, marks);
  return {
    times: atlas.times, segment: atlas.times.map(() => 0), total, inverse: total.map(inverse), atlas: true,
    plan: multiply([1 / g.pitch.length_m, 0, 0, 0, 1 / g.pitch.width_m, 0, 0, 0, 1], world.toPitch),
    panorama: bindPanorama(atlas, review?.pitch_panorama, sourceSha),
    proposal: { data: atlas, review: { panorama_id: atlas.panorama_id, points: atlas.suggested_boundary, halfway: atlas.pitch_outline?.halfway ?? null, accepted: true } },
    ...(markers ? { markers } : {}),
  };
}

/** World ray -> your pitch metres at a moment, when your pitch marks or confirmed corners place the
 * pitch (the same order the lab uses everywhere); null while Veo's calibration does. */
export function markedPitch(camera: Camera, size: PitchSize, at: number): number[] | null {
  const scale = [size.length_m, 0, 0, 0, size.width_m, 0, 0, 0, 1];
  if (camera.markers) return multiply(scale, markerMatrixAt(camera.markers, at));
  const bound = camera.panorama;
  if (!bound?.review.corners) return null;
  const fit = groundCalibration(bound.data, bound.review.corners, null);
  return fit ? multiply(scale, fit.matrix) : null;
}

/** Everyone on the whole-pitch camera in your metres once you have corrected the pitch, else Veo's. */
export function placePeople(people: PitchPerson[], g: VeoGeometry, camera: Camera | undefined, size: PitchSize): Map<number, PitchPoint[]> {
  const world = veoWorld(g);
  if (!camera || !world || !markedPitch(camera, size, 0)) return pitchPaths(people);
  const cache = new Map<number, number[] | null>();
  const at = (t: number) => {
    if (!cache.has(t)) { const m = markedPitch(camera, size, t); cache.set(t, m && multiply(m, world.fromPitch)); }
    return cache.get(t) ?? null;
  };
  return new Map(people.map(p => [p.id, p.samples.flatMap(s => {
    const m = at(s.t);
    if (!m) return [];
    const q = applyRay(m, [s.x, s.y, 1]), x = q[0] / q[2], y = q[1] / q[2];
    return Number.isFinite(x) && Number.isFinite(y) ? [{ time_s: s.t, x, y }] : [];
  })]));
}

/** The bird's-eye calibration: Veo's ground in metres, far touchline at the top, left goal on the left. */
export function veoBird(g: VeoGeometry): GroundCalibration | null {
  const world = veoWorld(g);
  if (!world) return null;
  const L = g.pitch.length_m, W = g.pitch.width_m;
  const matrix = multiply([1, 0, 0, 0, -1, W, 0, 0, 1], world.toPitch), back = inverse(matrix);
  if (!matrix.every(Number.isFinite) || !back.every(Number.isFinite)) return null;
  return { matrix, inverse: back, normal: [0, 1, 0], bounds: aspectBounds([0, 0, L, W]), kind: "camera", veo: { length_m: L, width_m: W } };
}

/** The touchlines, goal lines and halfway line of a pitch (as Veo draws them) in view pixels, through
 * a world ray -> pitch metres matrix; points above the horizon are left out. */
export function pitchLinesInView(data: Panorama, toPitch: number[], size: PitchSize): number[][][] {
  const L = size.length_m, W = size.width_m;
  return groundInView(data, toPitch, [[[0, 0], [L, 0]], [[L, 0], [L, W]], [[L, W], [0, W]], [[0, W], [0, 0]], [[L / 2, 0], [L / 2, W]]], 0.5);
}

/** Spec 1480: both penalty boxes' marked sides on the whole-pitch view, from the same placement as its other
 * lines: your marks or confirmed corners, else Veo's calibration. */
export function boxesInView(camera: Camera, quads: Quads, at: number): number[][][] {
  const data = (camera.panorama ?? camera.proposal)?.data, toPitch = markedPitch(camera, { length_m: 1, width_m: 1 }, at) ?? camera.plan;
  return data && toPitch ? groundInView(data, toPitch, SIDES.flatMap(side => [0, 1, 2].map(k => [quads[side][k], quads[side][k + 1]])), 0.01) : [];
}

/** Straight ground lines on the whole-pitch view, which bends them: sampled every `step` of the pitch's units. */
function groundInView(data: Panorama, toPitch: number[], lines: [number, number][][], step: number): number[][][] {
  const back = inverse(toPitch);
  return lines.map(([a, b]) => {
    const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step) + 1);
    return Array.from({ length: n }, (_, k) => {
      const f = k / (n - 1);
      let ray = applyRay(back, [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, 1]);
      if (ray[1] < 0) ray = ray.map(c => -c);
      if (!(ray[1] > 1e-9)) return null;
      const [u, v] = rayPanorama(data, ray);
      return Number.isFinite(u) && Number.isFinite(v) ? [u * data.width, v * data.height] : null;
    }).filter((p): p is number[] => !!p);
  }).filter(line => line.length >= 2);
}
