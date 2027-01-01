import { useEffect, useMemo, useState, type RefObject } from "react";
import { PitchLineLayer } from "./PitchLineLayer";
import { BoxEditLayer } from "./BoxEditLayer";
import type { BoxEdit } from "./useBoxEdit";
import type { EditState, Ground } from "./pitchLines";
import { panoramaMatrixAt } from "./panorama";
import type { Assignment, Assignments, Observation } from "./labTypes";
import { inPlay, mergeDense, type DenseTracks } from "./playArea";
import { feet, footMargin, insidePitch, outlineAt, type Camera, type Corners, type PitchKeyframe } from "./pitch";
import type { Landmark } from "./landmarks";
import { boundaryAt, halfwayAt, type Boundary } from "./boundary";
import { BoundaryLayer } from "./BoundaryEditor";
import { MarkLayer, PAD } from "./MarkLayer";
import { ballAt, type BallPoint } from "./ball";
import { guessAt, type BallFill, type BallGuess, type OutOfPlay } from "./ballFill";
import { wholeNow, type WholeSighting } from "./ballWhole";
import { marksBox, type BoxShare } from "./penaltyBox";
import { boxLines, boxSides, defaultQuads, quadsAt, SIDES, type BoxShape } from "./boxShapes";
import { unitPitchAt } from "./pitchPlace";
import type { PitchSize } from "./metres";
import type { Carry } from "./ringCarry";
import { pitchToImage, sceneAt, type Scene } from "./analyticsGraphic";
import { NumberTag } from "./NumberTag";
import type { TagSeen } from "./squadNumbers";
import { AnalyticsGraphic, LiveCallouts, liveAt, type Calls, type Live } from "./LiveAnalytics";

export const TEAM_COLOUR = { own: "#38bdf8", opponent: "#fb923c", referee: "#facc15", other: "#94a3b8", none: "#e2e8f0" };

export function colourFor(info: Assignment | undefined) {
  if (info?.role === "referee") return TEAM_COLOUR.referee;
  if (info?.role === "other") return TEAM_COLOUR.other;
  return info?.team ? TEAM_COLOUR[info.team] : TEAM_COLOUR.none;
}

export function shortLabel(info: Assignment | undefined) {
  if (!info || info.source === "none" || (!info.team && !info.role)) return "?";
  if (info.role === "referee") return "Ref";
  if (info.role === "other") return "Not a player";
  const side = info.team === "own" ? "Our" : info.team === "opponent" ? "Opp" : "?";
  return `${side}${info.role === "goalkeeper" ? " GK" : ""}${info.source === "you" ? "" : info.source === "kit" ? " (kit)" : " (suggested)"}`;
}

/** `carry`: how the camera moved, so rings move with it between looks (ringCarry.ts). */
export type ObservationIndex = { times: number[]; rows: Map<number, Observation[]>; carry?: Carry };
const HOLD_S = 0.5, BRIDGE_S = 0.75;
const usable = (r: Observation) => r.image_box?.length === 4 && r.image_box.every(n => Number.isFinite(n) && n >= 0 && n <= 1);

export function indexObservations(observations: Observation[], carry?: Carry): ObservationIndex {
  const rows = new Map<number, Observation[]>();
  for (const row of observations) if (usable(row)) { const list = rows.get(row.time_s) ?? []; list.push(row); rows.set(row.time_s, list); }
  return { times: [...rows.keys()].sort((a, b) => a - b), rows, carry };
}

/** The box with its feet moved to where the camera has them now, the same size; null when the camera cannot say. */
function carried(box: number[], move: ReturnType<Carry>): number[] | null {
  const x = (box[0] + box[2]) / 2, to = move([x, box[3]]);
  return to && box.map((n, i) => n + (i % 2 ? to[1] - box[3] : to[0] - x));
}
const between = (a: number[], b: number[], f: number) => a.map((n, i) => n + (b[i] - n) * f);
/** Feet this low are cut off by the picture's edge, so how he ran cannot be read from them. */
const CUT_OFF = 0.985;
/** In a swing the tracker can hand a number to a neighbour. A look this many of his own widths from where he would have run to
 *  is somebody else: the ring stays on each of them for half the time, not on the grass between. More when his run is not known. */
const JUMP = 3.5, JUMP_UNKNOWN = 5;

/** People at the playhead: each box glides between neighbouring detection samples; a person missing from the next sample is
 *  held for half a second only. With the camera's motion known both move with it, and a held person runs on as he was. */
