import { useState } from "react";
import type { TrialMatch } from "../../api/analysedMatches";
import { AppMomentList, MomentList } from "./AppAnalytics";
import { CALL_LABEL } from "../videoLab/liveCalls";
import type { MatchPlayers } from "./matchPlayers";
import { RailPlayers } from "./RailGroup";
import { ofPlayers, railPlayers } from "./railPlayers";

type Played = { id: string; time_s: number };
/** Veo's own page of an analysed match: our players, by name or else shirt, above the app's moments (spec 1870). One
 *  picked, the list is everything the app is sure that player did. */
export function AppRail({ trial, players, names, activeId, onPlay }: {
  trial: TrialMatch; players: MatchPlayers | null | undefined; names?: Record<string, string>; activeId: string | null; onPlay: (m: Played) => void }) {
  const [who, setWho] = useState<string | null>(null);
  const people = railPlayers(players, trial.analytics, names), one = people.find(p => p.player === who);
  return <>
    <RailPlayers players={people} picked={one ? [one.player] : []} onPick={p => setWho(was => was === p ? null : p)} />
    <div className="border-t border-line p-4">{one
      ? <MomentList key={one.player} title={one.label} source="App analytics, unconfirmed" activeId={activeId} compact onPlay={onPlay} empty="Nothing here the app is sure of."
          moments={ofPlayers(trial.analytics, [one.player], players).map(t => ({ id: t.id, type: (CALL_LABEL[t.type] ?? t.type).toUpperCase(), side: t.team, time_s: t.time_s }))} />
      : <AppMomentList moments={trial.app} activeId={activeId} compact onPlay={onPlay} />}</div>
  </>;
}
