import { useId, useState } from "react";
import { Button } from "../../ui/Button";
import { nameKey, useSaveMatchNames, type MatchNames } from "../../../lib/matchPlayerNames";
import { Card } from "../../match/statsUi";
import { shirtOf, type MatchPlayers } from "../matchPlayers";

/** Name the numbered players, now or later, one or all. */
export function NamePlayers({ matchId, found, players, saved, onDone }: { matchId: string; found: MatchPlayers; players: string[]; saved: MatchNames; onDone: () => void }) {
  const list = useId(), [typed, setTyped] = useState<Record<string, string>>({}), save = useSaveMatchNames(matchId);
  const was = (p: string) => saved.names[nameKey(p, found.run)] ?? "", changed = players.filter(p => typed[p] !== undefined && typed[p].trim() !== was(p));
  return <Card title="Name the players" sub="Only in your library">
    <form onSubmit={e => { e.preventDefault(); if (changed.length) save.mutate(changed.map(p => ({ player: nameKey(p, found.run), name: typed[p].trim() })), { onSuccess: onDone }); else onDone(); }}>
      <datalist id={list}>{saved.used.map(n => <option key={n} value={n} />)}</datalist>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{players.map(p => <label key={p} className="flex items-center gap-3 rounded-xl border border-line bg-ink-850 p-3">
        <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-accent/15 text-lg font-bold text-accent tabular-nums">{found.tags.get(p)}</span>
        <span className="min-w-0 flex-1 text-xs text-fg-muted">{shirtOf(p)}
          <input aria-label={`Name for ${found.tags.get(p)}, ${shirtOf(p)}`} list={list} maxLength={60} autoComplete="off" value={typed[p] ?? was(p)} placeholder="Name" onChange={e => setTyped(t => ({ ...t, [p]: e.target.value }))}
            className="mt-1 block w-full rounded-lg border border-line bg-ink-900 px-2.5 py-1.5 text-sm text-fg placeholder:text-fg-subtle" /></span></label>)}</div>
      <p className="mt-4 text-xs text-fg-subtle">Names are for this match and stay in your own library: anybody else who can see the match still sees numbers. Leave a box empty to keep the number.</p>
      {save.isError && <p role="alert" className="mt-3 text-sm text-danger">{save.error.message}</p>}
      <div className="mt-4 flex gap-2"><Button type="submit" variant="primary" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save names"}</Button><Button type="button" variant="ghost" onClick={onDone}>Cancel</Button></div>
    </form>
  </Card>;
}
