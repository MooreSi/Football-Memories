import { useRef } from "react";
import type { Point } from "./landmarks";
import type { BoxShare } from "./penaltyBox";
import { boxesInView, dragBox, dragLine, IN_PICTURE, LINE_LABEL, linesInView, slideLine, toPlan, type EditState, type Ground, type LineName, type Plan } from "./pitchLines";

const COLOUR: Record<LineName, string> = { far: "#22c55e", near: "#22c55e", left: "#38bdf8", right: "#38bdf8", halfway: "#f59e0b" };
type Held =
  | { kind: "dot"; from: EditState; line: LineName; index: number; dots: Plan[]; anchors: Record<LineName, Plan> }
  | { kind: "line"; from: EditState; line: LineName; dots: Plan[]; anchors: Record<LineName, Plan>; start: Plan }
  | { kind: "box"; from: EditState; side: "Left" | "Right" };
/** Drawing units across and down the picture (16:9), so dots stay round and labels unstretched. */
const W = 1600, H = 900;
const NUDGE: Record<string, Point> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** The five pitch lines over the full-size video, each with dots to drag onto the painted line
 * (pitchLines.ts), and the two penalty boxes, dashed, with their front corners to drag (spec 1040).
 * Dragging a line anywhere along it moves it whole, keeping its direction; dragging a dot lays it
 * through that dot. The layer is the picture edge to edge; only what is in the picture is drawn, and a
 * line off it is brought into view from the panel. `box` is the box size shown until you set one. An end in `shaped` has
 * a box of its own (spec 1480), drawn by the player and not sized here. */
