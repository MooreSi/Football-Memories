import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "../ui/Button";
import { useFrameTime } from "./LabVideo";
import type { TagSeen } from "./squadNumbers";
import { useJobFile, useLabBase } from "./useLabData";
import { isPitchTracks, isVeoGeometry, pitchPeople, viewPointsAt, type VeoGeometry } from "./veoPitch";

type Props = {
  jobId: string; seek: { t: number; play: boolean; n: number }; shirts: boolean;
  tagAt: (jobId: string, track: number, t: number) => TagSeen | null;
  asked: { track: number; time_s: number } | null; onPick: (track: number, time_s: number) => void;
};
/** How much of the whole-pitch picture a close-up shows across, in its pixels: shirts are readable. */
const CLOSE = 760;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

const CHILD_M = 1.55;
/** How tall somebody standing at this row of the picture is in it, in its pixels (as the worker crops). */
export function heightInView(view: VeoGeometry["view"], foot: number): number {
  if (!view.camera_m || view.focal === undefined || view.phi0 === undefined) return 70;
  const above = -view.camera_m[1], down = foot / view.focal + view.phi0;
  if (above <= CHILD_M || down <= 0.01) return 70;
  return foot - view.focal * (Math.atan2(above - CHILD_M, above / Math.tan(down)) - view.phi0);
}

