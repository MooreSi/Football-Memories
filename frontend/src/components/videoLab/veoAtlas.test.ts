import { describe, expect, it } from "vitest";
import { applyRay, panoramaRay, rayPanorama, toBird } from "./atlasGeometry";
import { pitchSource } from "./livePitch";
import { panoramaMatrixAt } from "./panorama";
import { lineGround, lineMark, posesOf, rectOfMatrix, toPlan, type EditState, type LineName } from "./pitchLines";
import { carryPoints } from "./pitch";
import { markedPitch, placePeople, veoAtlas, veoBird, veoCamera, veoWorld } from "./veoAtlas";
import { veoSource, type PitchPerson, type VeoGeometry } from "./veoPitch";
import type { Review } from "./labTypes";

/* App spec 910: Veo's whole-pitch view as the lab's pitch atlas. The view numbers are RCW vs
 * Leamington's real calibration (veo_geometry.json, worker veo_view.py); the follow-cam frames are
 * synthetic rotations of a camera at Veo's camera position, so every expectation is computed here
 * from first principles, not by the code under test. */
const L = 68, W = 46.741180419921875, SHA = "a".repeat(64), PANORAMA = "b".repeat(64);
const CAMERA = [1.5283, -4.8765, -26.6478];
const view = { width: 4096, height: 1128, projection: "equirectangular", camera_m: CAMERA, theta0: -1.56360147, phi0: 0.03624457, focal: 1310.056381, pitch_lines: [] as number[][][] };

type V = number[];
const mul = (a: V, b: V) => [0, 1, 2].flatMap(r => [0, 1, 2].map(c => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]));
const unit = (v: V) => { const n = Math.hypot(...v); return v.map(x => x / n); };
const cross = (a: V, b: V) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Direction from Veo's camera to a pitch point (world: x along, y down, z away, origin at the centre). */
const toward = ([x, y]: V) => [x - L / 2 - CAMERA[0], -CAMERA[1], y - W / 2 - CAMERA[2]];
/** The worker's view pixel of a direction (veo_view.py world_to_view). */
const viewPixel = (d: V) => [(Math.atan2(d[0], d[2]) - view.theta0) * view.focal, (Math.atan2(d[1], Math.hypot(d[0], d[2])) - view.phi0) * view.focal];
/** A follow-cam frame: yaw round the camera and tilt below level, 1920 x 1080, as frame fractions. */
function followFrame(yaw: number, tilt: number, focal = 1500): { project: (d: V) => V; ground: V } {
  const f = [Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt)];
  const right = unit(cross(f, [0, -1, 0])), down = cross(f, right);
  const project = (d: V) => { const c = [right, down, f].map(r => r[0] * d[0] + r[1] * d[1] + r[2] * d[2]); return [(focal * c[0] / c[2] + 960) / 1920, (focal * c[1] / c[2] + 540) / 1080]; };
  // Pitch metres -> frame fraction: D K R (P - camera), with P - camera linear in (x, y, 1).
  const toCamera = [1, 0, -L / 2 - CAMERA[0], 0, 0, -CAMERA[1], 0, 1, -W / 2 - CAMERA[2]];
  const ground = mul(mul([1 / 1920, 0, 0, 0, 1 / 1080, 0, 0, 0, 1], mul([focal, 0, 960, 0, focal, 540, 0, 0, 1], [...right, ...down, ...f])), toCamera);
  return { project, ground };
}
const yaws = Array.from({ length: 31 }, (_, i) => -0.5 + i / 30);
const frames = yaws.map(y => followFrame(y, 0.25));
const geometry: VeoGeometry = { version: 1, pitch: { length_m: L, width_m: W }, first_frame: 0, frames: frames.length, fps: 10, follow: { width: 1920, height: 1080, ground: frames.map(f => f.ground) }, view };
const atlas = veoAtlas(geometry, SHA, PANORAMA)!;
const groundOf = (p: V) => { const g = veoWorld(geometry)!, q = applyRay(g.toPitch, p); return [q[0] / q[2], q[1] / q[2]]; };

