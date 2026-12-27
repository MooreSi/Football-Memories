import { useId, useState } from "react";
import { Button } from "../../ui/Button";
import { nameKey, useSaveMatchNames, whoSees, type Elsewhere, type MatchNames, type Named } from "../../../lib/matchPlayerNames";
import { sameName } from "../../../lib/namedPlayer";
import { usePrimaryPlayerName } from "../../../lib/usePrimaryPlayerName";
import { Card } from "../../match/statsUi";
import { shirtOf, type MatchPlayers } from "../matchPlayers";
import { CarriedFrom, carryNote, Doubted, OtherMatches } from "./CarriedNames";

/** Name the numbered players, now or later, one or all. */
export function NamePlayers({ match, found, players, saved, onDone }: { match: Named; found: MatchPlayers; players: string[]; saved: MatchNames; onDone: () => void }) {
  const list = useId(), [typed, setTyped] = useState<Record<string, string>>({}), save = useSaveMatchNames(match);
  // Spec 1780: names just corrected that the team's other matches still have; asked about before the form closes.
  const [still, setStill] = useState<Elsewhere[]>([]);
  // Spec 1680: a number given My Player's name fills My Player, so the name is offered as it is written there.
  const mine = usePrimaryPlayerName().name, offered = mine && !saved.used.some(n => sameName(n, mine)) ? [...saved.used, mine] : saved.used;
  const sees = whoSees(saved, match.record.mine === true);
  const was = (p: string) => saved.names[nameKey(p, found.run)] ?? "", changed = players.filter(p => typed[p] !== undefined && typed[p].trim() !== was(p));
  if (still.length) return <Card title="Name the players" sub="Names saved for this match"><div className="space-y-3">{still.map(e => <OtherMatches key={e.player} match={match} still={e}
    onAnswered={() => { const left = still.filter(x => x !== e); setStill(left); if (!left.length) onDone(); }} />)}</div></Card>;
  return <Card title="Name the players" sub={sees.short}>
    <form onSubmit={e => { e.preventDefault(); if (changed.length || save.isError) save.mutate(changed.map(p => ({ player: nameKey(p, found.run), name: typed[p].trim() })), { onSuccess: found => { if (found.length) setStill(found); else onDone(); } }); else onDone(); }}>
      <datalist id={list}>{offered.map(n => <option key={n} value={n} />)}</datalist>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{players.map(p => <div key={p} className="space-y-2"><label className="flex items-center gap-3 rounded-xl border border-line bg-ink-850 p-3">
        <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-accent/15 text-lg font-bold text-accent tabular-nums">{found.tags.get(p)}</span>
        <span className="min-w-0 flex-1 text-xs text-fg-muted">{shirtOf(p)}
          <input aria-label={`Name for ${found.tags.get(p)}, ${shirtOf(p)}`} list={list} maxLength={60} autoComplete="off" value={typed[p] ?? was(p)} placeholder="Name" onChange={e => setTyped(t => ({ ...t, [p]: e.target.value }))}
            className="mt-1 block w-full rounded-lg border border-line bg-ink-900 px-2.5 py-1.5 text-sm text-fg placeholder:text-fg-subtle" /><CarriedFrom saved={saved} player={nameKey(p, found.run)} /></span></label>
        <Doubted match={match} saved={saved} player={nameKey(p, found.run)} /></div>)}</div>
      <p className="mt-4 text-xs text-fg-subtle">{sees.note} {carryNote(saved)} Leave a box empty to keep the number.{mine && ` Give somebody the name ${mine} and their numbers from this match show on My Player.`}</p>
      {save.isError && <p role="alert" className="mt-3 text-sm text-danger">{save.error.message}</p>}
      <div className="mt-4 flex gap-2"><Button type="submit" variant="primary" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save names"}</Button><Button type="button" variant="ghost" onClick={onDone}>Cancel</Button></div>
    </form>
  </Card>;
}
