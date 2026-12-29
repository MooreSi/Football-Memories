import { invert } from "./ballWhole";
import { carryPoints, type Camera } from "./pitch";
import type { VeoGeometry } from "./veoPitch";

/** Where a point on the ground, seen in the picture at one moment, is in the picture at another. */
export type Carry = (from: number, to: number) => (p: [number, number]) => [number, number] | null;

/** Further than this across the picture between two looks is a bad camera reading, not a swing. */
const TOO_FAR = 0.5;

/** How the camera moved, so a ring can move with it between looks. A whole-pitch Veo run says where every frame of the
 *  picture lies on the pitch; any other run has its measured camera motion. */
export function ringCarry(geometry?: VeoGeometry, camera?: Camera): Carry | undefined {
  const near = (p: [number, number], q: [number, number] | null | undefined): [number, number] | null =>
    q && Number.isFinite(q[0]) && Number.isFinite(q[1]) && Math.hypot(q[0] - p[0], q[1] - p[1]) <= TOO_FAR ? q : null;
  const ground = geometry?.follow.ground;
  if (geometry && ground?.length) {
    const frame = (t: number) => Math.min(ground.length - 1, Math.max(0, Math.round(t * geometry.fps)));
    const inverses = new Map<number, number[] | null>();
    return (from, to) => {
      const a = frame(from), h = ground[frame(to)];
      if (!inverses.has(a)) inverses.set(a, invert(ground[a]));
      const m = inverses.get(a);
      return p => {
        if (!m) return null;
        const [x, y, w] = [0, 3, 6].map(r => m[r] * p[0] + m[r + 1] * p[1] + m[r + 2]);
        const [u, v, d] = [0, 3, 6].map(r => h[r] * x + h[r + 1] * y + h[r + 2] * w);
        return near(p, [u / d, v / d]);
      };
    };
  }
  if (!camera?.times.length) return undefined;
  return (from, to) => p => near(p, carryPoints(camera, [p], from, to)?.[0]);
}