describe("the whole-pitch view as an atlas", () => {
  it("puts Veo's pitch corners where the worker draws them on the real view (0.1 px)", () => {
    // veo_geometry.json pitch_lines: near-left, near-right, far-right, far-left (rounded to 0.1 px).
    const drawn = [[111.1, 130.5], [3974.5, 146.8], [2802.7, 59.4], [1239.3, 56.4]];
    atlas.suggested_boundary.forEach(([u, v], i) => {
      expect(Math.abs(u * 4096 - drawn[i][0])).toBeLessThan(0.1);
      expect(Math.abs(v * 1128 - drawn[i][1])).toBeLessThan(0.1);
    });
    expect(atlas.panorama_id).toBe(PANORAMA);
    expect(atlas.source_sha256).toBe(SHA);
  });

  it("maps view points to rays and back, along equal steps of angle", () => {
    for (const p of [[0.1, 0.2], [0.5, 0.5], [0.93, 0.08]] as [number, number][]) {
      const back = rayPanorama(atlas, panoramaRay(atlas, p));
      expect(back[0]).toBeCloseTo(p[0], 9); expect(back[1]).toBeCloseTo(p[1], 9);
    }
    // The ray of a view pixel is the worker's direction for it.
    const d = toward([20, 30]), [u, v] = viewPixel(d), ray = unit(panoramaRay(atlas, [u / 4096, v / 1128]));
    unit(d).forEach((c, i) => expect(ray[i]).toBeCloseTo(c, 9));
  });

  it("offers a halfway line that lies on the pitch's halfway line, inside the view", () => {
    const ends = atlas.pitch_outline!.halfway!;
    expect(ends).toHaveLength(2);
    for (const p of ends) {
      expect(p.every(n => n >= 0 && n <= 1)).toBe(true);
      expect(groundOf(panoramaRay(atlas, p))[0]).toBeCloseTo(L / 2, 6);
    }
    // The near end leaves the view in front of the camera, so it is pulled in, never far.
    const across = ends.map(p => groundOf(panoramaRay(atlas, p))[1]).sort((a, b) => a - b);
    expect(across[0]).toBeGreaterThan(0); expect(across[0]).toBeLessThan(2);
    expect(across[1]).toBeCloseTo(W, 6);
  });

  it("gives each follow-cam frame its ray pose: a pitch point in the frame lands on its view position", () => {
    for (const k of [0, 9, 30]) {
      const P = [40, 12], [u, v] = frames[k].project(toward(P));
      const back = rayPanorama(atlas, applyRay(panoramaMatrixAt(atlas, k / 10)!, [u, v, 1]));
      const [x, y] = viewPixel(toward(P));
      expect(back[0] * 4096).toBeCloseTo(x, 6); expect(back[1] * 1128).toBeCloseTo(y, 6);
    }
  });
});

describe("the follow-cam camera from Veo's path", () => {
  const camera = veoCamera(geometry, atlas, null, SHA);

  it("carries a picture point from one frame to another with the camera", () => {
    const P = toward([30, 25]), start = frames[3].project(P), end = frames[20].project(P);
    const carried = carryPoints(camera, [start as [number, number]], 0.3, 2.0)!;
    expect(carried[0][0]).toBeCloseTo(end[0], 9); expect(carried[0][1]).toBeCloseTo(end[1], 9);
  });

  it("places follow-cam points in Veo's metres until you correct the pitch", () => {
    const source = pitchSource(camera, [], { length_m: L, width_m: W })!;
    const veo = veoSource(geometry), point = frames[12].project(toward([22, 31])) as [number, number];
    expect(source.exact).toBe(true);
    const a = source.project(1.2, point)!, b = veo.project(1.2, point)!;
    expect(a[0]).toBeCloseTo(22, 6); expect(a[1]).toBeCloseTo(31, 6);
    expect(a[0]).toBeCloseTo(b[0], 6); expect(a[1]).toBeCloseTo(b[1], 6);
    expect(camera.proposal?.review.points).toEqual(atlas.suggested_boundary);
  });
});

describe("your corrected pitch", () => {
  // The real pitch is 2 m in from each of Veo's goal lines: you confirm its corners on the view.
  const corner = (p: V) => { const [x, y] = viewPixel(toward(p)); return [x / 4096, y / 1128] as [number, number]; };
  const corners = [[2, 0], [L - 2, 0], [L - 2, W], [2, W]].map(corner);
  const review = { revision: 1, source_sha256: SHA, pitch_panorama: { panorama_id: PANORAMA, points: atlas.suggested_boundary, corners, accepted: true } } as unknown as Review;
  const size = { length_m: L - 4, width_m: W };
  const camera = veoCamera(geometry, atlas, review, SHA);

  it("moves follow-cam positions onto your corners", () => {
    const at = pitchSource(camera, [], size)!.project(2.0, frames[20].project(toward([2 + 10, 7])) as [number, number])!;
    expect(at[0]).toBeCloseTo(10, 6); expect(at[1]).toBeCloseTo(7, 6);
  });

  it("moves everyone on the whole-pitch camera the same way", () => {
    const people: PitchPerson[] = [{ id: 1, samples: [{ t: 0, x: 2, y: 0, vx: 0, vy: 0, follow: null, lab: null }, { t: 1, x: L / 2, y: W / 2, vx: 0, vy: 0, follow: null, lab: null }] }];
    const placed = placePeople(people, geometry, camera, size).get(1)!;
    expect(placed[0].x).toBeCloseTo(0, 6); expect(placed[0].y).toBeCloseTo(0, 6);
    expect(placed[1].x).toBeCloseTo((L - 4) / 2, 6); expect(placed[1].y).toBeCloseTo(W / 2, 6);
    expect(markedPitch(camera, size, 0)).not.toBeNull();
  });

  it("leaves Veo's metres alone when nothing of yours places the pitch", () => {
    const plain = veoCamera(geometry, atlas, null, SHA);
    const people: PitchPerson[] = [{ id: 1, samples: [{ t: 0, x: 2, y: 3, vx: 0, vy: 0, follow: null, lab: null }] }];
    expect(markedPitch(plain, size, 0)).toBeNull();
    expect(placePeople(people, geometry, plain, size).get(1)![0]).toEqual({ time_s: 0, x: 2, y: 3 });
  });
});

