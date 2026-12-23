import { formatClock } from "../../lib/format";
import type { MatchSaves } from "../../lib/goals";
import { OURS, THEIRS } from "../../lib/teamColours";
import { Card } from "./statsUi";

/** A save plays from a little before the shot. */
const LEAD_S = 3;

/** Spec 1460 (owner, 23 December 2026: "build the watchable list of saves"): each keeper's saves, to select
 *  and watch. Nothing where the saves are only worked out from what followed each shot: that counts them,
 *  it can't say which they were. */
export function SavesCard({ saves, ours, theirs, onSeek }: { saves: MatchSaves | undefined; ours: string; theirs: string; onSeek?: (t: number) => void }) {
  if (!saves || (saves.estimated && !saves.film)) return null;
  const sides = [{ team: ours, times: saves.ours, colour: OURS }, { team: theirs, times: saves.theirs, colour: THEIRS }].filter(s => s.times !== null);
  if (!sides.length) return null;
  return <section aria-label="Saves"><Card title="Saves" sub={onSeek ? "Select a time to watch" : "When each keeper saved"}>
    <div className="grid gap-5 sm:grid-cols-2">{sides.map(({ team, times, colour }) => <div key={team} className="min-w-0">
      <p className="flex items-center gap-2 text-sm font-medium"><span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: colour }} /><span className="truncate">{team}</span>
        <span className="ml-auto text-fg-muted tabular-nums">{times!.length}</span></p>
      {times!.length ? <ul aria-label={`Saves by ${team}'s keepers`} className="mt-3 flex flex-wrap gap-2">{[...times!].sort((a, b) => a - b).map((t, i) => <li key={`${t}-${i}`}>
        {onSeek ? <button type="button" className="rounded-xl border border-line bg-white/[0.02] px-3 py-2 text-xs text-pin tabular-nums hover:bg-white/5" aria-label={`Watch ${team} save at ${formatClock(t)}`} onClick={() => onSeek(Math.max(0, t - LEAD_S))}>{formatClock(t)}</button>
          : <span className="block rounded-xl border border-line px-3 py-2 text-xs text-pin tabular-nums">{formatClock(t)}</span>}
      </li>)}</ul> : <p className="mt-3 text-sm text-fg-subtle">No saves found.</p>}
    </div>)}</div>
    <p className="mt-4 text-xs text-fg-subtle">{saves.film ? "Read on the film by the app, not tagged by anyone. On matches it had never seen, about 6 in 10 are right and some saves are missed." : "From the other side's on-target tags that were not goals."}</p>
  </Card></section>;
}
