import { applyRay, multiply } from "./atlasGeometry";
import { levelPitch } from "./livePitch";
import { imageToPitch } from "./metres";
import { panoramaMatrixAt, type BoundPanorama } from "./panorama";
import type { Camera, PitchKeyframe } from "./pitch";
import { markerImageToPitch } from "./pitchMarkers";

const UNIT = { length_m: 1, width_m: 1 };
/** Ground in every view of a match: low in the middle of the picture. */
const GROUND = [0.5, 0.75, 1];
const levels = new WeakMap<BoundPanorama, number[] | null>();
/** The outline's level ground is the same all through a run, and is asked for on every painted frame. */
function levelOf(bound: BoundPanorama) {
  if (!levels.has(bound)) levels.set(bound, levelPitch(bound));
  return levels.get(bound)!;
}

/**
 * The picture at a moment -> shares of the pitch (near-left 0,0; far-right 1,1), from whatever places the
 * pitch, in the order the live 2D pitch uses (livePitch.pitchSource): your marks or the marks fitted to the
 * paint, the corners you confirmed, Veo's own calibration, then the outline on level ground. The weight is
 * positive for ground in front of the camera. Null where nothing places the pitch, or the camera has no pose.
 */
export function unitPitchAt(camera: Camera, marks: PitchKeyframe[], at: number): number[] | null {
  if (camera.markers) return markerImageToPitch(camera.markers, at);
  if (marks.length || camera.panorama?.review.corners) {
    const h = imageToPitch(camera, marks, UNIT, at);
    if (!h?.every(Number.isFinite)) return null;
    return applyRay(h, GROUND)[2] < 0 ? h.map(v => -v) : h;
  }
  const bound = camera.panorama ?? camera.proposal, plan = bound && (camera.plan ?? levelOf(bound)), pose = plan && panoramaMatrixAt(bound.data, at);
  if (!plan || !pose) return null;
  const h = multiply(plan, pose);
  return h.every(Number.isFinite) ? h : null;
}

/** Does anything place the pitch on this run (at whichever moments the camera's position is known)? */
export function pitchPlaced(camera: Camera | undefined, marks: PitchKeyframe[]): boolean {
  if (!camera) return false;
  if (camera.markers || marks.length || camera.panorama?.review.corners) return true;
  const bound = camera.panorama ?? camera.proposal;
  return !!bound && !!(camera.plan ?? levelOf(bound));
}
