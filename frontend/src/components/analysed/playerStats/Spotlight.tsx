import { OURS } from "../../../lib/teamColours";
import { Card, GradientBar, useSvgId } from "../../match/statsUi";
import { HEAT_COLS, HEAT_ROWS } from "../../../lib/playerMovement";
import { shirtOf, type MatchPlayers } from "../matchPlayers";
import { Pitch, PITCH_H, PITCH_W } from "./Pitch";
import type { Stat } from "./stats";

function HeatMap({ heat, name }: { heat: number[]; name: string }) {
  const id = useSvgId("heat"), top = [...heat].sort((a, b) => b - a)[2] || Math.max(...heat), w = PITCH_W / HEAT_COLS, h = PITCH_H / HEAT_ROWS;
  return <Pitch label={`Heat map: where ${name} was`}>
    <defs><filter id={id} x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="2.4" /></filter></defs>
    <g filter={`url(#${id})`}>{heat.map((s, i) => s > 0 && <rect key={i} x={(i % HEAT_COLS) * w} y={Math.floor(i / HEAT_COLS) * h} width={w} height={h} fill={OURS} fillOpacity={Math.min(0.92, 0.92 * (s / top) ** 0.8)} />)}</g>
  </Pitch>;
}

/** One player: who he is, his numbers against the best of the team, and where he was. */
export function Spotlight({ found, stats, players, player, name, called }: { found: MatchPlayers; stats: Stat[]; players: string[]; player: string; name?: string; called: string }) {
  const m = found.movement.get(player), on = found.seconds.get(player), shown = stats.filter(s => s.key !== "saves" || player === "gk");
  const big = shown.filter(s => ["goals", "shots", "passes", "pace"].includes(s.key)), rest = shown.filter(s => !big.includes(s));
  return <Card title={called} sub="Player in focus">
    <div className="flex flex-wrap items-center gap-4">
      <span aria-hidden className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl text-4xl font-bold tabular-nums text-[#06202a] shadow-[0_0_32px_-8px_rgb(34_211_238/0.7)]" style={{ background: "linear-gradient(135deg, #a5f3fc, #22d3ee 55%, #0e7490)" }}>{found.tags.get(player)}</span>
      <div className="mr-auto min-w-0"><p className="truncate text-2xl font-semibold">{name ?? shirtOf(player).replace(/^./, c => c.toUpperCase())}</p>
        <p className="text-sm text-fg-muted">{[name && shirtOf(player), on && `about ${Math.round(on / 60)} minutes`, m && `${(m.distance_m / 1000).toFixed(1)} km in the ${Math.round(m.seconds / 60)} minutes followed`].filter(Boolean).join(" · ")}</p></div>
    </div>
    <dl className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">{big.map(s => <div key={s.key} className="flex flex-col-reverse rounded-xl border border-line bg-ink-850 px-3 py-2.5"><dt className="text-xs text-fg-muted">{s.label}</dt><dd className="text-3xl font-bold tabular-nums">{s.say(s.of(player))}</dd></div>)}</dl>
    <div className={`mt-6 grid gap-6 ${m?.heat ? "lg:grid-cols-2" : ""}`}>
      <ul aria-label="Against the best of the team" className="space-y-2.5">{rest.map(s => { const v = s.of(player), best = Math.max(...players.map(s.of));
        return <li key={s.key} className="flex items-center gap-3 text-sm"><span className="w-28 shrink-0 text-fg-muted">{s.label}</span><GradientBar value={best ? v / best : 0} max={1} glow={v > 0 && v === best} />
          <span className={`w-18 shrink-0 text-right font-semibold tabular-nums ${v ? "" : "text-fg-subtle"}`}>{s.say(v)}</span></li>; })}
        <li className="pt-1 text-xs text-fg-subtle">A full bar is the team&rsquo;s best in this match.</li></ul>
      {m?.heat && <HeatMap heat={m.heat} name={called} />}
    </div>
  </Card>;
}
