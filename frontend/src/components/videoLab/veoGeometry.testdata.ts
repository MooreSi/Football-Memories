import { veoAtlas } from "./veoAtlas";
import type { VeoGeometry } from "./veoPitch";

/* A whole-pitch Veo run for component tests: RCW vs Leamington's real whole-pitch view numbers
 * (veo_geometry.json) and synthetic follow-cam frames turning round Veo's camera (as veoAtlas.test.ts). */
export const L = 68, W = 46.741180419921875, SHA = "a".repeat(64), PANORAMA = "b".repeat(64);
const CAMERA = [1.5283, -4.8765, -26.6478];
const view = { width: 4096, height: 1128, projection: "equirectangular", camera_m: CAMERA, theta0: -1.56360147, phi0: 0.03624457, focal: 1310.056381, pitch_lines: [] as number[][][] };
type V = number[];
const mul = (a: V, b: V) => [0, 1, 2].flatMap(r => [0, 1, 2].map(c => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]));
const unit = (v: V) => { const n = Math.hypot(...v); return v.map(x => x / n); };
const cross = (a: V, b: V) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function ground(yaw: number, tilt: number, focal = 1500): V {
  const f = [Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt)];
  const right = unit(cross(f, [0, -1, 0])), down = cross(f, right);
  const toCamera = [1, 0, -L / 2 - CAMERA[0], 0, 0, -CAMERA[1], 0, 1, -W / 2 - CAMERA[2]];
  return mul(mul([1 / 1920, 0, 0, 0, 1 / 1080, 0, 0, 0, 1], mul([focal, 0, 960, 0, focal, 540, 0, 0, 1], [...right, ...down, ...f])), toCamera);
}
const yaws = Array.from({ length: 31 }, (_, i) => -0.5 + i / 30);
export const geometry: VeoGeometry = { version: 1, pitch: { length_m: L, width_m: W }, first_frame: 0, frames: yaws.length, fps: 10, follow: { width: 1920, height: 1080, ground: yaws.map(y => ground(y, 0.25)) }, view };
export const atlas = veoAtlas(geometry, SHA, PANORAMA)!;
