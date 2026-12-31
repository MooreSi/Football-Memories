import { Link } from "react-router-dom";
import { useState } from "react";
import type { AnalysedRecord } from "../../api/analysedMatches";
import type { AppTag } from "../../lib/appMatch";
import type { MatchPlayers } from "../analysed/matchPlayers";
import { Card } from "../match/statsUi";
import { positionsText, RatingBadge, RatingBreakdown } from "./RatingBreakdown";
import { useMatchRatings } from "./useMatchRatings";

/** Spec 2550: the match ratings on the library's Player Stats, for accounts with the Player Tags switch only. */
export function MatchRatingsCard({ match, found, called }: { match: { record: AnalysedRecord; analytics: AppTag[] }; found: MatchPlayers; called: (player: string) => string }) {
  const { ratings, loading, failed } = useMatchRatings(match, found, true), [open, setOpen] = useState<string | null>(null);
  const asked = ratings?.questions.length ?? 0;
  return <Card title="Match ratings" sub="Out of 10, judged by the position each played. Only accounts with Player Tags see this.">
    {loading ? <p role="status" className="text-sm text-fg-muted">Working out the ratings…</p>
      : failed || !ratings ? <p className="text-sm text-fg-muted">The ratings could not be worked out for this match.</p>
      : <div className="space-y-3">
        {asked > 0 && <p className="text-xs text-warn">{asked === 1 ? "One player" : `${asked} players`} may have changed position. <Link className="text-accent underline" to={`/player-tags?match=${match.record.id}`}>Settle it in Player Tags</Link>.</p>}
        <ul className="space-y-2">{ratings.players.map(e => <li key={e.player} className="space-y-2">
          <button type="button" aria-expanded={open === e.player} onClick={() => setOpen(o => o === e.player ? null : e.player)} className="flex w-full items-center gap-3 rounded-xl border border-line px-3 py-2 text-left text-sm hover:border-accent">
            <RatingBadge rating={e.rating} /><span className="min-w-0 flex-1"><span className="block truncate font-medium">{called(e.player)}</span><span className="block truncate text-xs text-fg-muted">{positionsText(e.stretches, e.chosen)}</span></span></button>
          {open === e.player && "rating" in e.rating && <RatingBreakdown rated={e.rating} stretches={e.stretches} chosen={e.chosen} called={called(e.player)} />}
        </li>)}</ul>
        <p className="text-xs text-fg-subtle">Positions start as the app&rsquo;s guess from where each player stood after the first kick-off. <Link className="text-accent underline" to={`/player-tags?match=${match.record.id}`}>Set them in Player Tags</Link>.</p>
      </div>}
  </Card>;
}
