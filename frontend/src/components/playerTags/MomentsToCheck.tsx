import { useQuery } from "@tanstack/react-query";
import type { TrialMatch } from "../../api/analysedMatches";
import { formatClock } from "../../lib/format";
import { libraryPlayersQuery, numberAndShirt } from "../analysed/matchPlayers";
import { Button } from "../ui/Button";
import type { SquadPanel } from "../videoLab/useSquadNumbers";
import { type Kept, useKept } from "./kept";

/** App spec 1720: our goals and shots with the number the app gives each to, to watch and put right. Who did what
 *  takes a few seconds to work out for a whole match, so it is done only once this is opened, and again after a
 *  correction is saved (the save marks the match's players as changed). */
export function MomentsToCheck({ trial, panel, names, kept }: { trial: TrialMatch; panel: SquadPanel; kept?: Kept; names?: Record<string, string> }) {
  const [open, setOpen] = useKept(kept, "moments-open", false), query = libraryPlayersQuery(trial);
  const players = useQuery({ ...query, enabled: open && query.enabled });
  const moments = trial.analytics.filter(t => t.team === "own" && (t.type === "goal" || t.type === "shot")).sort((a, b) => a.time_s - b.time_s);
  const found = players.data;
  return <section className="panel space-y-3 p-3" aria-label="Goals and shots to check">
    <Button aria-expanded={open} className="w-full justify-between" onClick={() => setOpen(v => !v)}>Goals and shots to check<span aria-hidden>{open ? "−" : "+"}</span></Button>
    {open && (players.isLoading ? <p role="status" className="text-sm text-fg-muted">Working out who did what…</p>
      : players.isError ? <p role="alert" className="text-sm text-warn">Who did what could not be worked out. Close this and open it again to retry.</p>
      : !moments.length ? <p className="text-sm text-fg-muted">No goals or shots of ours were found in this match.</p>
      : <><p className="text-xs text-fg-muted">The number beside each is who Player Stats gives it to. Watch it; if the number on the player is wrong or missing, click the player on the video and say who they are. This list follows your changes.{players.isFetching ? " Working it out again…" : ""}</p>
        <ul className="max-h-80 space-y-1 overflow-y-auto">{moments.map(t => { const who = found?.by.get(t.id);
          return <li key={t.id} className="flex items-center gap-2 rounded-lg border border-line px-2 py-1.5 text-sm">
            <span className="w-12 shrink-0 tabular-nums text-pin">{formatClock(t.time_s)}</span>
            <span className="w-10 shrink-0 text-xs uppercase text-fg-muted">{t.type === "goal" ? "Goal" : "Shot"}</span>
            <span className={`min-w-0 flex-1 truncate ${who ? "" : "text-fg-muted"}`}>{who && found ? numberAndShirt(found, who, names) : "Nobody the app is sure of"}</span>
            <Button className="shrink-0 px-2 py-1 text-xs" aria-label={`Watch the ${t.type === "goal" ? "goal" : "shot"} at ${formatClock(t.time_s)}`} onClick={() => panel.watchMatch(t.time_s, 4)}>Watch</Button>
          </li>; })}</ul></>)}
  </section>;
}
