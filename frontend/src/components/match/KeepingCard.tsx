import { bothKnown, KEEPING_ESTIMATE_NOTE, type MatchKeeping } from "../../lib/keeping";
import { Card, Legend, VersusBar } from "./statsUi";

/** Spec 1450 (owner, 22 December 2026): both teams' goalkeeping side by side, in the Key match stats look
 *  (reference 04). Nothing where either keeper's saves are not known. */
export function KeepingCard({ keeping, ours, theirs }: { keeping: MatchKeeping | null | undefined; ours: string; theirs: string }) {
  if (!bothKnown(keeping)) return null;
  const { ours: us, theirs: them } = keeping;
  const rows = [
    { label: "Shots saved", own: us.saves!, opponent: them.saves! }, { label: "Shots faced", own: us.faced!, opponent: them.faced! },
    { label: "Goals conceded", own: us.conceded, opponent: them.conceded },
    ...(us.pct !== null && them.pct !== null ? [{ label: "Save rate %", own: us.pct, opponent: them.pct }] : []),
  ];
  return <Card title="Goalkeeping" sub="Each team's keepers together">
    <div className="-mt-2 mb-5"><Legend ours={ours} theirs={theirs} /></div>
    <div role="group" aria-label="Goalkeeping, both teams">
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">{rows.map(r => <VersusBar key={r.label} row={r} ours={ours} theirs={theirs} />)}</div>
      <p className="mt-4 text-xs text-fg-subtle">Shots faced are saves and goals conceded. {keeping.estimated ? KEEPING_ESTIMATE_NOTE : "Saves are the other side's tagged shots on target that were not goals, or the count you saved."}</p>
    </div>
  </Card>;
}
