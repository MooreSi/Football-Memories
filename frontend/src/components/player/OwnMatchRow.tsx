import { Link } from "react-router-dom";
import { trialLink } from "../../api/analysedMatches";
import { fixtureDate, titleAndDate, ukDate } from "../../lib/hudlFixture";
import { OWN_KEYS } from "../../lib/namedPlayer";
import type { OwnMatch } from "../../lib/ownByTeam";
import type { CreditKey } from "../../lib/playerCredits";
import { outcome } from "../../lib/veoPlayer";
import { OURS_FILL } from "../match/statsUi";
import { TeamBadge } from "../TeamBadge";
import { CREDIT_LABEL } from "./CreditsTable";

export const MINUTES = "Minutes, about";
/** OWN_KEYS in its own order, so a screen reader's columns still line up. */
const GROUPS: { name: string; keys: CreditKey[] }[] = [
  { name: "Attack", keys: OWN_KEYS.slice(0, 5) }, { name: "Passing", keys: OWN_KEYS.slice(5, 9) }, { name: "Defending", keys: OWN_KEYS.slice(9) },
];
const GOLD_FILL = "linear-gradient(90deg, #b45309, #facc15 70%, #fef08a)";
/** The most in any one count of each group, over all the player's matches: every bar of a group is on that scale. */
export type Scales = Record<string, number>;
export const scalesOf = (rows: Pick<OwnMatch, "line">[]): Scales =>
  Object.fromEntries(GROUPS.map((g) => [g.name, Math.max(1, ...rows.flatMap((r) => g.keys.map((k) => r.line.counts[k])))]));

/** Spec 1840: one match of the player's own numbers, drawn as a match graphic: the final score between the crests,
 *  then the counts as bars. Each cell's text is its number alone; its label is drawn from `data-label`. */
export function OwnMatchRow({ club, row, scales }: { club: string; row: OwnMatch; scales: Scales }) {
  const { match, line, carried, opponent, score } = row, date = fixtureDate(match.title), result = outcome(score);
  return (
    <div role="row" className="overflow-hidden rounded-[1.25rem] border border-line bg-gradient-to-b from-ink-800/80 to-ink-900/60 lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <div role="presentation" className="flex flex-col justify-center gap-3 border-b border-line bg-ink-850/80 p-4 lg:border-r lg:border-b-0">
        <div role="rowheader" className="space-y-3 text-center">
          <div role="img" aria-label={score ? `${club} ${score.ours}, ${opponent} ${score.theirs}` : `${club} and ${opponent}, no score`} className="flex items-center justify-center gap-3">
            <TeamBadge name={club} size="md" />
            <span aria-hidden className="min-w-20 text-center text-4xl font-bold tracking-tight tabular-nums">{score ? `${score.ours}–${score.theirs}` : <span className="text-sm font-medium tracking-normal text-fg-subtle">No score</span>}</span>
            <TeamBadge name={opponent} size="md" tone="away" />
          </div>
          <div>
            <Link to={trialLink(match.record.id)} className="font-semibold hover:text-accent hover:underline">vs {opponent}</Link>
            <p className="mt-0.5 flex flex-wrap items-center justify-center gap-x-2 text-xs text-fg-subtle">
              {result && <span className={`rounded-md border px-1.5 py-0.5 font-semibold ${result.tone}`}>{result.word}</span>}
              {date && <span>{ukDate(date)}</span>}
            </p>
            {score?.app && <p className="mt-1 text-xs text-fg-subtle">The app counted {score.app.ours}–{score.app.theirs}</p>}
            {score?.counted && <p className="mt-1 text-xs text-fg-subtle">Score counted by the app</p>}
            {carried !== undefined && <p className="mt-1 text-xs text-warn">Name carried over from {carried ? titleAndDate(carried) : "another match"}</p>}
          </div>
        </div>
        <div role="cell" data-label={MINUTES} className="text-center text-xl leading-tight font-bold tabular-nums after:block after:text-[11px] after:font-normal after:text-fg-subtle after:content-[attr(data-label)]">{Math.round(line.seconds / 60)}</div>
      </div>
      <div role="presentation" className="grid min-w-0 gap-x-7 gap-y-5 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
        {GROUPS.map((g) => (
          <div key={g.name} role="presentation" className="min-w-0">
            <p aria-hidden className="mb-2 text-[11px] font-semibold tracking-[0.18em] text-fg-subtle uppercase">{g.name}</p>
            {g.keys.map((k) => <Count key={k} name={k} value={line.counts[k]} max={scales[g.name]} />)}
          </div>
        ))}
      </div>
    </div>
  );
}

function Count({ name, value, max }: { name: CreditKey; value: number; max: number }) {
  const gold = name === "goals" || name === "assists";
  return (
    <div role="cell" data-label={CREDIT_LABEL[name]}
      className="grid min-h-8 grid-cols-[6.75rem_minmax(0,1fr)_2.25rem] items-center gap-2 text-right text-lg font-bold tabular-nums before:text-left before:text-xs before:font-medium before:text-fg-muted before:content-[attr(data-label)]">
      <span aria-hidden className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
        {value > 0 && <span className="block h-full rounded-full" style={{ width: `${Math.max(4, (value / max) * 100)}%`, background: gold ? GOLD_FILL : OURS_FILL }} />}
      </span>
      <span className={value === 0 ? "font-medium text-fg-subtle" : gold ? "text-pin" : ""}>{value}</span>
    </div>
  );
}
