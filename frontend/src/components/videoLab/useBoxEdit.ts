import { useMemo, useState, type RefObject } from "react";
import { boxShapeAt, defaultQuads, mirrored, quadsAt, SIDES, type BoxShape, type Quad, type Quads, type Side } from "./boxShapes";
import type { Review } from "./labTypes";
import type { PitchSize } from "./metres";
import { marksBox } from "./penaltyBox";
import type { Camera, PitchKeyframe } from "./pitch";
import { pitchPlaced, unitPitchAt } from "./pitchPlace";

/** Two moments this close are one (a shape may be saved a millisecond or two off its moment: boxShapes.joinMarks). */
const SAME_S = 0.005;
/** The gateway keeps this many pitch marks and box moments together. */
const MOST = 200;
type Step = { edited: Partial<Quads>; gesture?: number };

export type BoxEdit = {
  /** Something places the pitch on this run, so its boxes are drawn and can be adjusted. */
  offered: boolean; /** ...and at the playhead: not in a shot no mark reaches. */ placed: boolean; open: boolean; problem: string;
  /** The picture -> pitch at the playhead (null where the camera's position is not known), and both boxes there. */
  toPitch: number[] | null; quads: Quads; edited: Side[];
  size: PitchSize; at: number; full: boolean;
  /** Every moment a box was set at, in time order. */
  moments: { time_s: number; sides: Side[] }[];
  start: () => void; cancel: () => void; save: () => void; 
  /** One drag is one step to undo, however many times it moves: `gesture` numbers them. */
  change: (side: Side, quad: Quad, gesture: number) => void;
  undo: (() => void) | null; copy: (from: Side) => void; standard: (side: Side) => void;
  step: (seconds: number) => void; go: (time: number) => void; remove: (time: number) => void;
};

/** Spec 1480: the penalty box editor's state for one run. A box you have not touched shows as it is drawn at
 * the playhead; one you have stays as you put it on the pitch while the video is stepped, to check it holds. */
export function useBoxEdit({ camera, marks, shapes, size, video, at, review, update, onOpen, onSeek }: {
  camera: Camera | undefined; marks: PitchKeyframe[]; shapes: BoxShape[]; size: PitchSize; video: RefObject<HTMLVideoElement | null>; at: number;
  review: Review | null | undefined; update: (change: (review: Review) => Review) => void; onOpen: () => void; onSeek: (time: number) => void;
}): BoxEdit {
  // What you changed since opening, each step on the one before; null while closed.
  const [past, setPast] = useState<Step[] | null>(null);
  const [problem, setProblem] = useState("");
  const now = past?.[past.length - 1].edited ?? {};
  const base = useMemo(() => defaultQuads(size, marksBox(marks)), [size, marks]);
  const toPitch = useMemo(() => (camera ? unitPitchAt(camera, marks, at) : null), [camera, marks, at]);
  const quads = { ...quadsAt(base, shapes, at), ...now };
  const put = (change: Partial<Quads>, gesture?: number) => setPast(p => {
    if (!p) return p;
    const last = p[p.length - 1], next = { edited: { ...last.edited, ...change }, gesture };
    return gesture !== undefined && last.gesture === gesture ? [...p.slice(0, -1), next] : [...p, next];
  });
  const go = (time: number) => {
    const v = video.current;
    if (!v) return;
    v.pause(); v.currentTime = time; onSeek(time);
  };
  const playhead = () => Math.round((video.current?.currentTime ?? at) * 1000) / 1000;
  const full = (review?.pitch_keyframes?.length ?? 0) + (review?.box_shapes?.length ?? 0) >= MOST && !shapes.some(s => Math.abs(s.time_s - at) < SAME_S);
  return {
    offered: useMemo(() => pitchPlaced(camera, marks), [camera, marks]), placed: !!toPitch, open: !!past, problem, toPitch, quads, edited: SIDES.filter(s => now[s]), size, at, full,
    moments: shapes.map(s => ({ time_s: s.time_s, sides: SIDES.filter(k => s.quads[k]) })).sort((a, b) => a.time_s - b.time_s),
    start: () => {
      video.current?.pause();
      if (!camera || !unitPitchAt(camera, marks, playhead())) { setProblem("The camera's position is not known at this moment, so the penalty boxes cannot be drawn here. Move a few seconds and try again."); return; }
      setProblem(""); onOpen(); setPast([{ edited: {} }]);
    },
    cancel: () => { setPast(null); setProblem(""); },
    save: () => {
      const time = playhead(), here = shapes.find(s => Math.abs(s.time_s - time) < SAME_S);
      const shape = camera && boxShapeAt(camera, marks, here?.time_s ?? time, { ...here?.quads, ...now });
      if (!shape) { setProblem("Too little of the pitch is in front of the camera here to save the boxes. Move to another moment."); return; }
      update(r => ({ ...r, box_shapes: [...(r.box_shapes ?? []).filter(s => Math.abs(s.time_s - shape.time_s) >= SAME_S), shape].sort((a, b) => a.time_s - b.time_s) }));
      setProblem(""); setPast(null);
    },
    change: (side, quad, gesture) => put({ [side]: quad }, gesture),
    undo: past && past.length > 1 ? () => setPast(past.slice(0, -1)) : null,
    copy: from => put({ [from === "Left" ? "Right" : "Left"]: mirrored(quads[from]) }),
    standard: side => put({ [side]: defaultQuads(size)[side] }),
    step: seconds => { const end = video.current?.duration; go(Math.round(Math.min(Number.isFinite(end) ? end! : Infinity, Math.max(0, (video.current?.currentTime ?? at) + seconds)) * 1000) / 1000); },
    go,
    remove: time => update(r => ({ ...r, box_shapes: (r.box_shapes ?? []).filter(s => Math.abs(s.time_s - time) >= SAME_S) })),
  };
}
