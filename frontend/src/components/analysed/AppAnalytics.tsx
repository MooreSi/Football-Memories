import { useMemo, useState } from "react";
import { MomentBug } from "../match/MomentBug";
import { ACTIVE_ROW } from "../match/statsUi";
import { formatClock } from "../../lib/format";
import type { AppMoment } from "../../lib/appMatch";
import { teamSplit, type TeamRow, type VeoTeamData } from "../../lib/veoTeamSplit";

/* App spec 1280: the app's own analytics listed apart from Veo's, and the two counted side by side,
 * so the owner can see where they differ. */

export const appLabel = (m: { type: string; side: "own" | "opponent" | null }) =>
  m.side === "own" ? `OUR ${m.type}` : m.side === "opponent" ? `OPPONENT ${m.type}` : m.type;

const chip = (on: boolean) => `rounded-full border px-2.5 py-0.5 text-[11px] uppercase ${on ? `border-blue-500 ${ACTIVE_ROW}` : "border-line text-fg-muted hover:bg-white/5"}`;

/** One source's moments as broadcast bugs with type chips. `source` names it in each row. */
export function MomentList({ title, source, moments, activeId, onPlay, compact, empty }: {
  title: string; source: string; moments: { id: string; type: string; side: "own" | "opponent" | null; time_s: number; score?: number }[];
  activeId?: string | null; onPlay: (m: { id: string; time_s: number }) => void; compact?: boolean; empty: string;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const [ticked, setTicked] = useState<string[]>([]);
  const types = useMemo(() => [...moments.reduce((all, m) => all.set(m.type, (all.get(m.type) ?? 0) + 1), new Map<string, number>())]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])), [moments]);
  const shown = picked ? moments.filter(m => m.type === picked) : moments;
  return <section aria-label={title} className="space-y-2">
    <div className="flex items-baseline justify-between gap-2"><h3 className="text-[11px] font-semibold tracking-wider text-fg-subtle uppercase">{title}</h3>
      <span className="text-[11px] text-fg-subtle tabular-nums">{shown.length}</span></div>
    {types.length > 1 && <div role="group" aria-label={`${title} types`} className="flex flex-wrap gap-1">
      <button type="button" className={chip(!picked)} aria-pressed={!picked} onClick={() => setPicked(null)}>All</button>
      {types.map(([t, n]) => <button type="button" key={t} className={chip(picked === t)} aria-pressed={picked === t} onClick={() => setPicked(p => p === t ? null : t)}>{t} <span className="opacity-70">{n}</span></button>)}
    </div>}
    {shown.length ? <ul aria-label={title} className={`grid gap-1.5 overflow-y-auto ${compact ? "max-h-[360px] grid-cols-1" : "max-h-[540px] grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-3"}`}>
      {shown.map(m => <MomentBug key={m.id} id={m.id} time={formatClock(m.time_s)} label={appLabel(m)} active={activeId === m.id} onPlay={() => onPlay(m)}
        checkLabel={`Select ${appLabel(m)} at ${formatClock(m.time_s)}`} checked={ticked.includes(m.id)} onCheck={on => setTicked(s => on ? [...s, m.id] : s.filter(x => x !== m.id))}
        detail={<span>{source}{typeof m.score === "number" ? ` · ${Math.round(m.score * 100)}%` : ""}</span>} />)}
    </ul> : <p className="text-xs text-fg-muted">{empty}</p>}
  </section>;
}

/** The app's moments as a list for a match page (Veo's own page and the Trial page). */
export function AppMomentList({ moments, activeId, onPlay, compact }: { moments: AppMoment[]; activeId?: string | null; onPlay: (m: AppMoment) => void; compact?: boolean }) {
  return <MomentList title="App analytics" source="App analytics, unconfirmed" moments={moments} activeId={activeId} compact={compact}
    onPlay={m => { const found = moments.find(x => x.id === m.id); if (found) onPlay(found); }}
    empty="The app's analysis found no moments here." />;
}

/** Each row's counts from the app and from the match's own tags (Veo's, or Hudl's codings for a
 *  Hudl match, spec 1380), side by side, over the same minutes. */
export function SourceCompare({ app, veo, ours, theirs, source = "Veo" }: { app: VeoTeamData; veo: VeoTeamData | null | undefined; ours: string; theirs: string; source?: "Veo" | "Hudl" }) {
  const appRows = teamSplit(app), veoRows = teamSplit(veo);
  const labels = [...new Set([...veoRows, ...appRows].map(r => r.label))];
  const of = (rows: TeamRow[], label: string) => rows.find(r => r.label === label);
  const pair = (r: TeamRow | undefined) => r ? `${r.own}–${r.opponent}` : "0–0";
  if (!labels.length) return null;
  return <section aria-label={`App analytics and ${source} compared`} className="space-y-2">
    <h3 className="text-[11px] font-semibold tracking-wider text-fg-subtle uppercase">App v {source}</h3>
    <table className="w-full text-xs tabular-nums">
      <thead><tr className="text-fg-subtle"><th className="py-1 text-left font-normal">{ours} – {theirs}</th><th className="w-12 py-1 pl-3 text-right font-normal">App</th><th className="w-12 py-1 pl-3 text-right font-normal">{source}</th></tr></thead>
      <tbody>{labels.map(label => {
        const a = of(appRows, label), v = of(veoRows, label);
        const differs = pair(a) !== pair(v);
        return <tr key={label} className="border-t border-line/60"><th scope="row" className="py-1.5 text-left font-normal text-fg-muted">{label}</th>
          <td className={`py-1.5 pl-3 text-right ${differs ? "text-warn" : ""}`}>{pair(a)}</td><td className="py-1.5 pl-3 text-right">{pair(v)}</td></tr>;
      })}</tbody>
    </table>
    <p className="text-[11px] text-fg-subtle">Counted over the minutes the app analysed. App figures are the model's unconfirmed suggestions; amber where they differ from {source}.</p>
  </section>;
}
