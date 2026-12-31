import { useId } from "react";
import { nameKey, NO_NAMES, useMatchNames, useSaveMatchNames, whoSees, type Elsewhere, type Named } from "../../lib/matchPlayerNames";
import { sameName } from "../../lib/namedPlayer";
import { usePrimaryPlayerName } from "../../lib/usePrimaryPlayerName";
import { shirtOf } from "../analysed/matchPlayers";
import { CarriedFrom, carryNote, Doubted, OtherMatches } from "../analysed/playerStats/CarriedNames";
import { Button } from "../ui/Button";
import { tagText } from "../videoLab/NumberTag";
import { KEEPER } from "../videoLab/squadNumbers";
import type { SquadPanel } from "../videoLab/useSquadNumbers";
import { type Kept, useKept } from "./kept";
import type { MatchRatings } from "../../lib/matchRatings";
import type { Stretch } from "../../lib/playerPositions";
import { RosterRating } from "./RosterRating";

/** App spec 1720: the match's numbered players, each with a name box that saves when you leave it, how long the app
 *  saw them and a button to watch them. Names go where Player Stats keeps them: the match's one set (spec 1760). */
/** Spec 2550: the match's positions and ratings, for the Player Tags roster. */
export type RosterRatings = { ratings: MatchRatings; choose: (player: string, stretches: Stretch[]) => void; saving: boolean };
export function TagRoster({ match, panel, run, kept, rated }: { match: Named; panel: SquadPanel; run: string; kept?: Kept; rated?: RosterRatings | null }) {
  const list = useId(), saved = useMatchNames(match).data ?? NO_NAMES, save = useSaveMatchNames(match);
  const [typed, setTyped] = useKept<Record<string, string>>(kept, "names-typed", {}), [last, setLast] = useKept<string | null>(kept, "name-last", null), [still, setStill] = useKept<Elsewhere[]>(kept, "names-still", []);
  const mine = usePrimaryPlayerName().name, offered = mine && !saved.used.some(n => sameName(n, mine)) ? [...saved.used, mine] : saved.used;
  const was = (player: string) => saved.names[nameKey(player, run)] ?? "";
  const keep = (player: string) => {
    const now = typed[player]?.trim();
    if (now === undefined || now === was(player)) return;
    setLast(player);
    // Spec 1780: a corrected name can still stand in the team's other matches. A second box left meanwhile keeps the first question.
    save.mutateAsync([{ player: nameKey(player, run), name: now }]).then(found => setStill(s => [...s.filter(e => e.player !== nameKey(player, run)), ...found]), () => undefined);
  };
  // The number in the list is the one on the video: shirts unless the app's own were chosen.
  const shirts = panel.show !== "tags" && panel.shirtsRead, shown = (player: string, tag: number) => tagText({ player, tag }, shirts);
  const order = (player: string, tag: number) => player === KEEPER ? 0 : Number(shown(player, tag)) || tag;
  const players = [...panel.tags].sort((a, b) => order(...a) - order(...b));
  return <section className="panel space-y-3 p-3" aria-label="Players">
    <div><h2 className="font-semibold">Players</h2>
      <p className="mt-1 text-xs text-fg-muted">Type a name beside a number. It saves when you leave the box, and shows on the match page and in Player Stats.</p></div>
    <datalist id={list}>{offered.map(n => <option key={n} value={n} />)}</datalist>
    <ul className="space-y-2">{players.map(([player, tag]) => {
      const on = panel.spells.get(player) ?? [], minutes = Math.round(on.reduce((sum, [a, b]) => sum + b - a, 0) / 60);
      const asked = still.find(e => e.player === nameKey(player, run));
      return <li key={player} className="space-y-2 rounded-xl border border-line bg-ink-850 p-2"><div className="flex items-center gap-2">
        <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent/15 text-base font-bold text-accent tabular-nums">{shown(player, tag)}</span>
        <span className="min-w-0 flex-1 text-xs text-fg-muted"><span>{shirtOf(player)}</span><span aria-hidden> · </span><span>{minutes} min seen</span>
          <input aria-label={`Name for ${tag}, ${shirtOf(player)}`} list={list} maxLength={60} autoComplete="off" placeholder="Name" value={typed[player] ?? was(player)}
            onChange={e => setTyped(t => ({ ...t, [player]: e.target.value }))} onBlur={() => keep(player)} onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }}
            className="mt-1 block w-full rounded-lg border border-line bg-ink-900 px-2 py-1.5 text-sm text-fg placeholder:text-fg-subtle" /><CarriedFrom saved={saved} player={nameKey(player, run)} /></span>
        <Button className="shrink-0 px-2 py-1 text-xs" disabled={!on.length} aria-label={`Watch ${tag}, ${shirtOf(player)}`} onClick={() => panel.watchMatch(on[0][0])}>Watch</Button></div>
        {rated && (() => { const entry = rated.ratings.players.find(e => e.player === player);
          return entry && <RosterRating entry={entry} called={was(player) || `${shown(player, tag)}, ${shirtOf(player)}`} saving={rated.saving} onChoose={st => rated.choose(player, st)} />; })()}
        <Doubted match={match} saved={saved} player={nameKey(player, run)} />
        {asked && <OtherMatches match={match} still={asked} onAnswered={() => setStill(s => s.filter(x => x !== asked))} />}
      </li>; })}</ul>
    {save.isPending && <p role="status" className="text-xs text-fg-muted">Saving the name…</p>}
    {save.isSuccess && last && <p role="status" className="text-xs text-ok">Name saved.</p>}
    {save.isError && <p role="alert" className="text-sm text-danger">{save.error.message}</p>}
    <p className="text-xs text-fg-subtle">{whoSees(saved, match.record.mine === true).note} {carryNote(saved)} Leave a box empty to keep the number.{mine && ` Give somebody the name ${mine} and their numbers from this match show on My Player.`}</p>
  </section>;
}
