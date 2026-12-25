import { useState } from "react";
import { ACTIVE_ROW, Card, GradientBar } from "../../match/statsUi";
import type { Stat } from "./stats";

/** One stat at a time, every player's bar, most first. */
export function Leaders({ stats, players, chosen, called, onChoose }: { stats: Stat[]; players: string[]; chosen: string; called: (player: string) => string; onChoose: (player: string) => void }) {
  const some = stats.filter(s => players.some(p => s.of(p) > 0)), [key, setKey] = useState<string | null>(null), stat = some.find(s => s.key === key) ?? some[0];
  if (!stat) return null;
  const most = Math.max(...players.map(stat.of)), rows = players.filter(p => stat.of(p) > 0).sort((a, b) => stat.of(b) - stat.of(a)), none = players.length - rows.length;
  return <Card title="Compare our players" sub={stat.label}>
    <div role="group" aria-label="What to compare" className="mb-5 flex flex-wrap gap-2">{some.map(s => <button key={s.key} type="button" aria-pressed={s === stat} onClick={() => setKey(s.key)}
      className={`min-h-9 rounded-lg px-3 text-xs font-medium ${s === stat ? ACTIVE_ROW : "border border-line text-fg-muted hover:text-fg"}`}>{s.label}</button>)}</div>
    <ol className="space-y-1">{rows.map(p => { const v = stat.of(p);
      return <li key={p}><button type="button" aria-pressed={p === chosen} aria-label={`${called(p)}, ${stat.label.toLowerCase()}: ${stat.say(v)}`} onClick={() => onChoose(p)}
        className={`flex min-h-9 w-full items-center gap-3 rounded-lg px-2 text-left text-sm hover:bg-white/[0.04] ${p === chosen ? "bg-accent/10" : ""}`}>
        <span className="w-32 shrink-0 truncate sm:w-44">{called(p)}</span><GradientBar value={v / most} max={1} glow={v === most} /><span className="w-18 shrink-0 text-right font-bold tabular-nums">{stat.say(v)}</span></button></li>; })}</ol>
    <p className="mt-4 text-xs text-fg-subtle">{stat.note}.{none > 0 && ` ${none} more with none seen.`}</p>
  </Card>;
}
