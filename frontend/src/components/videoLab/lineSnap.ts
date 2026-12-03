import type { Point } from "./landmarks";
import { snapLine, type Marking, type MarkingMap } from "./markingSnap";
import { dragLine, IN_PICTURE, linesInView, slideLine, toImage, toPlan, type EditState, type Ground, type LineName, type Plan } from "./pitchLines";

/* Spec 1040: the editor's side of "Snap lines to the markings". Each line in the picture is snapped
 * onto the marking nearest it (markingSnap.ts) and laid exactly through it, the way you would by hand:
 * the line slid onto the marking, then turned about that point onto the rest of it. Lines out of the
 * picture keep their place. */

/** One line snapped: onto what, how far it moved (analysis pixels), and the nearest marking of the
 * other kind beside it, with how far that lies from where the line now is. */
export type SnapReport = { line: LineName; kind: Marking; shift: number; other?: { kind: Marking; apart: number } };
/** The lines snapped, those with no marking beside them, and those kept where they were as asked. */
export type SnapResult = { state: EditState; snapped: SnapReport[]; missed: LineName[]; kept: LineName[] };
/** Lines to keep where they are, and lines to lay on one kind of marking rather than the nearest. */
export type SnapChoice = { skip?: LineName[]; prefer?: Partial<Record<LineName, Marking>> };

/** The order lines are laid in: the touchlines, then the halfway line before the goal lines, so that
 * with all three of those in the picture the goal lines (the longer base) are the two kept. */
const ORDER: LineName[] = ["far", "near", "halfway", "left", "right"];

/** The pitch with one line laid through two picture points; null when that cannot be done at this
 * moment (a point at or above the horizon, or a line that would fold the pitch). */
export function layLine(g: Ground, pose: number[], s: EditState, line: LineName, to: [Point, Point]): EditState | null {
  const view = linesInView(g, pose, s, IN_PICTURE), here = view.find(l => l.line === line), ends = to.map(p => toPlan(g, pose, p));
  if (!here?.dots.length || !ends[0] || !ends[1]) return null;
  const [a, b] = ends as [Plan, Plan], anchorsOf = (v: typeof view) => Object.fromEntries(v.map(l => [l.line, l.anchor])) as Record<LineName, Plan>;
  const dots = here.dots.map(d => d.plan);
  const slid = slideLine(s, line, dots, [a[0] - dots[0][0], a[1] - dots[0][1]], anchorsOf(view));
  if (slid === s && Math.hypot(a[0] - dots[0][0], a[1] - dots[0][1]) > 1e-12) return null;
  // The line's second point once slid: its other dot, or a point further along it for a line shown with one.
  const along = dots.length === 2 ? slid.dots[line]![1] : (() => { const p = here.path[here.path.length - 1], q = toPlan(g, pose, p); return q && [q[0] + a[0] - dots[0][0], q[1] + a[1] - dots[0][1]] as Plan; })();
  if (!along) return null;
  const laid = dragLine(slid, { line, index: 1, dots: [a, along], to: b }, anchorsOf(linesInView(g, pose, slid, IN_PICTURE)));
  const got = laid.dots[line];
  // Laid exactly through both points, or not at all.
  const near = (p: Plan, q: Plan) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-9 * (1 + Math.hypot(q[0], q[1]));
  return got?.length === 2 && near(got[0], a) && near(got[1], b) ? laid : null;
}

/** Every line in the picture snapped onto the marking nearest it, in one go (or as chosen). */
export function snapLines(g: Ground, pose: number[], s: EditState, map: MarkingMap, choice: SnapChoice = {}): SnapResult {
  let state = s;
  const snapped: SnapReport[] = [], missed: LineName[] = [], kept: LineName[] = [];
  for (const line of ORDER) {
    const here = linesInView(g, pose, state, IN_PICTURE).find(l => l.line === line);
    if (!here || here.path.length < 2 || !here.dots.length) continue;
    if (choice.skip?.includes(line)) { kept.push(line); continue; }
    const found = snapLine(map, [here.path[0], here.path[here.path.length - 1]], choice.prefer?.[line]);
    const next = found && layLine(g, pose, state, line, found.to);
    if (!found || !next) { missed.push(line); continue; }
    state = next;
    snapped.push({ line, kind: found.kind, shift: found.shift, ...(found.other ? { other: found.other } : {}) });
  }
  return { state, snapped, missed, kept };
}

/** Where a line of a state lies in the picture at a moment, as two picture points (for checks). */
export function lineInPicture(g: Ground, pose: number[], s: EditState, line: LineName): [Point, Point] | null {
  const dots = s.dots[line];
  if (dots?.length !== 2) return null;
  const a = toImage(g, pose, dots[0]), b = toImage(g, pose, dots[1]);
  return a && b ? [a, b] : null;
}
