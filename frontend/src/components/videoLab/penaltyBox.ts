import type { Point } from "./landmarks";
import type { PitchSize } from "./metres";
import type { PitchKeyframe } from "./pitch";
import { penaltyBoxes } from "./pitchMarkers";

/* Spec 1040: the penalty boxes as you set them in the pitch line editor. A box is its depth from the
 * goal line, as a share of the pitch's length, and its width, as a share of the pitch's width; both
 * boxes are the same size, centred on the goals. It is saved inside the pitch marks (the review has no
 * field for it): one named pitch point per box, its front corner, so the size reads back from where
 * that corner sits on the pitch. */
export type BoxShare = { depth: number; width: number };

/** The FA box for the pitch's format (pitchMarkers.ts), as shares of the pitch. */
export function formatBox(size: PitchSize): BoxShare {
  const [, near, far] = penaltyBoxes(size)[0].points.map(p => p.pitch);
  return { depth: near[0], width: far[1] - near[1] };
}

const DEPTH_MAX = 0.45, WIDTH_MIN = 0.05;
const valid = (b: BoxShare) => b.depth > 0.005 && b.depth <= DEPTH_MAX && b.width >= WIDTH_MIN && b.width <= 1 && [b.depth, b.width].every(Number.isFinite);

/** The box size from where its front corner (either one) is dragged on the pitch; null when that is
 * no box (past the middle of the pitch, behind the goal line, wider than the pitch). */
export function boxFromCorner(side: "Left" | "Right", [u, v]: Point): BoxShare | null {
  const box = { depth: side === "Left" ? u : 1 - u, width: Math.abs(1 - 2 * v) };
  return valid(box) && v >= 0 && v <= 1 ? box : null;
}

/** The names a box is saved under, and the pitch points they stand for. */
export const BOX_NEAR = (side: "Left" | "Right") => `${side} box, near front corner`;
export const BOX_FAR = (side: "Left" | "Right") => `${side} box, far front corner`;
export function boxCorner(side: "Left" | "Right", box: BoxShare, end: "near" | "far"): Point {
  const u = side === "Left" ? box.depth : 1 - box.depth, v = end === "near" ? (1 - box.width) / 2 : (1 + box.width) / 2;
  return [u, v];
}

/** The box saved in one mark, if it has one. */
export function markBox(k: PitchKeyframe): BoxShare | null {
  for (const l of k.landmarks ?? []) {
    const m = /^(Left|Right) box, (near|far) front corner$/.exec(l.name ?? "");
    if (!m) continue;
    const side = m[1] as "Left" | "Right", [u, v] = l.pitch;
    const box = { depth: side === "Left" ? u : 1 - u, width: m[2] === "near" ? 1 - 2 * v : 2 * v - 1 };
    if (valid(box)) return box;
  }
  return null;
}

/** A mark the pitch line editor saved (pitchLines.isLineMark, repeated here so the two modules do not
 * import each other). Corner marks name box corners too, at the FA size, so they never set the size. */
const lineSaved = (k: PitchKeyframe) => k.fit_corner_indices?.length === 0 && !!k.landmarks?.some(l => /^Pitch fit \d+$/.test(l.name ?? ""));

/** The run's box: the one in its latest line mark that has one (saving one mark writes it into every
 * line mark that sees a box); null when you have never set one. */
export function marksBox(marks: PitchKeyframe[]): BoxShare | null {
  for (const k of [...marks].filter(lineSaved).sort((a, b) => b.time_s - a.time_s)) { const box = markBox(k); if (box) return box; }
  return null;
}
