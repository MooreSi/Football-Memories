import { useRef } from "react";
import { boxHandles, moveBox, onPitch, type Hold } from "./boxEdit";
import { boxSides, SIDES, type Quad, type Quads, type Side } from "./boxShapes";
import type { Point } from "./landmarks";

const COLOUR: Record<Side, string> = { Left: "#38bdf8", Right: "#f472b6" };
const CORNER = ["near goal-line corner", "near front corner", "far front corner", "far goal-line corner"], SIDE = ["near side", "front line", "far side"];
const NUDGE: Record<string, Point> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
/** Drawing units across and down the picture (16:9), so handles stay square and round. */
const W = 1600, H = 900;
const xy = ([x, y]: Point) => `${x * W},${y * H}`;

/** Spec 1480: both penalty boxes over the paused video, each with its corners, sides and middle to drag. */
export function BoxEditLayer({ toPitch, quads, onChange }: { toPitch: number[]; quads: Quads; onChange: (side: Side, quad: Quad, gesture: number) => void }) {
  const svg = useRef<SVGSVGElement>(null), held = useRef<{ side: Side; from: Quad; hold: Hold } | null>(null), gesture = useRef(0);
  const place = (side: Side, from: Quad, hold: Hold, to: Point) => { const next = moveBox(toPitch, side, from, hold, to); if (next) onChange(side, next, gesture.current); };
  const pointer = (e: React.PointerEvent): Point => { const r = svg.current!.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  /** What a handle does: drag it, or nudge it with the arrow keys (with Shift, five times as far). `grab`
   * is where a side was picked up, so that the point under the pointer is the one that follows it. */
  const holdable = (side: Side, hold: Hold, image: Point, grab?: (at: Point) => Hold | null) => ({
    role: "button", tabIndex: 0,
    onPointerDown: (e: React.PointerEvent) => { const h = grab ? grab(pointer(e)) : hold; if (!h) return; (e.target as Element).setPointerCapture(e.pointerId); gesture.current++; held.current = { side, from: quads[side], hold: h }; },
    onPointerMove: (e: React.PointerEvent) => { const h = held.current; if (h && (e.target as Element).hasPointerCapture?.(e.pointerId)) place(h.side, h.from, h.hold, pointer(e)); },
    onPointerUp: () => { held.current = null; }, onPointerCancel: () => { held.current = null; },
    onKeyDown: (e: React.KeyboardEvent) => { const k = NUDGE[e.key]; if (!k) return; e.preventDefault(); gesture.current++; const step = e.shiftKey ? 0.02 : 0.004; place(side, quads[side], hold, [image[0] + k[0] * step, image[1] + k[1] * step]); },
  });
  const views = SIDES.map(side => ({ side, ...boxHandles(toPitch, quads[side]) }));
  return <svg ref={svg} className="absolute inset-0 h-full w-full touch-none" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="group" aria-label="Penalty boxes being adjusted">
    {SIDES.flatMap(side => boxSides(toPitch, quads[side]).map((line, n) => <polyline key={`${side}-${n}`} points={line.map(xy).join(" ")} fill="none" stroke={COLOUR[side]} strokeWidth={3} strokeOpacity={0.95} vectorEffect="non-scaling-stroke" pointerEvents="none" aria-label={`${side} box line`} />))}
    {/* A wide, unseen band along each side: take hold of it anywhere and it moves whole. */}
    {views.flatMap(v => v.sides.map(s => <polyline key={`${v.side}-side-${s.side}`} points={s.path.map(xy).join(" ")} fill="none" stroke="white" strokeOpacity={0} strokeWidth={24} vectorEffect="non-scaling-stroke" pointerEvents="stroke" className="cursor-move focus:outline-none focus-visible:[stroke-opacity:0.35]"
      aria-label={`Move the ${v.side.toLowerCase()} box's ${SIDE[s.side]}`} {...holdable(v.side, s.hold, s.image, at => { const from = onPitch(toPitch, at); return from && { kind: "side", side: s.side, from }; })} />))}
    {views.map(v => { if (!v.middle) return null; const [x, y] = v.middle.image; return <g key={`${v.side}-middle`}>
      <circle cx={x * W} cy={y * H} r={17} fill="#0b1220" fillOpacity={0.75} stroke={COLOUR[v.side]} strokeWidth={3} vectorEffect="non-scaling-stroke" className="cursor-move focus:outline-none focus-visible:stroke-white" aria-label={`Move the whole ${v.side.toLowerCase()} box`} {...holdable(v.side, v.middle.hold, v.middle.image)} />
      <path d={`M ${x * W - 9} ${y * H} H ${x * W + 9} M ${x * W} ${y * H - 9} V ${y * H + 9}`} stroke="white" strokeWidth={2.5} vectorEffect="non-scaling-stroke" pointerEvents="none" />
      <text x={Math.min(W - 75, Math.max(75, x * W))} y={y * H > H - 60 ? y * H - 28 : y * H + 42} textAnchor="middle" fontSize={24} fontWeight={600} fill="white" stroke="black" strokeWidth={4} paintOrder="stroke" pointerEvents="none">{v.side} box</text>
    </g>; })}
    {views.flatMap(v => v.edges.map(h => { const [x, y] = [h.image[0] * W, h.image[1] * H]; return <polygon key={`${v.side}-edge-${h.side}-${h.corner}`} points={`${x},${y - 14} ${x + 14},${y} ${x},${y + 14} ${x - 14},${y}`} fill={COLOUR[v.side]} stroke="white" strokeWidth={2} vectorEffect="non-scaling-stroke" className="cursor-grab focus:outline-none focus-visible:stroke-[5]"
      aria-label={`Turn the ${v.side.toLowerCase()} box's ${SIDE[h.side]} towards its ${CORNER[h.corner]}`} {...holdable(v.side, h.hold, h.image)} />; }))}
    {views.flatMap(v => v.corners.map(c => <rect key={`${v.side}-corner-${c.index}`} x={c.image[0] * W - 11} y={c.image[1] * H - 11} width={22} height={22} fill="white" stroke={COLOUR[v.side]} strokeWidth={4} vectorEffect="non-scaling-stroke" className="cursor-grab focus:outline-none focus-visible:stroke-white"
      aria-label={`${v.side} box, ${CORNER[c.index]}`} {...holdable(v.side, c.hold, c.image)} />))}
  </svg>;
}
