import { FORMATS } from "../../lib/playerPositions";
import type { MatchFormat as Format } from "../../lib/matchRatings";
import { Button } from "../ui/Button";

/* Spec 2550 (owner, 31 December 2026): "whether the game is 5v5, 7v7, 9v9, 11v11 etc by understanding how many players
 * are on each team; if unsure you can add this query into the app for the user to change". The app counts how many of
 * ours were on the pitch together; when that count is unsteady or fits no format it asks. A match is rated against
 * games of the same size. */

const SIZES = [3, 4, 5, 6, 7, 8, 9, 10, 11];
const vs = (n: number) => `${n}v${n}`;

export function MatchFormat({ format, onChoose, saving }: { format: Format; onChoose: (players: number | null) => void; saving: boolean }) {
  const ask = !format.chosen && !format.sure;
  const choose = <select aria-label="Players a side" className="rounded-lg border border-line bg-ink-850 px-2 py-1 text-xs" disabled={saving}
    value={format.chosen ? String(format.players) : ""} onChange={e => onChoose(e.target.value ? Number(e.target.value) : null)}>
    <option value="">{format.players ? `App's count (${vs(format.players)})` : "Not known"}</option>
    {SIZES.map(n => <option key={n} value={n}>{vs(n)}</option>)}
  </select>;
  if (ask) return <section className="space-y-2 rounded-xl border border-pin/60 bg-ink-850 p-2 text-sm" aria-label="How many a side?">
    <p><span className="font-semibold">How many a side was this match?</span> The app saw {format.seen} of ours on the pitch together
      most of the time{format.players ? `, so it guessed ${vs(format.players)}` : ""}, but is not sure. Players are rated against games of the same size.</p>
    <div className="flex flex-wrap items-center gap-2">
      {FORMATS.map(n => <Button key={n} className="px-2 py-1 text-xs" disabled={saving} onClick={() => onChoose(n)}>{vs(n)}</Button>)}
      {choose}
    </div>
  </section>;
  return <p className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
    <span className="min-w-0 flex-1">{format.players ? format.chosen ? `${vs(format.players)}, as you chose.` : `${vs(format.players)}, from the ${format.seen} of ours the app saw on the pitch together.` : "How many a side is not known."} Players are rated against games of the same size.</span>
    {choose}
  </p>;
}
