import { useMemo, useState, type RefObject } from "react";
import { Button } from "../ui/Button";
import type { Review } from "./labTypes";
import { drawnState } from "./lineMarkModel";
import { snapLines, type SnapChoice, type SnapResult } from "./lineSnap";
import { markingMap, type Marking, type MarkingMap } from "./markingSnap";
import { panoramaMatrixAt } from "./panorama";
import type { PitchSize } from "./metres";
import { formatBox, type BoxShare } from "./penaltyBox";
import type { Camera } from "./pitch";
import { bringIntoView, IN_PICTURE, LINE_LABEL, lineGround, lineMark, linesInView, openState, posesOf, resolveLineMarks, viewRect, type EditState, type Ground, type LineName } from "./pitchLines";
import { grabFrame } from "./videoFrame";

type Change = (change: (review: Review) => Review) => void;
export type PitchLines = {
  /** The level ground the lines live on; null when the run cannot offer the editor. */
  ground: Ground | null; state: EditState | null; setState: (next: EditState) => void; pose: number[] | null;
  missing: LineName[]; canSave: boolean; problem: string;
  /** The playhead, and a step of the video by some seconds (kept within the clip's camera samples). */
  at: number; step: (seconds: number) => void;
  start: () => void; save: () => void; cancel: () => void; restart: () => void; bring: (line: LineName) => void;
  /** The penalty boxes' size in the editor: the one you set, else the FA box for the pitch size (spec 1040). */
  box: BoxShare; boxSet: boolean; resetBox: () => void; size: PitchSize;
  /** Snap every line in the picture onto the marking beside it in the paused frame (spec 1040); the last
   * snap while the lines are still as it left them (null once you move one), and changes to it. */
  snap: () => void; snapped: Snapped | null; snapProblem: string;
  undoSnap: () => void; putBack: (line: LineName) => void; snapAgain: (line: LineName) => void; useOther: (line: LineName, kind: Marking) => void;
};
/** A snap's outcome, with how many video pixels one analysis pixel stands for (to say how far lines moved). */
export type Snapped = SnapResult & { scale: number };
/** What a snap was made from, so it can be made again with a line kept back or laid on the other marking. */
type SnapNote = { before: EditState; map: MarkingMap; pose: number[]; choice: SnapChoice; result: SnapResult };

/** The pitch line editor's state for one run (pitchLines.ts): opens on the paused frame from the pitch
 * as drawn there, and saves the lines as a pitch mark at that moment. `enabled` is false on runs whose
 * pitch is not placed through atlas poses (a whole-pitch Veo run is: Veo's camera path gives its poses). */
