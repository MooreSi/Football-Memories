import { useState, type ReactNode } from "react";
import type { AppTag } from "../../lib/appMatch";
import { CREDIT_KEYS, type CreditKey, type Credits } from "../../lib/playerCredits";

export const CREDIT_LABEL: Record<CreditKey, string> = { passes: "Passes", received: "Received", crosses: "Crosses", finalThird: "Into final third",
  goals: "Goals", shots: "Shots", onTarget: "On target", assists: "Assists", chances: "Chances made", won: "Ball won", saves: "Saves",
  tackles: "Tackles", interceptions: "Interceptions" };
const LABEL = CREDIT_LABEL;
/** Always the goalkeeper's, so there is no total to compare with. */
export const NO_TOTAL: ReadonlySet<CreditKey> = new Set(["saves"]);

/** Each player's counts (specs 1540 and 1600); a count opens its moments, each drawn by `moment`.
 *  `minutes`: seconds on the pitch, for a first column of minutes. */
export function CreditsTable({ credits, called, moment, mine = "", name = "", minutes, columns = CREDIT_KEYS }: {
  credits: Credits; called: (player: string) => string; moment: (tag: AppTag) => ReactNode; mine?: string; name?: string; minutes?: Map<string, number>; columns?: readonly CreditKey[];
}) {
  const [open, setOpen] = useState<{ player: string; key: CreditKey } | null>(null);
  const shown = open ? credits.lines.find(l => l.player === open.player)?.[open.key] ?? [] : [];
  return <>
    <div className="overflow-x-auto"><table className="w-full text-sm whitespace-nowrap tabular-nums">
      <thead><tr className="text-left text-xs text-fg-muted"><th scope="col" className="py-1 font-normal">Player</th>{minutes && <th scope="col" className="px-2 text-right font-normal">Minutes, about</th>}{columns.map(k => <th key={k} scope="col" className="px-2 text-right font-normal">{LABEL[k]}</th>)}</tr></thead>
      <tbody>{credits.lines.map(l => <tr key={l.player} className={`border-t border-line ${l.player === mine ? "bg-accent/10" : ""}`}>
        <th scope="row" className="py-1.5 text-left font-semibold">{called(l.player)}{l.player === mine && <span className="ml-2 text-xs font-normal text-accent">{name}</span>}</th>
        {minutes && <td className="px-2 text-right">{minutes.has(l.player) ? Math.round(minutes.get(l.player)! / 60) : "–"}</td>}
        {columns.map(k => { const on = open?.player === l.player && open.key === k;
          return <td key={k} className="px-2 text-right">{l[k].length ? <button type="button" aria-expanded={on} aria-label={`${called(l.player)}, ${LABEL[k].toLowerCase()}: ${l[k].length}, show the moments`}
            onClick={() => setOpen(on ? null : { player: l.player, key: k })} className={`rounded-lg px-2 py-0.5 hover:text-accent ${on ? "bg-accent/20 text-accent" : ""}`}>{l[k].length}</button> : <span className="px-2 text-fg-subtle">0</span>}</td>; })}
      </tr>)}</tbody>
      <tfoot><tr className="border-t border-line text-xs text-fg-muted"><th scope="row" className="py-1.5 text-left font-normal">Player known</th>{minutes && <td />}{columns.map(k => <td key={k} className="px-2 text-right">{NO_TOTAL.has(k) ? "–" : `${credits[k].credited} of ${credits[k].all}`}</td>)}</tr></tfoot>
    </table></div>
    {open && shown.length > 0 && <div role="group" aria-label={`${called(open.player)}, ${LABEL[open.key].toLowerCase()}`} className="flex flex-wrap gap-2">{shown.map(moment)}</div>}
  </>;
}
