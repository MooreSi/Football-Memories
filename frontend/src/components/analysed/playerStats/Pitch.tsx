import type { KeyboardEvent, ReactNode } from "react";

/** A pitch we attack to the right on, 100 wide and 66 high; `half` shows the half we attack. */
export const PITCH_W = 100, PITCH_H = 66;
export function Pitch({ label, half = false, children }: { label: string; half?: boolean; children: ReactNode }) {
  const line = { fill: "none", className: "stroke-fg-subtle", strokeOpacity: 0.55, strokeWidth: 0.35 };
  const end = (x: number, way: 1 | -1) => <g key={x}>
    <rect {...line} x={way > 0 ? x : x - 15} y={13} width={15} height={40} /><rect {...line} x={way > 0 ? x : x - 5.5} y={23} width={5.5} height={20} />
    <rect className="fill-fg-subtle" fillOpacity={0.7} x={way > 0 ? x - 1.1 : x} y={28} width={1.1} height={10} rx={0.4} /></g>;
  return <figure className="min-w-0">
    <svg viewBox={half ? "49 -1.5 53 69" : "-2 -1.5 104 69"} role="group" aria-label={label} className="block w-full rounded-2xl bg-ink-950/60">
      <rect {...line} x={0} y={0} width={PITCH_W} height={PITCH_H} rx={1.2} />
      <line {...line} x1={50} x2={50} y1={0} y2={PITCH_H} /><circle {...line} cx={50} cy={33} r={9} />
      {end(0, 1)}{end(100, -1)}
      {children}
    </svg>
    <figcaption aria-hidden className="mt-2 text-right text-[11px] tracking-[0.18em] text-fg-subtle uppercase">We attack this way →</figcaption>
  </figure>;
}
/** Marks nudged off each other until `gap` apart, so that every number can be read; the note beside a map says so. */
export function apart(marks: readonly (readonly [number, number])[], gap: number): [number, number][] {
  const out = marks.map(([x, y], i): [number, number] => [x + i * 0.001, y]);
  for (let round = 0; round < 60; round++) for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
    const dx = out[j][0] - out[i][0], dy = out[j][1] - out[i][1], d = Math.hypot(dx, dy) || 0.001, push = (gap - d) / 2;
    if (push <= 0) continue;
    for (const [m, way] of [[out[i], -1], [out[j], 1]] as const) { m[0] = Math.min(PITCH_W - 2, Math.max(2, m[0] + way * push * dx / d)); m[1] = Math.min(PITCH_H - 2, Math.max(2, m[1] + way * push * dy / d)); }
  }
  return out;
}
/** What makes an SVG mark a real button. */
export const pressable = (label: string, go: () => void) => ({ role: "button", tabIndex: 0, "aria-label": label, onClick: go,
  onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } }, className: "cursor-pointer outline-none [&:focus-visible>.halo]:opacity-100 [&:hover>.halo]:opacity-100" });
