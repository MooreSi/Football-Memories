import { Play, Users } from "lucide-react";
import { formatClock } from "../../lib/format";
import { Card, StatsHeader } from "../match/statsUi";
import { CreditsTable } from "../player/CreditsTable";
import { ENOUGH, numberAndShirt, type MatchPlayers } from "./matchPlayers";

/** Spec 1600: a library match's Player Stats from the app's own analysis, by number. Counts, not ratings. */
export function LibraryPlayerStats({ found, onSeek }: { found: MatchPlayers; onSeek: (t: number) => void }) {
  const { credits, share, tags, seconds } = found;
  return <section aria-label="Player Stats" className="panel min-w-0 space-y-6 p-4 sm:p-5">
    <StatsHeader icon={<Users size={18} className="text-accent" aria-hidden />} title="Player Stats" sub="Our players, by their number on the video">
      <span className="text-sm text-fg-muted">Sure who is who {Math.round(share * 100)}% of the time</span></StatsHeader>
    {share < ENOUGH || !credits.lines.length ? <p className="rounded-xl border border-line p-4 text-sm text-fg-muted">The app could not tell our players apart well enough in this match to count for them.</p>
      : <Card title="Our players" sub="Counts, not ratings"><div className="space-y-4">
        <CreditsTable credits={credits} minutes={seconds} called={p => numberAndShirt(tags, p)} moment={t => <button key={t.id} type="button" aria-label={`Play ${formatClock(t.time_s)}`} onClick={() => onSeek(Math.max(0, t.time_s - 3))}
          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-line px-2 py-1 text-xs text-accent hover:border-accent"><Play size={12} aria-hidden />{formatClock(t.time_s)}</button>} />
        <p className="text-xs text-fg-subtle">Counted from the video by the app, unconfirmed. A moment counts only when the app is sure who it was, so these are lower than the true totals, by a different amount for each player. The first number is the app's own for this match; the same number in another match may be somebody else.</p>
      </div></Card>}
  </section>;
}