export function usePitchLines({ camera, enabled, video, at, review, update, size, onOpen, onSeek }: { camera: Camera | undefined; enabled: boolean; video: RefObject<HTMLVideoElement | null>; at: number; review: Review | null | undefined; update: Change; size: PitchSize; onOpen?: () => void; onSeek?: (time: number) => void }): PitchLines {
  const data = enabled ? posesOf(camera) : undefined;
  const ground = useMemo(() => lineGround(data), [data]);
  const [state, setState] = useState<EditState | null>(null);
  const [problem, setProblem] = useState("");
  const [note, setNote] = useState<SnapNote | null>(null), [snapProblem, setSnapProblem] = useState("");
  const pose = useMemo(() => (ground && state ? panoramaMatrixAt(ground.data, at) : null), [ground, state, at]);
  const view = useMemo(() => (ground && state && pose ? linesInView(ground, pose, state, IN_PICTURE) : []), [ground, state, pose]);
  const now = () => Math.round((video.current?.currentTime ?? at) * 1000) / 1000;
  const fresh = (rect: EditState["rect"] | null): EditState | null => (rect ? { rect, touched: [], dots: {} } : null);
  const fa = formatBox(size);
  const edit = (next: EditState | null) => { setNote(null); setSnapProblem(""); setState(next); };
  const resnap = (choice: SnapChoice) => {
    if (!ground || !note) return;
    const result = snapLines(ground, note.pose, note.before, note.map, choice);
    setNote({ ...note, choice, result }); setState(result.state);
  };
  const without = (list: LineName[] | undefined, line: LineName) => (list ?? []).filter(l => l !== line);
  return {
    ground, state, setState, pose, problem, at,
    box: state?.box ?? fa, boxSet: !!state?.box && (Math.abs(state.box.depth - fa.depth) > 1e-9 || Math.abs(state.box.width - fa.width) > 1e-9), size,
    resetBox: () => { if (state) setState({ ...state, box: fa }); },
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
      setProblem(""); onOpen?.(); edit(next);
    },
    save: () => {
      if (!ground || !state) return;
      const time = now();
      update(r => { const marks = resolveLineMarks(ground, r.pitch_keyframes ?? [], { time_s: time, state }); return marks ? { ...r, pitch_keyframes: marks } : r; });
      edit(null);
    },
    cancel: () => { edit(null); setProblem(""); },
    restart: () => { const next = ground && pose ? fresh(viewRect(ground, pose)) : null; if (next) edit(state?.box ? { ...next, box: state.box } : next); },
    snap: () => {
      if (!ground || !state) return;
      const v = video.current;
      v?.pause();
      const here = panoramaMatrixAt(ground.data, now()), frame = v && here ? grabFrame(v) : null;
      if (!here || !frame) { setNote(null); setSnapProblem("Snap cannot read the video's picture here: the frame has not loaded yet, or the browser will not share it. Wait for the picture to show and try again, or place the lines by hand."); return; }
      const map = markingMap(frame), result = snapLines(ground, here, state, map);
      setSnapProblem(""); setNote({ before: state, map, pose: here, choice: {}, result }); setState(result.state);
    },
    snapped: note && note.result.state === state ? { ...note.result, scale: note.map.scale } : null, snapProblem,
    undoSnap: () => { if (note) { setState(note.before); setNote(null); } },
    putBack: line => resnap({ skip: [...without(note?.choice.skip, line), line], prefer: Object.fromEntries(Object.entries(note?.choice.prefer ?? {}).filter(([l]) => l !== line)) }),
    snapAgain: line => resnap({ ...note?.choice, skip: without(note?.choice.skip, line) }),
    useOther: (line, kind) => resnap({ skip: without(note?.choice.skip, line), prefer: { ...note?.choice.prefer, [line]: kind } }),
    bring: line => { const next = ground && state && pose ? bringIntoView(ground, pose, state, line) : null; if (next) edit(next); },
  };
}

const MARKING: Record<Marking, string> = { paint: "painted line", cones: "row of cones" };
const OTHER: Record<Marking, string> = { paint: "the painted line", cones: "the cones" };

/** What the last snap did to each line in the picture, with a line put back, snapped again or laid on the other marking. */
function SnapReport({ lines, snapped }: { lines: PitchLines; snapped: Snapped }) {
  const px = (analysis: number) => Math.round(analysis * snapped.scale);
  const name = (l: LineName) => LINE_LABEL[l].toLowerCase();
  return <div className="space-y-1 text-xs">
    <ul aria-label="Lines snapped" className="space-y-1">
      {snapped.snapped.map(r => <li key={r.line} className="flex flex-wrap items-center gap-2">
        <span>{LINE_LABEL[r.line]}: onto the {MARKING[r.kind]}, moved {px(r.shift)} px.{r.other && ` A ${MARKING[r.other.kind]} lies ${px(r.other.apart)} px from it.`}</span>
        <Button aria-label={`Put the ${name(r.line)} back`} onClick={() => lines.putBack(r.line)}>Put it back</Button>
        {r.other && <Button aria-label={`Use ${OTHER[r.other.kind]} for the ${name(r.line)} instead`} onClick={() => lines.useOther(r.line, r.other!.kind)}>Use {OTHER[r.other.kind]} instead</Button>}
      </li>)}
      {snapped.kept.map(l => <li key={l} className="flex flex-wrap items-center gap-2"><span>{LINE_LABEL[l]}: kept where it was.</span><Button aria-label={`Snap the ${name(l)} again`} onClick={() => lines.snapAgain(l)}>Snap it</Button></li>)}
      {snapped.missed.map(l => <li key={l}><span>{LINE_LABEL[l]}: no painted line or row of cones beside it, so left where it was.</span></li>)}
    </ul>
    <Button onClick={lines.undoSnap}>Undo snap</Button>
  </div>;
}

const STEPS: [number, string][] = [[-2, "Back 2 s"], [-0.2, "Back 0.2 s"], [0.2, "Forward 0.2 s"], [2, "Forward 2 s"]];
const clock = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;