export function boxesAt(index: ObservationIndex, at: number): Observation[] {
  let lo = 0, hi = index.times.length - 1, found = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (index.times[mid] <= at) { found = mid; lo = mid + 1; } else hi = mid - 1; }
  if (found < 0) return [];
  const t0 = index.times[found], t1 = index.times[found + 1];
  const bridge = t1 !== undefined && t1 - t0 <= BRIDGE_S;
  const next = new Map(bridge ? (index.rows.get(t1) ?? []).map(r => [r.track_id, r]) : []);
  const f = bridge ? Math.min(1, (at - t0) / (t1 - t0)) : 0;
  const out: Observation[] = [];
  const here = index.rows.get(t0) ?? [], moving = index.carry && at > t0 ? index.carry : undefined;
  const from0 = moving?.(t0, at), from1 = bridge ? moving?.(t1, at) : undefined;
  const tb = index.times[found - 1], back = moving && tb !== undefined && t0 - tb <= HOLD_S ? { move: moving(tb, at), rows: new Map((index.rows.get(tb) ?? []).map(r => [r.track_id, r])) } : null;
  for (const row of here) {
    const box = row.image_box!, later = next.get(row.track_id), now = from0 && carried(box, from0);
    const before = back?.rows.get(row.track_id)?.image_box, was = now && before && box[3] < CUT_OFF && before[3] < CUT_OFF ? carried(before, back!.move) : null;
    const runOn = (t: number) => was ? between(was, now!, 1 + (t - t0) / (t0 - tb)) : now!;
    if (later) {
      const then = now && from1 && carried(later.image_box!, from1);
      const due = then && runOn(t1), swapped = !!then && !!due && Math.abs(due[0] + due[2] - then[0] - then[2]) / 2 > (was ? JUMP : JUMP_UNKNOWN) * Math.max(box[2] - box[0], 1 / 200);
      out.push({ ...row, image_box: !then ? between(box, later.image_box!, f) : !swapped ? between(now!, then, f) : f < 0.5 ? runOn(at) : then });
    } else if (at - t0 <= HOLD_S) {
      if (!now) { out.push(row); continue; }
      const held = runOn(at), x = (held[0] + held[2]) / 2;
      if (x >= 0 && x <= 1 && held[1] < 1 && held[3] > 0) out.push({ ...row, image_box: held });
    }
  }
  return out;
}

/** Ellipse lying on the pitch under a person's feet. */
export function footRing([x1, , x2, y2]: number[], w: number, h: number) {
  const rx = Math.max((x2 - x1) * w * 0.8, w / 160);
  return { cx: ((x1 + x2) / 2) * w, cy: y2 * h, rx, ry: rx * 0.3 };
}

function pillLabel(info: Assignment | undefined) {
  if (!info || info.source === "none" || (!info.team && !info.role)) return "Not assigned";
  if (info.role === "referee") return "Referee";
  if (info.role === "other") return "Not a player";
  const side = info.team === "own" ? "Our team" : info.team === "opponent" ? "Opponent" : "No team";
  return `${side}${info.role === "goalkeeper" ? " · GK" : ""}${info.source === "you" ? "" : info.source === "kit" ? " · matched by kit" : " · suggested"}`;
}

export type OverlayInput = {
  w: number; h: number; index: ObservationIndex; teams: Map<number, Assignment>; teamAt?: (track: number, time: number) => Assignment | undefined;
  selected: number | null; showBoxes: boolean; everyone: boolean; ball?: BallPoint[]; showBall: boolean;
  /** Spec 1130: the worker's guessed ball in gaps, drawn only with the switch on. */ fill?: BallFill; showGuess?: boolean;
  /** Spec 1140: spans the Lab reads as the ball out of play; no guess is drawn in them. */ outOfPlay?: OutOfPlay;
  camera?: Camera; marks?: PitchKeyframe[]; boundaries?: Boundary[]; automaticBoundaries?: Boundary[];
  /** The pitch size in use, which sizes the penalty boxes until you shape them (specs 800 and 1480). */
  size?: PitchSize;
  /** Spec 1480: the penalty boxes you shaped, on the pitch as placed now (boxShapes.restated). */
  shapes?: BoxShape[];
};
export type OverlayPerson = { row: Observation; info: Assignment | undefined; colour: string };
export type OverlayFrame = { w: number; h: number; outline: Corners | null; halfway: Corners | null; people: OverlayPerson[]; ball: BallPoint | null; guess?: BallGuess | null; boxes?: Corners[] };