/* Owner, 7 December 2026: on a whole-pitch Veo run the pitch could no longer be set on the live video
 * (its halfway line and outline), because the line editor was kept off Veo runs. Its marks now place
 * the pitch there the way they do on every other run: each line where you saw it. */
describe("the pitch set on the follow-cam video of a Veo run", () => {
  // The real pitch is 2 m in from each of Veo's goal lines; you drag the lines onto it at three moments.
  const plain = veoCamera(geometry, atlas, null, SHA), data = posesOf(plain)!, G = lineGround(data)!;
  const world = veoWorld(geometry)!, size = { length_m: L - 4, width_m: W };
  const toUnit = [1 / (L - 4), 0, -2 / (L - 4), 0, 1 / W, 0, 0, 0, 1];
  const rect = rectOfMatrix(G, [0, 1, 2].flatMap(r => [0, 1, 2].map(c => toUnit[r * 3] * world.toPitch[c] + toUnit[r * 3 + 1] * world.toPitch[3 + c] + toUnit[r * 3 + 2] * world.toPitch[6 + c]))!)!;
  const frameAt = (t: number) => frames[Math.round(t * geometry.fps)];
  const plan = (t: number, metres: V) => toPlan(G, panoramaMatrixAt(data, t)!, frameAt(t).project(toward(metres)) as [number, number])!;
  const ends: Record<LineName, [V, V]> = { near: [[2, 0], [L - 2, 0]], far: [[2, W], [L - 2, W]], left: [[2, 0], [2, W]], right: [[L - 2, 0], [L - 2, W]], halfway: [[L / 2, 0], [L / 2, W]] };
  const along = (line: LineName, f: number): V => { const [a, b] = ends[line]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };
  const inPicture = (t: number, metres: V) => frameAt(t).project(toward(metres)).every(v => v > 0.02 && v < 0.98);
  // At each moment you drag every line with a stretch in the picture: its two dots at that stretch's ends.
  const mark = (t: number) => {
    const seen = (line: LineName) => Array.from({ length: 41 }, (_, i) => i / 40).filter(f => inPicture(t, along(line, f)));
    const touched = (Object.keys(ends) as LineName[]).filter(line => { const f = seen(line); return f.length >= 2 && f[f.length - 1] - f[0] >= 0.1; });
    const state: EditState = { rect, touched, dots: Object.fromEntries(touched.map(line => { const f = seen(line); return [line, [plan(t, along(line, f[0])), plan(t, along(line, f[f.length - 1]))]]; })) };
    return { touched, keyframe: lineMark(G, t, state)! };
  };
  const made = [0.2, 0.8, 1.5, 2.2, 2.8].map(mark), marks = made.map(m => m.keyframe);
  const review = { revision: 1, source_sha256: SHA, pitch_keyframes: marks } as unknown as Review;
  const camera = veoCamera(geometry, atlas, review, SHA);

  it("offers the line editor: Veo's path gives it level ground to draw the lines on", () => {
    expect(G).not.toBeNull();
    expect(new Set(made.flatMap(m => m.touched)).size).toBeGreaterThanOrEqual(4);
    expect(marks.every(Boolean)).toBe(true);
  });

  it("places the pitch from the lines you set, each where you saw it", () => {
    expect(camera.markers?.fromLines).toBe(true);
    const source = pitchSource(camera, marks, size)!;
    for (const [t, metres] of [[0.2, [12, 7]], [1.5, [L / 2, 30]], [2.8, [55, 20]]] as [number, V][]) {
      const at = source.project(t, frameAt(t).project(toward(metres)) as [number, number])!;
      expect(at[0]).toBeCloseTo(metres[0] - 2, 1); expect(at[1]).toBeCloseTo(metres[1], 1);
    }
  });
});

describe("the bird's-eye view from Veo's calibration", () => {
  it("is in metres, far touchline at the top, left goal on the left", () => {
    const bird = veoBird(geometry)!;
    const [nl, nr, fr, fl] = toBird(atlas, bird, atlas.suggested_boundary);
    expect(nl[0]).toBeLessThan(nr[0]); expect(fl[1]).toBeLessThan(nl[1]);
    // On the 8:5 canvas a metre is as long across as it is down.
    expect(((fr[0] - fl[0]) * 8) / ((nl[1] - fl[1]) * 5)).toBeCloseTo(L / W, 6);
    expect(nl[0]).toBeCloseTo(fl[0], 9); expect(nl[1]).toBeCloseTo(nr[1], 9);
  });
});
