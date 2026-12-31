import { useState } from "react";
import { formatClock } from "../../lib/format";
import { POSITION_LABEL, POSITIONS, type Position } from "../../lib/matchRating";
import type { PlayerRating } from "../../lib/matchRatings";
import type { Stretch } from "../../lib/playerPositions";
import { RatingBadge, RatingBreakdown } from "./RatingBreakdown";

/** Spec 2550: one player's position (from kick-off, then any changes) and rating, in the Player Tags roster. */
export function RosterRating({ entry, called, onChoose, saving }: { entry: PlayerRating; called: string; onChoose: (stretches: Stretch[]) => void; saving: boolean }) {
  const [open, setOpen] = useState(false), first = entry.stretches[0]?.position ?? "", later = entry.stretches.slice(1);
  const start = (p: Position | "") => onChoose(p ? [{ from_s: 0, position: p }, ...later] : []);
  return <div className="space-y-2">
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <label className="flex items-center gap-2 text-fg-muted">At kick-off
        <select aria-label={`Position at kick-off for ${called}`} disabled={saving} value={first} onChange={e => start(e.target.value as Position | "")}
          className="rounded-lg border border-line bg-ink-900 px-2 py-1 text-sm text-fg">
          <option value="">Not set</option>
          {POSITIONS.map(p => <option key={p} value={p}>{POSITION_LABEL[p]}</option>)}</select></label>
      {!entry.chosen && first && <span className="text-fg-subtle">The app&rsquo;s guess from where they played after kick-off: choose to confirm</span>}
      {later.map(s => <span key={s.from_s} className="inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1">then {POSITION_LABEL[s.position].toLowerCase()} from {formatClock(s.from_s)}
        <button type="button" disabled={saving} aria-label={`Take away the change at ${formatClock(s.from_s)} for ${called}`} className="text-fg-subtle hover:text-fg" onClick={() => onChoose(entry.stretches.filter(x => x !== s))}>×</button></span>)}
      <button type="button" aria-expanded={open} disabled={!("rating" in entry.rating)} onClick={() => setOpen(v => !v)} className="ml-auto inline-flex items-center gap-2 rounded-lg px-1 text-fg-muted hover:text-fg disabled:cursor-default">
        <RatingBadge rating={entry.rating} />{"rating" in entry.rating && <span className="underline decoration-dotted">{open ? "Hide how" : "How it was worked out"}</span>}</button>
    </div>
    {open && "rating" in entry.rating && <RatingBreakdown rated={entry.rating} stretches={entry.stretches} chosen={entry.chosen} called={called} />}
  </div>;
}