/** Spec 2160: something this many times wider than tall is a pile of kit bags. Somebody lying down or diving is up to about three and a half. */
const BAGS_WIDE = 4;
const kitBags = ({ image_box: b }: Observation, w: number, h: number) => !!b && (b[2] - b[0]) * w > BAGS_WIDE * (b[3] - b[1]) * h;

/** Everything the player draws at one moment. The analysed video export paints the same frame. */
export function overlayAt({ w, h, index, teams, teamAt, selected, showBoxes, everyone, ball, showBall, fill, showGuess = false, outOfPlay = [], camera, marks = [], boundaries = [], automaticBoundaries = [], size, shapes = [] }: OverlayInput, now: number): OverlayFrame {
  const here = showBoxes ? boxesAt(index, now).filter(o => !kitBags(o, w, h)) : [];
  const frameTeams = new Map<number, Assignment>();
  for (const o of here) {
    const moment = teamAt?.(o.track_id, now), whole = teams.get(o.track_id);
    // A track's overall verdict fills a moment with no reading, but never as referee or keeper: there is
    // one of each per team at a moment, and the moment's decision has already chosen who.
    const unique = whole?.role === "referee" || whole?.role === "goalkeeper";
    const info = moment ?? (teamAt && unique ? undefined : whole);
    if (info) frameTeams.set(o.track_id, info);
  }
  // Spec 600: the owner's pitch outline, carried with the camera; without one, the far-edge rule.
  const outline = camera ? boundaryAt(camera, boundaries, automaticBoundaries, now) ?? outlineAt(camera, marks, now) : null;
  const halfway = camera ? halfwayAt(camera, now) : null;
  // Spec 1480: both penalty boxes wherever anything places the pitch, as you shaped them where you have.
  const toPitch = camera && size ? unitPitchAt(camera, marks, now) : null;
  const boxes = toPitch ? boxLines(toPitch, quadsAt(defaultQuads(size!, marksBox(marks)), shapes, now)) : [];
  const visible = everyone ? here : outline
    ? here.filter(o => o.track_id === selected || insidePitch(feet(o), outline, footMargin(o)))
    : inPlay(here, frameTeams, selected);
  // Draw the selected person last so their highlight sits on top.
  const ordered = [...visible].sort((a, b) => Number(a.track_id === selected) - Number(b.track_id === selected));
  const people = ordered.map(row => { const info = frameTeams.get(row.track_id); return { row, info, colour: colourFor(info) }; });
  const seen = showBall && ball?.length ? ballAt(ball, now) : null;
  const guess = showBall && showGuess && !seen ? guessAt(fill, ball ?? [], now, w / h, outOfPlay) : null;
  return { w, h, outline, halfway, boxes, people, ball: seen, guess };
}

/** Spec 980: the call at the playhead (and the club's tag under it) and, with the graphics switched on
 *  and no editor open, its scene on the players as they are now. Spec 1070: the analysed video
 *  download asks this same function for each frame it records. */
export function callSceneAt(live: Live | undefined, { index, ball, w, h, hidden = false }: { index: ObservationIndex; ball?: BallPoint[]; w: number; h: number; hidden?: boolean }, now: number): { calls: Calls | null; scene: Scene | null } {
  const calls = live ? liveAt(live, now) : null;
  const called = calls?.app?.tag;
  const scene = live?.graphics && called && !hidden ? sceneAt({ tag: called, now, w, h, people: boxesAt(index, now), ball: ball?.length ? ballAt(ball, now) : null,
    toImage: live.source && live.size ? () => pitchToImage(live.source!, now, live.size!) : undefined }) : null;
  return { calls, scene };
}