export function PitchLineLayer({ ground, pose, state, onChange, box, shaped = [] }: { ground: Ground; pose: number[] | null; state: EditState; onChange: (next: EditState) => void; box?: BoxShare; shaped?: ("Left" | "Right")[] }) {
  const svg = useRef<SVGSVGElement>(null), held = useRef<Held | null>(null);
  const view = pose ? linesInView(ground, pose, state, IN_PICTURE) : [];
  const shown = state.box ?? box, boxes = pose && shown ? boxesInView(ground, pose, state, shown, IN_PICTURE).filter(b => !shaped.includes(b.side)) : [];
  const anchors = Object.fromEntries(view.map(l => [l.line, l.anchor])) as Record<LineName, Plan>;
  const dotsOf = (line: LineName) => view.find(l => l.line === line)!.dots.map(d => d.plan);
  const plan = (image: Point) => (pose ? toPlan(ground, pose, image) : null);
  // Every move is worked out from the state when the dot, line or corner was picked up, so a drag never drifts.
  const moveTo = (h: Held, image: Point) => {
    const to = plan(image);
    if (!to) return;
    if (h.kind === "dot") onChange(dragLine(h.from, { line: h.line, index: h.index, dots: h.dots, to }, h.anchors));
    else if (h.kind === "line") onChange(slideLine(h.from, h.line, h.dots, [to[0] - h.start[0], to[1] - h.start[1]], h.anchors));
    else onChange(dragBox(h.from, h.side, to));
  };
  const pointer = (e: React.PointerEvent): Point => {
    const r = svg.current!.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  };
  const drag = (pick: (e: React.PointerEvent) => Held | null) => ({
    onPointerDown: (e: React.PointerEvent) => { const h = pick(e); if (!h) return; (e.target as Element).setPointerCapture(e.pointerId); held.current = h; },
    onPointerMove: (e: React.PointerEvent) => { if (held.current && (e.target as Element).hasPointerCapture?.(e.pointerId)) moveTo(held.current, pointer(e)); },
    onPointerUp: () => { held.current = null; }, onPointerCancel: () => { held.current = null; },
  });
  /** Arrow keys move a dot, line or corner a little across the picture; with Shift, five times as far. */
  const nudge = (e: React.KeyboardEvent, h: Held, from: Point) => {
    const k = NUDGE[e.key];
    if (!k) return;
    e.preventDefault();
    const step = e.shiftKey ? 0.02 : 0.004;
    moveTo(h, [from[0] + k[0] * step, from[1] + k[1] * step]);
  };
  return <svg ref={svg} className="absolute inset-0 h-full w-full touch-none" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Pitch lines being edited">
    {boxes.flatMap(b => b.runs.map((run, n) => <polyline key={`${b.side}-${n}`} points={run.map(([x, y]) => `${x * W},${y * H}`).join(" ")} fill="none" stroke="white" strokeWidth={2.5} strokeOpacity={0.9} strokeDasharray="14 9" vectorEffect="non-scaling-stroke" pointerEvents="none" aria-label={`${b.side} penalty box outline`} />))}
    {view.filter(l => l.path.length >= 2).map(l => <polyline key={l.line} points={l.path.map(([x, y]) => `${x * W},${y * H}`).join(" ")} fill="none" stroke={COLOUR[l.line]} strokeWidth={3} strokeOpacity={0.9} vectorEffect="non-scaling-stroke" pointerEvents="none" aria-label={`${LINE_LABEL[l.line]} being edited`} />)}
    {/* A wide, unseen band along each line: grab the line anywhere and it moves whole. */}
    {view.filter(l => l.path.length >= 2 && l.dots.length).map(l => {
      const name = LINE_LABEL[l.line], middle = l.dots.length === 2 ? [(l.dots[0].image[0] + l.dots[1].image[0]) / 2, (l.dots[0].image[1] + l.dots[1].image[1]) / 2] as Point : l.dots[0].image;
      const pick = (image: Point): Held | null => { const start = plan(image); return start ? { kind: "line", from: state, line: l.line, dots: dotsOf(l.line), anchors, start } : null; };
      return <polyline key={`${l.line}-move`} points={l.path.map(([x, y]) => `${x * W},${y * H}`).join(" ")} fill="none" stroke="white" strokeOpacity={0} strokeWidth={26} vectorEffect="non-scaling-stroke" pointerEvents="stroke" className="cursor-move focus:outline-none"
        role="button" aria-roledescription="movable line" tabIndex={0} aria-label={`Move the ${name.toLowerCase()} without turning it`}
        {...drag(e => pick(pointer(e)))} onKeyDown={e => { const h = pick(middle); if (h) nudge(e, h, middle); }} />;
    })}
    {boxes.flatMap(b => b.handles.map(c => {
      const [x, y] = c.image, name = `${b.side} box, ${c.end} front corner`;
      const pick = (): Held => ({ kind: "box", from: state, side: b.side });
      return <rect key={name} x={x * W - 10} y={y * H - 10} width={20} height={20} fill="white" stroke="#0b1220" strokeWidth={2} vectorEffect="non-scaling-stroke" className="cursor-grab focus:outline-none"
        role="button" aria-roledescription="box corner" tabIndex={0} aria-label={`Resize the penalty boxes from the ${name}`}
        {...drag(pick)} onKeyDown={e => nudge(e, pick(), c.image)} />;
    }))}
    {view.flatMap(l => l.dots.map((d, i) => {
      const [x, y] = d.image, name = `${LINE_LABEL[l.line]}, dot ${i + 1}`;
      const pick = (): Held => ({ kind: "dot", from: state, line: l.line, index: i, dots: dotsOf(l.line), anchors });
      // A label above its dot, or below it when the dot is near the top of the picture.
      const ly = y * H < 50 ? y * H + 40 : y * H - 24;
      return <g key={name}>
        <circle cx={x * W} cy={y * H} r={13} fill={COLOUR[l.line]} stroke="white" strokeWidth={2} vectorEffect="non-scaling-stroke" className="cursor-grab focus:outline-none"
          role="slider" tabIndex={0} aria-label={name} aria-valuetext={`${Math.round(x * 100)}% across, ${Math.round(y * 100)}% down`} aria-valuenow={Math.round(x * 100)}
          {...drag(pick)} onKeyDown={e => nudge(e, pick(), d.image)} />
        {i === 0 && <text x={Math.min(W - 90, Math.max(90, x * W))} y={ly} textAnchor="middle" fontSize={24} fontWeight={600} fill="white" stroke="black" strokeWidth={4} paintOrder="stroke" pointerEvents="none">{LINE_LABEL[l.line]}</text>}
      </g>;
    }))}
  </svg>;
}
