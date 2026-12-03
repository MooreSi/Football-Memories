import { useRef } from "react";
import type { Point } from "./landmarks";
import { dragLine, IN_PICTURE, LINE_LABEL, linesInView, toPlan, type EditState, type Ground, type LineName, type Plan } from "./pitchLines";

const COLOUR: Record<LineName, string> = { far: "#22c55e", near: "#22c55e", left: "#38bdf8", right: "#38bdf8", halfway: "#f59e0b" };
type Held = { from: EditState; line: LineName; index: number; dots: Plan[]; anchors: Record<LineName, Plan> };
/** Drawing units across and down the picture (16:9), so dots stay round and labels unstretched. */
const W = 1600, H = 900;

/** The five pitch lines over the full-size video, each with dots to drag onto the painted line
 * (pitchLines.ts). The layer is the picture edge to edge; only what is in the picture is drawn, and a
 * line off it is brought into view from the panel. */
export function PitchLineLayer({ ground, pose, state, onChange }: { ground: Ground; pose: number[] | null; state: EditState; onChange: (next: EditState) => void }) {
  const svg = useRef<SVGSVGElement>(null), held = useRef<Held | null>(null);
  const view = pose ? linesInView(ground, pose, state, IN_PICTURE) : [];
  const anchors = Object.fromEntries(view.map(l => [l.line, l.anchor])) as Record<LineName, Plan>;
  const grab = (line: LineName, index: number): Held => ({ from: state, line, index, dots: view.find(l => l.line === line)!.dots.map(d => d.plan), anchors });
  // Every move is worked out from the state when the dot was picked up, so a drag never drifts.
  const moveTo = (h: Held, image: Point) => {
    const to = pose && toPlan(ground, pose, image);
    if (to) onChange(dragLine(h.from, { line: h.line, index: h.index, dots: h.dots, to }, h.anchors));
  };
  const pointer = (e: React.PointerEvent): Point => {
    const r = svg.current!.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  };
  return <svg ref={svg} className="absolute inset-0 h-full w-full touch-none" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Pitch lines being edited">
    {view.filter(l => l.path.length >= 2).map(l => <polyline key={l.line} points={l.path.map(([x, y]) => `${x * W},${y * H}`).join(" ")} fill="none" stroke={COLOUR[l.line]} strokeWidth={3} strokeOpacity={0.9} vectorEffect="non-scaling-stroke" aria-label={`${LINE_LABEL[l.line]} being edited`} />)}
    {view.flatMap(l => l.dots.map((d, i) => {
      const [x, y] = d.image, name = `${LINE_LABEL[l.line]}, dot ${i + 1}`;
      // A label above its dot, or below it when the dot is near the top of the picture.
      const ly = y * H < 50 ? y * H + 40 : y * H - 24;
      return <g key={name}>
        <circle cx={x * W} cy={y * H} r={13} fill={COLOUR[l.line]} stroke="white" strokeWidth={2} vectorEffect="non-scaling-stroke" className="cursor-grab focus:outline-none"
          role="slider" tabIndex={0} aria-label={name} aria-valuetext={`${Math.round(x * 100)}% across, ${Math.round(y * 100)}% down`} aria-valuenow={Math.round(x * 100)}
          onPointerDown={e => { (e.target as Element).setPointerCapture(e.pointerId); held.current = grab(l.line, i); }}
          onPointerMove={e => { if (held.current && (e.target as Element).hasPointerCapture?.(e.pointerId)) moveTo(held.current, pointer(e)); }}
          onPointerUp={() => { held.current = null; }} onPointerCancel={() => { held.current = null; }}
          onKeyDown={e => { const step = e.shiftKey ? 0.02 : 0.004; const k: Record<string, Point> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }; if (k[e.key]) { e.preventDefault(); moveTo(grab(l.line, i), [x + k[e.key][0], y + k[e.key][1]]); } }} />
        {i === 0 && <text x={Math.min(W - 90, Math.max(90, x * W))} y={ly} textAnchor="middle" fontSize={24} fontWeight={600} fill="white" stroke="black" strokeWidth={4} paintOrder="stroke" pointerEvents="none">{LINE_LABEL[l.line]}</text>}
      </g>;
    }))}
  </svg>;
}
