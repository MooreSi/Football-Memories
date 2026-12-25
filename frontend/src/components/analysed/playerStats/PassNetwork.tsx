import { useState } from "react";
import { OURS } from "../../../lib/teamColours";
import { Card } from "../../match/statsUi";
import type { MatchPlayers } from "../matchPlayers";
import { apart, Pitch, PITCH_H, PITCH_W, pressable } from "./Pitch";

/** Reference 06: who passed to whom, each player where he was on average. */
export function PassNetwork({ found, chosen, called, onChoose }: { found: MatchPlayers; chosen: string; called: (player: string) => string; onChoose: (player: string) => void }) {
  const [all, setAll] = useState(true), { movement, links, tags } = found;
  const placed = [...movement].flatMap(([p, m]) => m.at && m.seconds >= 300 ? [{ p, at: [m.at[0] * PITCH_W, m.at[1] * PITCH_H] as const }] : []);
  const set = apart(placed.map(x => x.at), 10), at = new Map(placed.map((x, i) => [x.p, set[i]] as const));
  const pairs = new Map<string, { a: string; b: string; n: number }>();
  for (const l of links) if (at.has(l.from) && at.has(l.to)) { const [a, b] = [l.from, l.to].sort(), k = `${a}|${b}`; pairs.set(k, { a, b, n: (pairs.get(k)?.n ?? 0) + l.passes.length }); }
  const drawn = [...pairs.values()].filter(p => all || p.a === chosen || p.b === chosen).sort((x, y) => x.n - y.n), most = Math.max(1, ...[...pairs.values()].map(p => p.n)), best = drawn.at(-1);
  const tab = (on: boolean) => `min-h-9 rounded-lg px-3 text-xs font-medium ${on ? "bg-gradient-to-r from-[#2563eb] to-[#3b82f6] text-white" : "border border-line text-fg-muted hover:text-fg"}`;
  if (!pairs.size) return null;
  return <Card title="Pass network" sub="Who found whom, from where they played">
    <div className="mb-3 flex gap-2"><button type="button" aria-pressed={all} className={tab(all)} onClick={() => setAll(true)}>Whole team</button>
      <button type="button" aria-pressed={!all} className={tab(!all)} onClick={() => setAll(false)}>This player</button></div>
    <Pitch label={`Pass network: ${best ? `most between ${called(best.a)} and ${called(best.b)}, ${best.n} passes` : "no passes between known players"}`}>
      {drawn.map(p => { const [a, b] = [at.get(p.a)!, at.get(p.b)!], f = p.n / most;
        return <line key={`${p.a}|${p.b}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={OURS} strokeWidth={0.25 + 2 * f} strokeOpacity={0.18 + 0.67 * f} strokeLinecap="round"><title>{`${called(p.a)} and ${called(p.b)}: ${p.n} passes`}</title></line>; })}
      {[...at].map(([p, [x, y]]) => { const on = p === chosen;
        return <g key={p} {...pressable(`Choose ${called(p)}`, () => onChoose(p))}>
          <circle className="halo opacity-0" cx={x} cy={y} r={4.4} fill="none" stroke={OURS} strokeOpacity={0.7} strokeWidth={0.5} />
          <circle cx={x} cy={y} r={3.3} className={on ? "" : "fill-ink-800"} fill={on ? OURS : undefined} stroke={on ? "#fff" : OURS} strokeWidth={0.5} />
          <text x={x} y={y + 1.15} textAnchor="middle" fontSize={3.2} fontWeight={700} className={on ? "" : "fill-fg"} fill={on ? "#06202a" : undefined}>{tags.get(p)}</text></g>; })}
    </Pitch>
    {best && <p className="mt-1 text-sm text-fg-muted"><span className="font-semibold text-fg">{called(best.a)}</span> and <span className="font-semibold text-fg">{called(best.b)}</span> found each other most: {best.n} passes.</p>}
    <p className="mt-2 text-xs text-fg-subtle">Thicker means more passes, both ways together. Only passes where both players are known. Players are set apart where their places overlap.</p>
  </Card>;
}
