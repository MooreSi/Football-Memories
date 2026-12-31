import { formatClock } from "../../lib/format";
import { HALF_MINUTES, POSITION_LABEL, RELIABILITY, STATS, type Group, type Rated, type Rating, type Row } from "../../lib/matchRating";
import type { Stretch } from "../../lib/playerPositions";

/* Spec 2550: how a match rating was worked out, row by row. The rows add up to the rating shown, from 6.5; each says
 * what was counted, what an average player in that position did in the same minutes, and how far the film checks
 * trust it. Reference 07 (stats standouts) for the look. */

const GROUPS: Group[] = ["Scoring", "Creating", "Passing", "Defending", "Goalkeeping"];
const sign = (v: number) => v > 0 ? `+${v.toFixed(1)}` : v < 0 ? `−${Math.abs(v).toFixed(1)}` : "0.0";
const one = (v: number) => v >= 10 ? Math.round(v).toString() : v.toFixed(1).replace(/\.0$/, "");

export function positionsText(stretches: Stretch[], chosen: boolean): string {
  if (!stretches.length) return "No position";
  const said = stretches.map((s, i) => i === 0 ? POSITION_LABEL[s.position] : `${POSITION_LABEL[s.position].toLowerCase()} from ${formatClock(s.from_s)}`).join(", then ");
  return chosen ? said : `${said} (the app's guess from the first kick-off)`;
}

/** The rating as a short badge: a number, or why there is none. */
export function RatingBadge({ rating }: { rating: Rating }) {
  if (!("rating" in rating)) return <span className="text-xs text-fg-subtle">{rating.none === "short" ? "Seen too little to rate" : "Not rated"}</span>;
  const r = rating.rating, tone = r >= 7.5 ? "bg-ok/15 text-ok" : r >= 6.5 ? "bg-accent/15 text-accent" : "bg-ink-700 text-fg-muted";
  return <span className={`inline-grid min-w-11 place-items-center rounded-lg px-2 py-1 text-base font-bold tabular-nums ${tone}`} aria-label={`Rating ${r.toFixed(1)} out of 10`}>{r.toFixed(1)}</span>;
}

export function RatingBreakdown({ rated, stretches, chosen, called }: { rated: Rated; stretches: Stretch[]; chosen: boolean; called: string }) {
  const who = POSITION_LABEL[rated.position].toLowerCase(), groups = GROUPS.map(g => [g, rated.rows.filter(r => r.group === g && (r.count > 0 || r.average >= 0.05 || r.shown !== 0))] as const).filter(([, rows]) => rows.length);
  const limit = rated.rows.find(r => r.stat === "limit"), notCounted = STATS.filter(s => RELIABILITY[s].sure === "Not checked yet").map(s => rated.rows.find(r => r.stat === s)?.label).filter(Boolean);
  return <section aria-label={`How ${called}'s rating was worked out`} className="space-y-3 rounded-xl border border-line bg-ink-850 p-3 text-sm">
    <div className="flex items-start gap-3">
      <RatingBadge rating={rated} />
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold">How {called}&rsquo;s {rated.rating.toFixed(1)} was worked out</h3>
        <p className="text-xs text-fg-muted">{positionsText(stretches, chosen)}. Seen for {Math.round(rated.minutes)} minutes.</p>
      </div>
    </div>
    <ol className="list-decimal space-y-1 pl-5 text-xs text-fg-muted">
      <li>Everybody starts at 6.5, an average game for {rated.parts.length > 1 ? "the positions played" : `a ${who}`} in our analysed matches
        ({rated.versus === "position" ? `${rated.games} games at the position` : "too few games at the position yet, so all outfield players"}{rated.format ? `, all ${rated.format}v${rated.format}` : ", games of every size a side"}).</li>
      <li>Each thing the app counted earns points for that position, times how often the film checks found it right.</li>
      <li>Points a minute are compared with an average {rated.parts.length > 1 ? "player in each position" : who} in the same minutes. {Math.round(rated.weight * 100)}% of the difference counts, from {Math.round(rated.minutes)} minutes seen (at {HALF_MINUTES} minutes it would be half).</li>
      <li>Above 6.5 a typical spread between games is a point, below it half a point, and a rough or unchecked stat moves the rating by half a point at most.</li>
    </ol>
    <div className="overflow-x-auto"><table className="w-full min-w-[34rem] text-left text-xs">
      <thead className="text-fg-subtle"><tr><th className="py-1 pr-2 font-medium">What</th><th className="px-2 font-medium tabular-nums">Counted</th><th className="px-2 font-medium tabular-nums">Average {who}</th><th className="px-2 font-medium tabular-nums">Points each</th><th className="px-2 font-medium">How sure</th><th className="pl-2 text-right font-medium tabular-nums">Effect</th></tr></thead>
      <tbody>
        <tr className="border-t border-line"><td className="py-1 pr-2 font-medium" colSpan={5}>Starting point</td><td className="pl-2 text-right font-semibold tabular-nums">6.5</td></tr>
        {groups.map(([group, rows]) => <GroupRows key={group} group={group} rows={rows} />)}
        {limit && <tr className="border-t border-line"><td className="py-1 pr-2" colSpan={5}>{limit.label}</td><td className="pl-2 text-right tabular-nums">{sign(limit.shown)}</td></tr>}
        <tr className="border-t-2 border-line"><td className="py-1.5 pr-2 font-semibold" colSpan={5}>Rating</td><td className="pl-2 text-right text-sm font-bold tabular-nums">{rated.rating.toFixed(1)}</td></tr>
      </tbody></table></div>
    <p className="text-xs text-fg-subtle">The app counts only what it is sure was this player, so the real numbers are usually higher, and the averages are counted the same way.
      {notCounted.length > 0 && ` Not checked on film yet, so counted at half and limited: ${notCounted.join(", ").toLowerCase()}.`} Distance covered is not part of the rating: it says more about how old and grown a player is than how well they played.</p>
  </section>;
}

function GroupRows({ group, rows }: { group: Group; rows: Row[] }) {
  return <>
    <tr className="border-t border-line"><th colSpan={6} className="pt-2 text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">{group}</th></tr>
    {rows.map(r => <tr key={r.stat}>
      <td className="py-1 pr-2">{r.label}</td>
      <td className="px-2 tabular-nums">{one(r.count)}</td>
      <td className="px-2 tabular-nums text-fg-muted">{one(r.average)}</td>
      <td className="px-2 tabular-nums text-fg-muted">{r.points > 0 ? `+${r.points}` : r.points}</td>
      <td className="px-2" title={r.basis}><span className={r.sure === "Sure" ? "text-ok" : r.sure === "Mostly right" ? "text-fg" : "text-fg-subtle"}>{r.sure}</span>{r.capped && <span className="text-fg-subtle"> (limited)</span>}</td>
      <td className={`pl-2 text-right tabular-nums ${r.shown > 0 ? "text-ok" : r.shown < 0 ? "text-warn" : "text-fg-subtle"}`}>{sign(r.shown)}</td>
    </tr>)}
  </>;
}
