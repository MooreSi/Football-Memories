import { Button } from "../ui/Button";
import { mirrored, SIDES, type Quad, type Side } from "./boxShapes";
import type { PitchSize } from "./metres";
import type { BoxEdit } from "./useBoxEdit";

const STEPS: [number, string][] = [[-2, "Back 2 s"], [-0.2, "Back 0.2 s"], [0.2, "Forward 0.2 s"], [2, "Forward 2 s"]];
const clock = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;
const m = (v: number) => (Math.round(v * 10) / 10).toString();

/** A box in metres on the ground: how deep at each side, how wide at the front. */
function measured(side: Side, quad: Quad, { length_m: l, width_m: w }: PitchSize): string {
  const [g0, f0, f1, g1] = side === "Left" ? quad : mirrored(quad);
  const near = m((f0[0] - g0[0]) * l), far = m((f1[0] - g1[0]) * l);
  return `${near === far ? near : `${near} m (near) and ${far}`} m deep, ${m(Math.hypot((f1[0] - f0[0]) * l, (f1[1] - f0[1]) * w))} m wide`;
}

/** Under the video: what to do while the boxes are open, and the moments they were set at (spec 1480). */
export function BoxEditPanel({ edit }: { edit: BoxEdit }) {
  const saved = edit.moments.length > 0 && <div className="flex flex-wrap items-center gap-2 text-sm">
    <span className="text-fg-muted">Penalty boxes set at</span>
    {edit.moments.map(k => { const which = k.sides.length === 2 ? "both" : k.sides[0].toLowerCase(); return <span key={k.time_s} className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-0.5 text-xs">
      <button className="tabular-nums hover:text-accent" onClick={() => edit.go(k.time_s)} aria-label={`Go to the box set at ${clock(k.time_s)}`}>{clock(k.time_s)} ({which})</button>
      <button className="text-fg-muted hover:text-warn" onClick={() => edit.remove(k.time_s)} aria-label={`Remove the box set at ${clock(k.time_s)}`}>×</button></span>; })}
  </div>;
  const problem = edit.problem && <p role="status" className="text-sm text-warn">{edit.problem}</p>;
  if (!edit.open) return saved || problem ? <div className="panel space-y-2 p-3">{problem}{saved}</div> : null;
  return <section className="panel space-y-2 p-3" aria-label="Adjust penalty boxes">
    <h2 className="font-semibold">Adjust penalty boxes</h2>
    <div role="group" aria-label="Step the video" className="flex flex-wrap items-center gap-1 text-sm">
      {STEPS.map(([s, label]) => s < 0 && <Button key={label} aria-label={label} onClick={() => edit.step(s)}>{s} s</Button>)}
      <span className="min-w-16 text-center tabular-nums">{clock(edit.at)}</span>
      {STEPS.map(([s, label]) => s > 0 && <Button key={label} aria-label={label} onClick={() => edit.step(s)}>+{s} s</Button>)}
    </div>
    <p className="text-sm text-fg-muted">Drag a white square to put that corner on its painted corner or cone. Drag a side to move it whole, or the round handle to move the whole box. Where a corner is out of the picture, a diamond at the edge of the picture turns that side. Arrow keys nudge whatever is selected; with Shift, five times as far. The pitch itself does not move.</p>
    <p className="text-xs text-fg-muted">A box holds for the whole clip from the moment you save it. If it drifts as the camera turns, step to where it is off, adjust it and save again: it then moves evenly between the two moments. If the touchlines are off too, set those first with Edit pitch on video.</p>
    {!edit.toPitch && <p role="status" className="text-sm text-warn">The camera's position is not known at this moment, so the boxes cannot be drawn here. Move a few seconds.</p>}
    <ul className="space-y-1 text-sm">{SIDES.map(side => { const low = side.toLowerCase(), other = side === "Left" ? "right" : "left"; return <li key={side} className="flex flex-wrap items-center gap-2">
      <span className="min-w-72">{side} box: {measured(side, edit.quads[side], edit.size)}{edit.edited.includes(side) ? ", changed here" : ""}</span>
      <Button onClick={() => edit.copy(side)} aria-label={`Copy the ${low} box to the ${other} end`}>Copy to the {other} end</Button>
      <Button onClick={() => edit.standard(side)} aria-label={`Use the FA size for the ${low} box`}>FA size</Button></li>; })}</ul>
    {edit.full && <p role="status" className="text-sm text-warn">This run already has the most pitch marks and box moments it can keep. Remove one to save another.</p>}
    {problem}
    <div className="flex flex-wrap gap-2"><Button variant="primary" disabled={!edit.toPitch || !edit.edited.length || edit.full} onClick={edit.save}>Save boxes here</Button>
      <Button disabled={!edit.undo} onClick={() => edit.undo?.()}>Undo</Button><Button onClick={edit.cancel}>Cancel</Button></div>
    {saved}
  </section>;
}