/** Playhead time for every painted video frame while playing (timeupdate fires only about four times a second). */
export function useFrameTime(videoRef: RefObject<HTMLVideoElement | null>, at: number, shift = 0) {
  const [frame, setFrame] = useState<number | null>(null);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    type FrameVideo = HTMLVideoElement & { requestVideoFrameCallback?: (cb: (now: number, meta: { mediaTime: number }) => void) => number; cancelVideoFrameCallback?: (id: number) => void };
    const v = video as FrameVideo;
    let handle = 0, stopped = true;
    const tick = (time: number) => { if (stopped) return; setFrame(time); schedule(); };
    const schedule = () => {
      if (v.requestVideoFrameCallback) handle = v.requestVideoFrameCallback((_, meta) => tick(meta.mediaTime));
      else handle = requestAnimationFrame(() => tick(v.currentTime));
    };
    const start = () => { if (!stopped) return; stopped = false; schedule(); };
    const stop = () => { stopped = true; if (v.cancelVideoFrameCallback) v.cancelVideoFrameCallback(handle); else cancelAnimationFrame(handle); setFrame(null); };
    v.addEventListener("play", start); v.addEventListener("pause", stop); v.addEventListener("ended", stop);
    return () => { v.removeEventListener("play", start); v.removeEventListener("pause", stop); v.removeEventListener("ended", stop); stop(); };
  }, [videoRef]);
  return frame === null ? at : frame - shift;
}

type Props = {
  src: string; videoRef: RefObject<HTMLVideoElement | null>; at: number; onTime: (at: number) => void;
  /** Spec 1850: off where the page has its own playback bar. */
  controls?: boolean;
  assignments?: Assignments; teams: Map<number, Assignment>; selected: number | null; onSelect: (track: number) => void; showBoxes: boolean;
  dense?: DenseTracks; everyone?: boolean;
  /** How the camera moved between looks, for the rings to move with it (ringCarry.ts). */
  carry?: Carry;
  /** Team at a moment (spec 660: the kit can change on one tracklet when the tracker swaps people). */
  teamAt?: (track: number, time: number) => Assignment | undefined;
  ball?: BallPoint[]; showBall?: boolean; fill?: BallFill; showGuess?: boolean;
  /** Spec 1250: a whole-pitch Veo run's whole-pitch sightings in the follow-cam's gaps. */
  whole?: { sightings: WholeSighting[]; sfps: number };
  markLandmarks?: Landmark[]; onMarkLandmarks?: (points: Landmark[]) => void;
  boundaries?: Boundary[]; automaticBoundaries?: Boundary[]; boundaryEditing?:Corners|null; onBoundaryEditing?:(p:Corners)=>void; boundarySelected?:number; onBoundarySelect?:(n:number)=>void;
  camera?: Camera; marks?: PitchKeyframe[]; size?: PitchSize; showOutline?: boolean; marking?: Corners | null; onMarking?: (corners: Corners) => void;
  /** The pitch line editor (pitchLines.ts): the five lines drawn over the full-size picture, at the playhead. */
  lines?: { ground: Ground; state: EditState; onChange: (next: EditState) => void; box?: BoxShare } | null;
  /** Spec 1480: the penalty boxes you shaped, and the box editor when it is open. */
  shapes?: BoxShape[]; boxEdit?: BoxEdit | null;
  /** Spec 980: the app's call at the playhead (and the club's tag under it), and its graphic when switched on. */
  live?: Live;
  /** App spec 1280 (revision 2): the library plays a whole match as one video made of the runs'
   *  follow-cams; this run's run time 0 is at video time `shift`. Every time in and out is run time. */
  shift?: number;
  /** The App and Veo pills and the Lab's strap (the library shows its own score bug and strap). */
  callouts?: boolean;
  /** Spec 1470: our players' numbers at a moment, by follow-cam person; drawn with "Show people" off too. */
  numbers?: { at: (now: number) => { tags: Map<number, TagSeen>; asked: number | null }; shirts: boolean };
};