/** App spec 1470: the whole pitch with our players' tags, or close up on the one being asked about. */
export function SquadFilm({ jobId, seek, tagAt, shirts, asked, onPick }: Props) {
  const base = useLabBase(), video = useRef<HTMLVideoElement>(null), [at, setAt] = useState(0), [playing, setPlaying] = useState(false), [close, setClose] = useState(true), [length, setLength] = useState(0);
  const file = useJobFile(jobId, "pitch_tracks.json", true, isPitchTracks), geometry = useJobFile(jobId, "veo_geometry.json", true, isVeoGeometry);
  const people = useMemo(() => file.data ? pitchPeople(file.data) : [], [file.data]);
  const now = useFrameTime(video, at), stop = useRef<number | null>(null), focus = useRef<{ x: number; y: number } | null>(null);
  /** Where to look at the one asked about: the nearest moment to the question they are tracked at. */
  const rest = (a: { track: number; time_s: number }) => {
    const seen = people.find(p => p.id === a.track)?.samples ?? [];
    return seen.length ? seen.reduce((near, s) => Math.abs(s.t - a.time_s) < Math.abs(near.t - a.time_s) ? s : near).t : a.time_s;
  };
  const goTo = (t: number) => { if (video.current) video.current.currentTime = t; setAt(t); };
  const wanted = useRef(seek);
  useEffect(() => {
    wanted.current = seek;
    // Played to the moment asked about, and held there to answer.
    stop.current = asked && seek.play && asked.time_s > seek.t && asked.time_s - seek.t < 10 ? rest(asked) : null;
    goTo(asked && !seek.play && asked.time_s === seek.t ? rest(asked) : seek.t);
    if (seek.play) void video.current?.play()?.catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seek.n, jobId]);
  useEffect(() => { if (stop.current !== null && now >= stop.current) { stop.current = null; video.current?.pause(); } }, [now]);
  const askedKey = asked ? `${jobId}:${asked.track}:${asked.time_s}` : "";
  useEffect(() => { focus.current = null; if (asked && !playing) goTo(rest(asked)); // the film waits at the question
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [askedKey, people]);

  const view = geometry.data?.view;
  if (file.isError || geometry.isError) return <p role="alert" className="text-sm text-warn">This part's film could not be loaded.</p>;
  if (!view || !file.data) return <p className="text-sm text-fg-muted">Loading the film…</p>;
  // The one asked about is drawn last, over anybody they overlap.
  const points = viewPointsAt(people, now).sort((a, b) => Number(a.id === asked?.track) - Number(b.id === asked?.track)), tagged = points.map(p => ({ ...p, tag: tagAt(jobId, p.id, now) })), numbered = tagged.filter(p => p.tag);
  const target = asked && points.find(p => p.id === asked.track);
  if (target) focus.current = { x: target.x, y: target.y };
  const near = close && asked && focus.current ? focus.current : null, across = near ? CLOSE : view.width, r = across / (near ? 38 : 80);
  const place = near ? { width: `${view.width / across * 100}%`, left: "50%", top: "62%", transform: `translate(${-near.x / view.width * 100}%, ${-near.y / view.height * 100}%)` } : { width: "100%", left: 0, top: 0 };
  return <div className="space-y-1">
    <div className="relative overflow-hidden rounded-xl bg-black" style={{ aspectRatio: near ? "16 / 8" : `${view.width} / ${view.height}` }}>
      <div className="absolute" style={place}>
        <video ref={video} aria-label="Whole pitch film" src={`${base}/jobs/${jobId}/files/panorama_view.mp4`} className="block w-full" playsInline muted preload="auto"
          onLoadedMetadata={e => { setLength(e.currentTarget.duration || 0); goTo(asked && !wanted.current.play ? rest(asked) : wanted.current.t); if (wanted.current.play) void e.currentTarget.play()?.catch(() => undefined); }}
          onTimeUpdate={e => setAt(e.currentTarget.currentTime)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
        <svg viewBox={`0 0 ${view.width} ${view.height}`} className="absolute inset-0 h-full w-full" role="img" aria-label={`Whole pitch: ${numbered.length} numbered players`}>
          {tagged.map(p => {
            const mine = asked?.track === p.id, tag = p.tag, tall = heightInView(view, p.y), y = Math.max(r * 1.2, p.y - tall - r * 1.3);
            return <g key={p.id} className="cursor-pointer" onClick={() => onPick(p.id, now)}>
              <rect x={p.x - 2 * r} y={y - 1.5 * r} width={4 * r} height={p.y - y + 2 * r} fill="transparent" />
              {mine && <ellipse cx={p.x} cy={p.y} rx={r * 1.8} ry={r * 0.6} fill="none" stroke="var(--color-pin)" strokeWidth={r * 0.18} />}
              {tag && <g role="img" aria-label={`${shirts ? shirtOf(tag.player) : tag.tag}, ${tag.sure ? "sure" : "not sure"}`}>
                <circle cx={p.x} cy={y} r={r} fill={tag.sure ? "var(--color-accent)" : "var(--color-ink-950)"} fillOpacity={tag.sure ? 1 : 0.75} stroke={tag.sure ? "var(--color-ink-950)" : "var(--color-pin)"} strokeWidth={r * 0.16} strokeDasharray={tag.sure ? undefined : `${r * 0.4} ${r * 0.25}`} />
                <text x={p.x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={r * 1.15} fontWeight={700} fill={tag.sure ? "var(--color-ink-950)" : "white"}>{shirts ? shirtOf(tag.player) : tag.tag}</text>
              </g>}
            </g>;
          })}
        </svg>
      </div>
    </div>
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <Button className="px-2 py-1 text-xs" onClick={() => { stop.current = null; if (playing) video.current?.pause(); else void video.current?.play()?.catch(() => undefined); }}>{playing ? "Pause" : "Play"}</Button>
      <Button className="px-2 py-1 text-xs" aria-label="Back 5 seconds" onClick={() => goTo(Math.max(0, now - 5))}>-5 s</Button><Button className="px-2 py-1 text-xs" aria-label="Forward 5 seconds" onClick={() => goTo(now + 5)}>+5 s</Button>
      <input type="range" aria-label="Film position" className="min-w-24 flex-1 accent-accent" min={0} max={length || 1} step={0.1} value={Math.min(now, length || 1)} onChange={e => goTo(Number(e.target.value))} /><span className="tabular-nums text-fg-muted">{clock(now)}</span>
      {asked && <Button className="px-2 py-1 text-xs" aria-pressed={close} onClick={() => setClose(c => !c)}>{close ? "Whole pitch" : "Close up"}</Button>}
    </div>
  </div>;
}

/** The goalkeeper's and an added player's shirt was never read, so there is none to show. */
const shirtOf = (player: string) => player === "gk" ? "GK" : player.startsWith("x") ? "?" : player;
