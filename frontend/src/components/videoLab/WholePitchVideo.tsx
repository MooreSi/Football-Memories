import type { PitchBasis } from "./officials";
import { useRef, type RefObject } from "react";
import { colourFor, useFrameTime } from "./LabVideo";
import type { Assignment, Observation } from "./labTypes";
import { viewPointsAt, type PitchPerson, type VeoGeometry } from "./veoPitch";
import { closeUp, headInView, NumberTag } from "./NumberTag";
import type { TagSeen } from "./squadNumbers";
import { sceneAt } from "./analyticsGraphic";
import { AnalyticsGraphic, LivePillBar, LiveStrap, liveAt, type Live } from "./LiveAnalytics";

type Props = {
  src: string; videoRef: RefObject<HTMLVideoElement | null>; at: number; onTime: (t: number) => void;
  view: VeoGeometry["view"]; people: PitchPerson[];
  infoAt: (id: number, time: number) => { info?: Assignment; basis: PitchBasis };
  followOf: (id: number, time: number) => number | null;
  selected: number | null; onSelect: (follow: number) => void;
  /** App spec 910: the pitch lines to draw (view pixels): your corrected pitch's, else Veo's. */
  lines?: number[][][];
  /** Your accepted boundary and halfway line on the view (view pixels), when you accepted one. */
  boundary?: number[][] | null; halfway?: number[][] | null;
  /** Spec 980: the app's call at the playhead and the club's tag under it; the strap when graphics are on. */
  live?: Live;
  /** Spec 1850: off where the page has its own playback bar. */
  controls?: boolean;
  /** Spec 1250: the ball at a moment in view pixels (`whole`: only the whole pitch saw it), or null. */
  ballAt?: (now: number) => { x: number; y: number; whole: boolean } | null;
  /** Spec 1470: our players' numbers by pitch track; `asked` is ringed, and `zoom` fills the picture with them. */
  numbers?: { tagOf: (id: number, now: number) => TagSeen | null; shirts: boolean; asked: number | null; zoom: boolean; onPick: (id: number, now: number) => void };
};

/** Spec 880: the whole-pitch view (both panorama lenses unwrapped, the same frames as the
 * follow-cam) with Veo's pitch lines and a marker for everyone on the pitch, in the pitch map's
 * colours. A marker's team is the follow-cam decision it is linked to, else a fainter guess. */
