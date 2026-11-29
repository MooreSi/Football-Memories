import type { RefObject } from "react";
import { colourFor, useFrameTime } from "./LabVideo";
import type { Assignment } from "./labTypes";
import { viewPointsAt, type PitchPerson, type VeoGeometry } from "./veoPitch";

type Props = {
  src: string; videoRef: RefObject<HTMLVideoElement | null>; at: number; onTime: (t: number) => void;
  view: VeoGeometry["view"]; people: PitchPerson[];
  infoAt: (id: number, time: number) => { info?: Assignment; basis: "follow" | "earlier" | "kit" | null };
  followOf: (id: number, time: number) => number | null;
  selected: number | null; onSelect: (follow: number) => void;
  /** App spec 910: the pitch lines to draw (view pixels): your corrected pitch's, else Veo's. */
  lines?: number[][][];
  /** Your accepted boundary and halfway line on the view (view pixels), when you accepted one. */
  boundary?: number[][] | null; halfway?: number[][] | null;
};

/** Spec 880: the whole-pitch view (both panorama lenses unwrapped, the same frames as the
 * follow-cam) with Veo's pitch lines and a marker for everyone on the pitch, in the pitch map's
 * colours. A marker's team is the follow-cam decision it is linked to, else a fainter guess. */
export function WholePitchVideo({ src, videoRef, at, onTime, view, people, infoAt, followOf, selected, onSelect, lines = view.pitch_lines, boundary, halfway }: Props) {
  const now = useFrameTime(videoRef, at);
  const points = viewPointsAt(people, now).map(p => ({ ...p, ...infoAt(p.id, now), follow: followOf(p.id, now) })).filter(p => p.info?.role !== "other");
  const r = view.width / 260;
  return <div className="relative overflow-hidden rounded-xl bg-black">
    <video ref={videoRef} src={src} className="block w-full" controls playsInline preload="metadata" onTimeUpdate={e => onTime(e.currentTarget.currentTime)} />
    <svg viewBox={`0 0 ${view.width} ${view.height}`} className="pointer-events-none absolute inset-0 h-full w-full" role="img" aria-label={`Whole pitch: ${points.length} people`}>
      {lines.map((line, i) => <polyline key={i} points={line.map(([x, y]) => `${x},${y}`).join(" ")} fill="none" stroke="white" strokeOpacity={0.55} strokeWidth={view.width / 1400} />)}
      {boundary && boundary.length >= 3 && <polygon points={boundary.map(([x, y]) => `${x},${y}`).join(" ")} fill="#22c55e" fillOpacity={0.06} stroke="#22c55e" strokeOpacity={0.8} strokeWidth={view.width / 1400} aria-label="Your pitch boundary" />}
      {halfway && halfway.length >= 2 && <polyline points={halfway.map(([x, y]) => `${x},${y}`).join(" ")} fill="none" stroke="#f59e0b" strokeWidth={view.width / 1400} strokeDasharray={`${view.width / 300} ${view.width / 500}`} aria-label="Your halfway line" />}
      {points.map(p => {
        const picked = p.follow !== null && p.follow === selected, faint = p.basis === "kit" || p.basis === "earlier";
        return <g key={p.id} opacity={faint ? 0.55 : 1} style={{ pointerEvents: p.follow !== null ? "auto" : "none", cursor: p.follow !== null ? "pointer" : "default" }}
          onClick={() => { if (p.follow !== null) onSelect(p.follow); }}>
          {picked && <circle cx={p.x} cy={p.y - r} r={r * 2.2} fill="white" fillOpacity={0.25} />}
          <circle cx={p.x} cy={p.y - r} r={r} fill={colourFor(p.info)} stroke={picked ? "white" : "#0b1220"} strokeWidth={r * 0.3} />
        </g>;
      })}
    </svg>
  </div>;
}
