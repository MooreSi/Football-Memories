import { useMemo, useState, type RefObject } from "react";
import { Button } from "../ui/Button";
import type { Review } from "./labTypes";
import { drawnState } from "./lineMarkModel";
import { panoramaMatrixAt } from "./panorama";
import type { Camera } from "./pitch";
import { bringIntoView, IN_PICTURE, LINE_LABEL, lineGround, lineMark, linesInView, openState, posesOf, resolveLineMarks, viewRect, type EditState, type Ground, type LineName } from "./pitchLines";

type Change = (change: (review: Review) => Review) => void;
export type PitchLines = {
  /** The level ground the lines live on; null when the run cannot offer the editor. */
  ground: Ground | null; state: EditState | null; setState: (next: EditState) => void; pose: number[] | null;
  missing: LineName[]; canSave: boolean; problem: string;
  /** The playhead, and a step of the video by some seconds (kept within the clip's camera samples). */
  at: number; step: (seconds: number) => void;
  start: () => void; save: () => void; cancel: () => void; restart: () => void; bring: (line: LineName) => void;
};

/** The pitch line editor's state for one run (pitchLines.ts): opens on the paused frame from the pitch
 * as drawn there, and saves the lines as a pitch mark at that moment. `enabled` is false on runs whose
 * pitch is not placed through atlas poses (a whole-pitch Veo run has Veo's own calibration tools). */
export function usePitchLines({ camera, enabled, video, at, review, update, onOpen, onSeek }: { camera: Camera | undefined; enabled: boolean; video: RefObject<HTMLVideoElement | null>; at: number; review: Review | null | undefined; update: Change; onOpen?: () => void; onSeek?: (time: number) => void }): PitchLines {
  const data = enabled ? posesOf(camera) : undefined;
  const ground = useMemo(() => lineGround(data), [data]);
  const [state, setState] = useState<EditState | null>(null);
  const [problem, setProblem] = useState("");
  const pose = useMemo(() => (ground && state ? panoramaMatrixAt(ground.data, at) : null), [ground, state, at]);
  const view = useMemo(() => (ground && state && pose ? linesInView(ground, pose, state, IN_PICTURE) : []), [ground, state, pose]);
  const now = () => Math.round((video.current?.currentTime ?? at) * 1000) / 1000;
  const fresh = (rect: EditState["rect"] | null): EditState | null => (rect ? { rect, touched: [], dots: {} } : null);
  return {
    ground, state, setState, pose, problem, at,
    // The playhead moves at once, not only when the video says it has seeked.
    step: seconds => {
      const v = video.current, end = ground?.data.times[ground.data.times.length - 1] ?? 0;
      if (!v) return;
      const time = Math.round(Math.min(end, Math.max(0, (v.currentTime || 0) + seconds)) * 1000) / 1000;
      v.pause(); v.currentTime = time; onSeek?.(time);
    },
    missing: view.filter(l => !l.dots.length).map(l => l.line),
    canSave: !!(ground && state && pose && lineMark(ground, at, state)),
    start: () => {
      if (!ground) return;
      video.current?.pause();
      const time = now(), here = panoramaMatrixAt(ground.data, time);
      if (!here) { setProblem("The camera's position is not solved at this moment, so the pitch lines cannot be drawn here. Move a few seconds and try again."); return; }
      // Spec 1020: on a pitch drawn from line marks, the pitch exactly as drawn here. Otherwise a line mark
      // saved at this moment reopens as saved, else the lines of the nearest one, else the pitch as drawn here.
      const marks = review?.pitch_keyframes ?? [];
      const next = (camera?.markers?.fromLines ? drawnState(ground, camera.markers, marks, time) : null) ?? openState(ground, camera, marks, time) ?? fresh(viewRect(ground, here));
      if (!next) { setProblem("The pitch lines cannot be drawn in this view: the camera is not looking at the ground. Move to another moment."); return; }
      setProblem(""); onOpen?.(); setState(next);
    },
    save: () => {
      if (!ground || !state) return;
      const time = now();
      update(r => { const marks = resolveLineMarks(ground, r.pitch_keyframes ?? [], { time_s: time, state }); return marks ? { ...r, pitch_keyframes: marks } : r; });
      setState(null);
    },
    cancel: () => { setState(null); setProblem(""); },
    restart: () => { const next = ground && pose ? fresh(viewRect(ground, pose)) : null; if (next) setState(next); },
    bring: line => { const next = ground && state && pose ? bringIntoView(ground, pose, state, line) : null; if (next) setState(next); },
  };
}

const STEPS: [number, string][] = [[-2, "Back 2 s"], [-0.2, "Back 0.2 s"], [0.2, "Forward 0.2 s"], [2, "Forward 2 s"]];
const clock = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;

/** Under the video while the pitch lines are being edited: the time, what to do, what is out of view, save and cancel. */
export function PitchLinesPanel({ lines }: { lines: PitchLines }) {
  const { state } = lines;
  if (!state) return lines.problem ? <p role="status" className="panel p-3 text-sm text-warn">{lines.problem}</p> : null;
  return <section className="panel space-y-2 p-3" aria-label="Edit pitch on video">
    <h2 className="font-semibold">Edit pitch on video</h2>
    <div role="group" aria-label="Step the video" className="flex flex-wrap items-center gap-1 text-sm">
      {STEPS.map(([s, label]) => s < 0 && <Button key={label} aria-label={label} onClick={() => lines.step(s)}>{s} s</Button>)}
      <span className="min-w-16 text-center tabular-nums">{clock(lines.at)}</span>
      {STEPS.map(([s, label]) => s > 0 && <Button key={label} aria-label={label} onClick={() => lines.step(s)}>+{s} s</Button>)}
    </div>
    <p className="text-sm text-fg-muted">Each line has two dots: drag them onto the painted line. The editor opens on the pitch exactly as it is drawn here. A line you move stays exactly where you put it, and the lines you have not moved turn to follow. Place every line you can see: both touchlines and two of the goal lines and halfway line fix the pitch outright. The halfway line stays midway between the goal lines, so placing two of those three places the third. Saving keeps every line in the picture where it is; a line out of the picture is taken from the moments where you saw it. Step or play the video to check the lines hold as the camera moves. If they drift somewhere else in the clip, open the editor there, move only what is off and save again. Arrow keys nudge a dot.</p>
    {!lines.pose && <p role="status" className="text-sm text-warn">The camera's position is not solved at this moment, so the lines cannot be drawn here. Move a few seconds.</p>}
    {state.touched.length > 0 && <p className="text-xs text-fg-muted">Placed: {state.touched.map(l => LINE_LABEL[l]).join(", ")}. Lines you have not placed keep their place, or take it from another moment where you placed them.</p>}
    {lines.pose && lines.missing.length > 0 && <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted"><span>Not in this view:</span>
      {lines.missing.map(l => <span key={l} className="inline-flex items-center gap-1">{LINE_LABEL[l]}<Button onClick={() => lines.bring(l)} aria-label={`Bring the ${LINE_LABEL[l].toLowerCase()} into view`}>Bring into view</Button></span>)}</div>}
    {lines.pose && !lines.canSave && <p className="text-xs text-warn">Too little of the pitch is in front of the camera here to save it. Start again in this view, or move to another moment.</p>}
    <div className="flex flex-wrap gap-2"><Button variant="primary" disabled={!lines.canSave} onClick={lines.save}>Save pitch here</Button><Button disabled={!lines.pose} onClick={lines.restart}>Start again in this view</Button><Button onClick={lines.cancel}>Cancel</Button></div>
  </section>;
}