/** Under the video while the pitch lines are being edited: the time, what to do, what is out of view, save and cancel. */
export function PitchLinesPanel({ lines, shaped = [] }: { lines: PitchLines; shaped?: ("Left" | "Right")[] }) {
  const { state } = lines;
  if (!state) return lines.problem ? <p role="status" className="panel p-3 text-sm text-warn">{lines.problem}</p> : null;
  return <section className="panel space-y-2 p-3" aria-label="Edit pitch on video">
    <h2 className="font-semibold">Edit pitch on video</h2>
    <div role="group" aria-label="Step the video" className="flex flex-wrap items-center gap-1 text-sm">
      {STEPS.map(([s, label]) => s < 0 && <Button key={label} aria-label={label} onClick={() => lines.step(s)}>{s} s</Button>)}
      <span className="min-w-16 text-center tabular-nums">{clock(lines.at)}</span>
      {STEPS.map(([s, label]) => s > 0 && <Button key={label} aria-label={label} onClick={() => lines.step(s)}>+{s} s</Button>)}
    </div>
    <p className="text-sm text-fg-muted">Each line has two dots: drag them onto the painted line. To move a line without turning it, drag the line itself. The penalty boxes are the dashed lines: drag a box's front corner (the white square) to its painted corner, or its cones, to size both boxes (to fit each one on its own, use Adjust penalty boxes). The editor opens on the pitch exactly as it is drawn here. A line you move stays exactly where you put it, and the lines you have not moved turn to follow. Place every line you can see: both touchlines and two of the goal lines and halfway line fix the pitch outright. The halfway line stays midway between the goal lines, so placing two of those three places the third. Saving keeps every line in the picture where it is; a line out of the picture is taken from the moments where you saw it. Step or play the video to check the lines hold as the camera moves. If they drift somewhere else in the clip, open the editor there, move only what is off and save again. Arrow keys nudge a dot, a line or a box corner. Snap lines to the markings lays every line in the picture exactly on the painted line or row of cones nearest it in this frame: check each one, and put back any it got wrong. Where a line is marked both ways (cones inside a bigger pitch's paint), it takes the one nearer the line, and offers the other.</p>
    {!lines.pose && <p role="status" className="text-sm text-warn">The camera's position is not solved at this moment, so the lines cannot be drawn here. Move a few seconds.</p>}
    {state.touched.length > 0 && <p className="text-xs text-fg-muted">Placed: {state.touched.map(l => LINE_LABEL[l]).join(", ")}. Lines you have not placed keep their place, or take it from another moment where you placed them.</p>}
    {lines.pose && lines.missing.length > 0 && <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted"><span>Not in this view:</span>
      {lines.missing.map(l => <span key={l} className="inline-flex items-center gap-1">{LINE_LABEL[l]}<Button onClick={() => lines.bring(l)} aria-label={`Bring the ${LINE_LABEL[l].toLowerCase()} into view`}>Bring into view</Button></span>)}</div>}
    {lines.pose && !lines.canSave && <p className="text-xs text-warn">Too little of the pitch is in front of the camera here to save it. Start again in this view, or move to another moment.</p>}
    <p className="text-xs text-fg-muted">Penalty boxes: {Math.round(lines.box.depth * lines.size.length_m * 10) / 10} m deep and {Math.round(lines.box.width * lines.size.width_m * 10) / 10} m wide{lines.boxSet ? ", as you set them" : ", the FA size for this pitch"}.
      {lines.boxSet && <> <Button onClick={lines.resetBox}>Use the FA size</Button></>}
      {shaped.length > 0 && ` The ${shaped.length === 2 ? "boxes at both ends were" : `${shaped[0].toLowerCase()} box was`} set with Adjust penalty boxes and ${shaped.length === 2 ? "stay" : "stays"} where you put ${shaped.length === 2 ? "them" : "it"}.`}</p>
    <div className="flex flex-wrap items-center gap-2"><Button disabled={!lines.pose} onClick={lines.snap}>Snap lines to the markings</Button></div>
    {lines.snapProblem && <p role="status" className="text-xs text-warn">{lines.snapProblem}</p>}
    {lines.snapped && <SnapReport lines={lines} snapped={lines.snapped} />}
    <div className="flex flex-wrap gap-2"><Button variant="primary" disabled={!lines.canSave} onClick={lines.save}>Save pitch here</Button><Button disabled={!lines.pose} onClick={lines.restart}>Start again in this view</Button><Button onClick={lines.cancel}>Cancel</Button></div>
  </section>;
}
