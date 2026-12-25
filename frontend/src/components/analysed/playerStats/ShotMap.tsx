import { useState } from "react";
import { formatClock } from "../../../lib/format";
import { OURS } from "../../../lib/teamColours";
import { Card } from "../../match/statsUi";
import type { MatchPlayers, ShotSpot } from "../matchPlayers";
import { apart, Pitch, PITCH_H, PITCH_W, pressable } from "./Pitch";

const SAID = { goal: "goal", target: "on target, saved", off: "not on target" } as const;
const mark = (result: ShotSpot["result"]) => result === "goal" ? { fill: OURS, stroke: "#fff", strokeWidth: 0.55 } : result === "target" ? { fill: OURS, fillOpacity: 0.22, stroke: OURS, strokeWidth: 0.5 }
  : { fill: "transparent", stroke: "currentColor", strokeWidth: 0.4, strokeDasharray: "1 0.7" };

/** Where our known shooters shot from; a mark plays the shot. */
export function ShotMap({ found, chosen, called, onSeek }: { found: MatchPlayers; chosen: string; called: (player: string) => string; onSeek: (t: number) => void }) {
  const [over, setOver] = useState<ShotSpot | null>(null), { spots, credits } = found;
  const places = apart(spots.map(s => [Math.max(53, s.at[0] * PITCH_W), s.at[1] * PITCH_H]), 5);
  const say = (s: ShotSpot) => `${called(s.player)}, ${formatClock(s.tag.time_s)}, ${SAID[s.result]}`;
  return <Card title="Shot map" sub="Where our shots came from">
    <Pitch half label={`Shot map: ${spots.length} shots`}>
      {spots.map((s, i) => { const [x, y] = places[i], his = s.player === chosen;
        return <g key={s.tag.id} {...pressable(`Play ${say(s)}`, () => onSeek(Math.max(0, s.tag.time_s - 4)))} onMouseEnter={() => setOver(s)} onMouseLeave={() => setOver(null)} onFocus={() => setOver(s)} onBlur={() => setOver(null)}>
          <circle className={his ? "" : "halo opacity-0"} cx={x} cy={y} r={3.2} fill="none" stroke={OURS} strokeOpacity={0.6} strokeWidth={0.5} />
          <circle cx={x} cy={y} r={3.8} fill="transparent" />
          <g className="text-fg-muted"><circle cx={x} cy={y} r={2.3} {...mark(s.result)} />
            <text x={x} y={y + 0.95} textAnchor="middle" fontSize={2.6} fontWeight={700} className={s.result === "goal" ? "" : "fill-fg"} fill={s.result === "goal" ? "#06202a" : undefined}>{found.tags.get(s.player)}</text></g>
        </g>; })}
    </Pitch>
    <p aria-live="polite" className="mt-1 min-h-5 text-sm">{over ? say(over) : <span className="text-fg-subtle">Each number is a player, ringed for the one in focus. Choose a mark to play the shot.</span>}</p>
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-muted">{(["goal", "target", "off"] as const).map(r => <li key={r} className="flex items-center gap-1.5">
      <svg viewBox="-3 -3 6 6" className="h-3.5 w-3.5" aria-hidden><circle r={2.3} {...mark(r)} /></svg>{r === "goal" ? "Goal" : r === "target" ? "On target" : "Not on target"} {spots.filter(s => s.result === r).length}</li>)}</ul>
    <p className="mt-3 text-xs text-fg-subtle">{spots.length} of {credits.shots.all} shots: the ones whose shooter the app knows. On target is an estimate. Marks are set apart where they overlap.</p>
  </Card>;
}