export function LabVideo({ src, videoRef, at, onTime, assignments, teams, selected, onSelect, showBoxes, dense, carry, everyone = false, teamAt, ball, showBall = true, fill, showGuess = false, whole, camera, marks = [], size, showOutline = true, marking = null, onMarking, markLandmarks, onMarkLandmarks, boundaries=[], automaticBoundaries=[], boundaryEditing=null, onBoundaryEditing, boundarySelected=0, onBoundarySelect, lines = null, shapes = [], boxEdit = null, live, shift = 0, callouts = true, numbers, controls = true }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const index = useMemo(() => indexObservations(mergeDense(assignments?.observations ?? [], dense), carry), [assignments, dense, carry]);
  const now = useFrameTime(videoRef, at, shift);
  const w = assignments?.image_width ?? 1920, h = assignments?.image_height ?? 1080;
  // Spec 1140: the Lab's own out-of-play reading (never Hudl's or Veo's) keeps guesses off stoppages.
  const outOfPlay = useMemo<OutOfPlay>(() => (live?.analytics ?? []).filter(t => t.type === "ball_out_of_play").map(t => [t.time_s, t.end_s]), [live?.analytics]);
  const { outline, halfway, boxes = [], people: ordered, ball: shownNow, guess: guessed } = overlayAt({ w, h, index, teams, teamAt, selected, showBoxes: showBoxes && !!assignments, everyone, ball, showBall, fill, showGuess, outOfPlay, camera, marks, boundaries, automaticBoundaries, size, shapes }, now);
  // Spec 1250: where the follow-cam has no ball, the whole pitch's sighting (in the picture, or off it:
  // a marker at the edge pointing towards it). A sighting beats a guess.
  // A ball the Lab only carries at a player's feet (spec 1080) is a guess, and gives way to a sighting.
  const sighting = showBall ? wholeNow(ball ?? [], whole, now) : null;
  const ballNow = sighting ? null : shownNow;
  const guess = sighting ? null : guessed;
  const edge = sighting && !sighting.inFrame ? edgeToward(sighting.u, sighting.v, w, h) : null;
  const tagged = numbers && !lines && !boxEdit && !marking && !boundaryEditing ? numbers.at(now) : null, tags = tagged ? boxesAt(index, now).filter(o => tagged.tags.has(o.track_id) || o.track_id === tagged.asked) : [];
  const glows = Object.entries(TEAM_COLOUR);
  // While the corner or outline editor is open the picture shrinks to leave a margin for corners off it.
  // The line editor keeps it at full size (owner, 3 December 2026: shrunk, the pitch was too small to place),
  // with nothing laid over it but the lines: no browser controls along the bottom, no call pills or graphic.
  // Any editor hides the saved pitch.
  const shrunk = !!(marking || boundaryEditing), editing = shrunk || !!lines;
  // The box editor keeps the pitch on show behind it. The line editor draws both boxes at one size, but
  // an end you shaped (spec 1480) stays as you shaped it.
  const shaped = lines ? SIDES.filter(side => shapes.some(s => s.quads[side])) : [];
  const kept = shaped.length && camera && size ? unitPitchAt(camera, marks, now) : null, keptQuads = kept && quadsAt(defaultQuads(size!, marksBox(marks)), shapes, now);
  const boxesNow = kept && keptQuads ? shaped.flatMap(side => boxSides(kept, keptQuads[side])) : editing || boxEdit ? [] : boxes;
  // Spec 980: the call at the playhead, and (switched on, no editor open) its graphic on the players as they are now.
  const { calls, scene } = callSceneAt(live, { index, ball, w, h, hidden: editing || !!boxEdit }, now);
  return <div className="@container relative overflow-hidden rounded-xl bg-black">
    <div className="relative transition-transform" style={shrunk ? { transform: `scale(${1 - 2 * PAD})` } : undefined}>
    <video ref={videoRef} onTimeUpdate={e => onTime(e.currentTarget.currentTime - shift)} onSeeked={e => onTime(e.currentTarget.currentTime - shift)} className="aspect-video w-full" controls={controls && !lines && !boxEdit} playsInline preload="metadata" src={src} aria-label="Match video" />
    {((showBoxes && assignments) || ballNow || guess || sighting || tags.length > 0 || (showOutline && !!(outline || boxesNow.length)) || boxesNow.length > 0) && <svg className="pointer-events-none absolute inset-x-0 top-0 aspect-video w-full" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid meet" aria-label="People on screen">
      <defs>{glows.map(([key, colour]) => <linearGradient key={key} id={`lab-glow-${key}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={colour} stopOpacity="0" /><stop offset="0.55" stopColor={colour} stopOpacity="0.22" /><stop offset="1" stopColor={colour} stopOpacity="0.55" />
      </linearGradient>)}</defs>
      {outline && showOutline && !editing && <polygon points={outline.map(([x, y]) => `${x * w},${y * h}`).join(" ")} fill="#22c55e" fillOpacity={0.05} stroke="white" strokeOpacity={0.7} strokeWidth={h / 400} strokeDasharray={`${h / 60} ${h / 90}`} aria-label="Pitch outline" />}
      {halfway && showOutline && !editing && <polyline points={halfway.map(([x, y]) => `${x * w},${y * h}`).join(" ")} fill="none" stroke="#f59e0b" strokeOpacity={0.85} strokeWidth={h / 350} strokeDasharray={`${h / 50} ${h / 80}`} aria-label="Halfway line" />}
      {(showOutline || !!lines) && boxesNow.map((line, n) => <polyline key={n} points={line.map(([x, y]) => `${x * w},${y * h}`).join(" ")} fill="none" stroke="white" strokeOpacity={0.7} strokeWidth={h / 400} strokeDasharray={`${h / 60} ${h / 90}`} aria-label="Penalty box line" />)}
      {ordered.map(({ row, info, colour }) => {
        const [x1, y1, x2, y2] = row.image_box!;
        const key = glows.find(([, c]) => c === colour)?.[0] ?? "none";
        const focus = row.track_id === selected || row.track_id === hover;
        const yours = info?.source === "you";
        const ring = footRing(row.image_box!, w, h);
        const bw = (x2 - x1) * w, bh = (y2 - y1) * h;
        const label = pillLabel(info).toUpperCase();
        const fs = h / 52, pw = label.length * fs * 0.62 + fs * 2.4, ph = fs * 1.7, py = ring.cy + ring.ry + h / 120;
        return <g key={row.track_id} className="pointer-events-auto cursor-pointer" role="button" aria-label={`Person ${row.track_id}: ${shortLabel(info)}`}
          onClick={e => { e.stopPropagation(); onSelect(row.track_id); }} onMouseEnter={() => setHover(row.track_id)} onMouseLeave={() => setHover(null)}>
          <rect x={ring.cx - bw * 0.75} y={y1 * h - bh * 0.1} width={bw * 1.5} height={bh * 1.1 + ring.ry} fill="transparent" pointerEvents="all" />
          {focus && <rect x={ring.cx - bw * 0.7} y={y1 * h - bh * 0.05} width={bw * 1.4} height={bh * 1.05} rx={bw * 0.25} fill={`url(#lab-glow-${key})`} />}
          <ellipse cx={ring.cx} cy={ring.cy} rx={ring.rx} ry={ring.ry} fill="none" stroke="black" strokeOpacity={0.35} strokeWidth={h / 260 + h / 400} />
          <ellipse cx={ring.cx} cy={ring.cy} rx={ring.rx} ry={ring.ry} fill={colour} fillOpacity={focus ? 0.22 : yours ? 0.12 : 0} stroke={colour} strokeOpacity={yours || focus ? 1 : info?.source === "kit" ? 0.9 : 0.7} strokeWidth={focus ? h / 230 : yours ? h / 300 : info?.source === "kit" ? h / 340 : h / 420} />
          {focus && <g>
            <rect x={ring.cx - pw / 2} y={py} width={pw} height={ph} rx={ph / 2} fill="#0b1220" fillOpacity={0.88} stroke={colour} strokeOpacity={0.6} strokeWidth={h / 900} />
            <circle cx={ring.cx - pw / 2 + fs * 0.95} cy={py + ph / 2} r={fs * 0.32} fill={colour} />
            <text x={ring.cx + fs * 0.55} y={py + ph / 2} dominantBaseline="central" textAnchor="middle" fill="white" fontSize={fs} fontWeight={700} letterSpacing={fs * 0.06}>{label}</text>
          </g>}
        </g>;
      })}
      {tags.map(o => { const [x1, y1, x2, y2] = o.image_box!, r = h / 45, x = (x1 + x2) / 2 * w, tag = tagged!.tags.get(o.track_id);
        return <g key={o.track_id}>
          {o.track_id === tagged!.asked && <ellipse cx={x} cy={y2 * h} rx={r * 1.8} ry={r * 0.6} fill="none" stroke="var(--color-pin)" strokeWidth={r * 0.2} role="img" aria-label="The player asked about" />}
          {tag && <NumberTag tag={tag} shirts={numbers!.shirts} x={x} head={y1 * h} foot={y2 * h} r={r} at={now} />}
        </g>; })}
      {guess && <g aria-label="Guessed ball" role="img">
        <circle cx={guess.x * w} cy={guess.y * h} r={Math.max(guess.spread * w, h / 70)} fill="none" stroke="black" strokeOpacity={0.4} strokeWidth={h / 300} strokeDasharray={`${h / 90} ${h / 120}`} />
        <circle cx={guess.x * w} cy={guess.y * h} r={Math.max(guess.spread * w, h / 70)} fill="none" stroke="#fde047" strokeOpacity={0.8} strokeWidth={h / 450} strokeDasharray={`${h / 90} ${h / 120}`} />
      </g>}
      {sighting?.inFrame && <g aria-label="Ball seen on the whole pitch" role="img">
        <circle cx={sighting.u * w} cy={sighting.v * h} r={h / 80} fill="none" stroke="black" strokeOpacity={0.4} strokeWidth={h / 250} />
        <circle cx={sighting.u * w} cy={sighting.v * h} r={h / 80} fill="#fde047" fillOpacity={0.1} stroke="#fde047" strokeWidth={h / 360} strokeDasharray={`${h / 120} ${h / 200}`} />
      </g>}
      {edge && <g aria-label="Ball off the picture: seen on the whole pitch" role="img">
        <circle cx={edge.x} cy={edge.y} r={h / 70} fill="#0b1220" fillOpacity={0.75} stroke="#fde047" strokeWidth={h / 360} strokeDasharray={`${h / 120} ${h / 200}`} />
        <polygon points={edge.arrow.map(([x, y]) => `${x},${y}`).join(" ")} fill="#fde047" />
        <text x={edge.label[0]} y={edge.label[1]} textAnchor={edge.anchor} dominantBaseline="central" fill="white" stroke="#0b1220" strokeWidth={h / 500} paintOrder="stroke" fontSize={h / 50} fontWeight={600}>Seen on whole pitch</text>
      </g>}
      {ballNow && <g aria-label="Ball" role="img">
        <circle cx={ballNow.x * w} cy={ballNow.y * h} r={Math.max(ballNow.r * w * 1.7, h / 80)} fill="none" stroke="black" strokeOpacity={0.4} strokeWidth={h / 250} />
        <circle cx={ballNow.x * w} cy={ballNow.y * h} r={Math.max(ballNow.r * w * 1.7, h / 80)} fill="#fde047" fillOpacity={0.15} stroke="#fde047" strokeWidth={h / 360} />
      </g>}
    </svg>}
    {scene && calls?.app && <AnalyticsGraphic scene={scene} call={calls.app} w={w} h={h} now={now} />}
    </div>
    {!lines && !boxEdit && callouts && <LiveCallouts calls={calls} scene={scene} />}
    {boundaryEditing && onBoundaryEditing && <BoundaryLayer points={boundaryEditing} onChange={onBoundaryEditing} selected={boundarySelected} onSelect={onBoundarySelect ?? (()=>undefined)} />}
    {marking && onMarking && <MarkLayer corners={marking} onChange={onMarking} landmarks={markLandmarks} onLandmarks={onMarkLandmarks} />}
    {lines && <PitchLineLayer ground={lines.ground} pose={panoramaMatrixAt(lines.ground.data, now)} state={lines.state} onChange={lines.onChange} box={lines.box} shaped={shaped} />}
    {boxEdit?.open && boxEdit.toPitch && <BoxEditLayer toPitch={boxEdit.toPitch} quads={boxEdit.quads} onChange={boxEdit.change} />}
  </div>;
}

/** Spec 1250: a marker at the picture's edge (pixels) on the line from the middle towards a point
 * off the picture (fractions), an arrow pointing out at it, and where its label goes, inside. */
export function edgeToward(u: number, v: number, w: number, h: number) {
  const m = h / 30, dx = (u - 0.5) * w, dy = (v - 0.5) * h;
  const k = Math.min(dx ? (w / 2 - m) / Math.abs(dx) : Infinity, dy ? (h / 2 - m) / Math.abs(dy) : Infinity);
  const x = w / 2 + dx * k, y = h / 2 + dy * k, n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n, a = h / 40;
  const tip: [number, number] = [x + ux * a * 1.6, y + uy * a * 1.6];
  const arrow: [number, number][] = [tip, [x + ux * a * 0.6 - uy * a * 0.6, y + uy * a * 0.6 + ux * a * 0.6], [x + ux * a * 0.6 + uy * a * 0.6, y + uy * a * 0.6 - ux * a * 0.6]];
  const label: [number, number] = [x - ux * a * 2.2, y - uy * a * 2.2 + (Math.abs(uy) > 0.7 ? -Math.sign(uy) * a : 0)];
  return { x, y, arrow, label, anchor: (ux > 0.3 ? "end" : ux < -0.3 ? "start" : "middle") as "end" | "start" | "middle" };
}