export function WholePitchVideo({ src, videoRef, at, onTime, view, people, infoAt, followOf, selected, onSelect, lines = view.pitch_lines, boundary, halfway, live, ballAt, numbers, controls = true }: Props) {
  const now = useFrameTime(videoRef, at);
  const points = viewPointsAt(people, now).map(p => ({ ...p, ...infoAt(p.id, now), follow: followOf(p.id, now), tag: numbers?.tagOf(p.id, now) ?? null })).filter(p => p.info?.role !== "other" || p.tag);
  const ball = ballAt?.(now) ?? null;
  // Close up on the one asked about, held where they were last seen if the tracker misses them for a moment.
  const focus = useRef<{ id: number; x: number; y: number } | null>(null);
  const asked = numbers?.asked ?? null, target = points.find(p => p.id === asked);
  if (target) focus.current = { id: target.id, x: target.x, y: target.y };
  const near = numbers?.zoom && focus.current?.id === asked ? closeUp(view, focus.current) : null;
  const r = (near?.across ?? view.width) / 260, tagR = near ? near.across / 50 : view.width / 80;
  // The film and its overlay are both enlarged about the player, so they stay in step.
  const place = near ? { position: "absolute" as const, inset: "auto", width: `${view.width / near.across * 100}%`, maxWidth: "none", height: "auto", aspectRatio: `${view.width} / ${view.height}`, left: `${-near.left / near.across * 100}%`, top: `${-near.top / near.across * 200}%` } : undefined;
  // Spec 980: the call's graphic on the whole pitch. The tags name follow-cam players, so each marker
  // linked to one stands in as that player: a box over its feet, about as tall as a player here.
  const calls = live ? liveAt(live, now) : null;
  const standIns: Observation[] = points.filter(p => p.follow !== null).map(p => ({ track_id: p.follow!, time_s: now, team_id: null, role: "player",
    image_box: [(p.x - r * 0.8) / view.width, (p.y - r * 3.4) / view.height, (p.x + r * 0.8) / view.width, p.y / view.height] }));
  const scene = live?.graphics && calls?.app?.tag ? sceneAt({ tag: calls.app.tag, now, w: view.width, h: view.height, people: standIns, ball: null }) : null;
  // The picture is too short to carry the pills (they hid half of it), so they sit in a bar above it.
  return <div className="@container overflow-hidden rounded-xl bg-black">
    <LivePillBar calls={calls} />
    <div className="relative overflow-hidden" style={near ? { aspectRatio: "16 / 8" } : undefined}>
    <video ref={videoRef} src={src} style={place} className="block w-full" controls={controls && !near} playsInline preload="metadata" onTimeUpdate={e => onTime(e.currentTarget.currentTime)} />
    <svg viewBox={`0 0 ${view.width} ${view.height}`} style={place} className="pointer-events-none absolute inset-0 h-full w-full" role="img" aria-label={`Whole pitch: ${points.length} people`}>
      {lines.map((line, i) => <polyline key={i} points={line.map(([x, y]) => `${x},${y}`).join(" ")} fill="none" stroke="white" strokeOpacity={0.55} strokeWidth={view.width / 1400} />)}
      {boundary && boundary.length >= 3 && <polygon points={boundary.map(([x, y]) => `${x},${y}`).join(" ")} fill="#22c55e" fillOpacity={0.06} stroke="#22c55e" strokeOpacity={0.8} strokeWidth={view.width / 1400} aria-label="Your pitch boundary" />}
      {halfway && halfway.length >= 2 && <polyline points={halfway.map(([x, y]) => `${x},${y}`).join(" ")} fill="none" stroke="#f59e0b" strokeWidth={view.width / 1400} strokeDasharray={`${view.width / 300} ${view.width / 500}`} aria-label="Your halfway line" />}
      {points.map(p => {
        const picked = p.follow !== null && p.follow === selected, faint = p.basis === "kit" || p.basis === "earlier";
        const reach = p.follow !== null || !!p.tag;
        return <g key={p.id} opacity={faint ? 0.55 : 1} style={{ pointerEvents: reach ? "auto" : "none", cursor: reach ? "pointer" : "default" }}
          onClick={() => { if (p.follow !== null) onSelect(p.follow); numbers?.onPick(p.id, now); }}>
          {picked && <circle cx={p.x} cy={p.y - r} r={r * 2.2} fill="white" fillOpacity={0.25} />}
          <circle cx={p.x} cy={p.y - r} r={r} fill={colourFor(p.info)} stroke={picked ? "white" : "#0b1220"} strokeWidth={r * 0.3} />
        </g>;
      })}
      {numbers && [...points].sort((a, b) => Number(a.id === asked) - Number(b.id === asked)).map(p => {
        const head = headInView(view, p.y);
        // Close up, nobody else's tag may cover the one asked about.
        const inTheWay = near && target && p.id !== asked && Math.abs(p.x - target.x) < tagR * 3 && Math.abs(head - tagR * 1.7 - (target.y + headInView(view, target.y)) / 2) < tagR + (target.y - headInView(view, target.y)) / 2;
        return !inTheWay && (p.tag || p.id === asked) && <g key={p.id} style={{ pointerEvents: "auto", cursor: "pointer" }} onClick={() => { if (p.follow !== null) onSelect(p.follow); numbers.onPick(p.id, now); }}>
          <rect x={p.x - tagR} y={head} width={2 * tagR} height={p.y - head} fill="transparent" />
          {p.id === asked && <ellipse cx={p.x} cy={p.y} rx={tagR * 1.8} ry={tagR * 0.6} fill="none" stroke="var(--color-pin)" strokeWidth={tagR * 0.18} aria-label="The player asked about" role="img" />}
          {p.tag && <NumberTag tag={p.tag} shirts={numbers.shirts} x={p.x} head={head} foot={p.y} r={tagR} at={now} />}
        </g>;
      })}
      {ball && <g aria-label={ball.whole ? "Ball seen on the whole pitch" : "Ball"} role="img">
        <circle cx={ball.x} cy={ball.y} r={r * 0.9} fill="none" stroke="black" strokeOpacity={0.45} strokeWidth={r * 0.45} />
        <circle cx={ball.x} cy={ball.y} r={r * 0.9} fill="#fde047" fillOpacity={0.2} stroke="#fde047" strokeWidth={r * 0.28} strokeDasharray={ball.whole ? `${r * 0.5} ${r * 0.3}` : undefined} />
      </g>}
    </svg>
    {scene && calls?.app && !near && <AnalyticsGraphic scene={scene} call={calls.app} w={view.width} h={view.height} now={now} fill />}
    <LiveStrap calls={calls} scene={scene} top />
    </div>
  </div>;
}
