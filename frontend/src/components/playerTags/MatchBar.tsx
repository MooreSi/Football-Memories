import { useState } from "react";
import { Pause, Play } from "lucide-react";
import { formatClock } from "../../lib/format";
import { Button } from "../ui/Button";

/** App spec 1850: the whole match on one bar, in match time. `inFilm` says whether a time is in the film now loaded: the
 *  picture then follows the handle as it is dragged; anywhere else it goes there once the handle is let go. */
export function MatchBar({ now, from, to, playing, inFilm, onSeek, onPlay }: { now: number; from: number; to: number; playing: boolean;
  inFilm: (t: number) => boolean; onSeek: (t: number) => void; onPlay?: () => void }) {
  const [held, setHeld] = useState<number | null>(null), at = held ?? Math.min(to, Math.max(from, now));
  const letGo = () => { if (held === null) return; onSeek(held); setHeld(null); };
  return <div role="group" aria-label="Match playback" className="panel flex items-center gap-3 p-2">
    <Button variant="primary" disabled={!onPlay} aria-label={playing ? "Pause" : "Play"} onClick={onPlay}>{playing ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}</Button>
    <span className="shrink-0 text-sm tabular-nums text-pin">{formatClock(at)}</span>
    <input type="range" aria-label="Match time" aria-valuetext={formatClock(at)} min={from} max={to} step={1} value={Math.round(at)} className="min-w-0 flex-1 accent-(--color-accent)"
      onChange={e => { const t = Number(e.target.value); setHeld(t); if (inFilm(t)) onSeek(t); }}
      onPointerUp={letGo} onPointerCancel={letGo} onKeyUp={letGo} onBlur={letGo} />
    <span className="shrink-0 text-sm tabular-nums text-fg-muted">{formatClock(to)}</span>
  </div>;
}
