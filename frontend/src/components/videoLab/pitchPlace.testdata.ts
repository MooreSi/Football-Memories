import { applyRay } from "./atlasGeometry";
import { inverse, type Point } from "./landmarks";
import type { Camera, PitchKeyframe } from "./pitch";
import { unitPitchAt } from "./pitchPlace";

/** Test helper: where a pitch point (shares of the pitch) is drawn in the picture at a moment. */
export function matrixAt(camera: Camera, marks: PitchKeyframe[], at: number): (p: Point) => Point {
  const back = inverse(unitPitchAt(camera, marks, at)!);
  return ([u, v]) => { const q = applyRay(back, [u, v, 1]); return [q[0] / q[2], q[1] / q[2]]; };
}
