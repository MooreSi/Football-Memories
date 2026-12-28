import { Link } from "react-router-dom";
import { trialLink, type TrialMatch } from "../../api/analysedMatches";
import { fixtureDate, fixtureParts, ukDate } from "../../lib/hudlFixture";
import { useScoreCorrections } from "../../lib/matchScore";
import { OWN_KEYS } from "../../lib/namedPlayer";
import { ownByTeam, type OwnTeam } from "../../lib/ownByTeam";
import { Figure } from "../match/statsUi";
import { TeamBadge } from "../TeamBadge";
import { CREDIT_LABEL } from "./CreditsTable";
import { useMarkSeen } from "./analysedSeen";
import { MINUTES, OwnMatchRow, type Scales, scalesOf } from "./OwnMatchRow";
import { useNamedNumbers } from "./useNamedNumbers";

const versus = (m: TrialMatch) => { const parts = fixtureParts(m.title, m.team); return parts ? `vs ${parts.opponent}` : m.title; };
const dated = (m: TrialMatch) => { const date = fixtureDate(m.title); return date ? ukDate(date) : ""; };
const HEADLINES = ["goals", "assists", "shots", "passes"] as const;
const SUMMED = [["goals", "goal", "goals"], ["assists", "assist", "assists"], ["passes", "pass", "passes"]] as const;
const HINT_MATCHES = 3;
const NO_CLUBS: string[] = [];
const minutes = (seconds: number) => Math.round(seconds / 60);
/** "2.5 a match", said only where there is more than one match to average. */
const each = (total: number, matches: number) => (matches > 1 ? `${Number((total / matches).toFixed(1))} a match` : "Counted by the app");

/** Spec 1680: the player's own numbers from the matches the app analysed, wherever a numbered player was
 *  given this name in the match's Player Stats. The counts are that tab's own. Spec 1840: split by the player's
 *  teams (`clubs`), each match with its final score. `hint`: with nobody named yet, say how (for a library
 *  whose player has nothing else of their own). */
export function NamedInMatches({ name, hint = false, clubs = NO_CLUBS, playerId }: { name: string; hint?: boolean; clubs?: string[]; /** Whose page this is: what it shows is then no longer new (spec 1910). */ playerId?: number }) {
  const { matches, rows, working, ready, totals } = useNamedNumbers(name), first = name.trim().split(/\s+/)[0] || name;
  const corrections = useScoreCorrections();
  useMarkSeen(playerId, rows);
  if (!matches.length || !ready) return null;
  if (!rows.length && !working) return hint ? <HowTo matches={matches.slice(0, HINT_MATCHES)} name={name} first={first} /> : null;
  const teams = ownByTeam(rows, clubs, corrections.data), scales = scalesOf(rows), played = rows.reduce((n, r) => n + r.line.seconds, 0);
  return <section aria-label="Own numbers from analysed matches" className="panel min-w-0 space-y-5 p-5">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="text-lg font-semibold">{first}&rsquo;s own numbers</h2>
      <span className="text-xs text-fg-subtle">From matches the app analysed</span>
    </div>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      <Figure name="Matches" value={rows.length} note="Where named" />
      <Figure name="Minutes" value={minutes(played)} note="About" />
      {HEADLINES.map(key => <Figure key={key} name={CREDIT_LABEL[key]} value={totals[key]} note={each(totals[key], rows.length)} />)}
    </div>
    {teams.map(team => <TeamBlock key={team.club} team={team} scales={scales} />)}
    {working > 0 && <p role="status" className="text-sm text-fg-muted">Working out who did what in {working === 1 ? "1 match" : `${working} matches`}…</p>}
    <p className="max-w-3xl text-xs text-fg-subtle">Counted from the video by the app, unconfirmed, for the player given the name {name} in each match&rsquo;s Player Stats. A moment counts only when the app is sure
      who it was, so these are lower than the true totals. On target is an estimate. The longest bar in each group is {first}&rsquo;s highest count in any of these matches. Open a match to watch each moment.</p>
  </section>;
}

/** A table to a screen reader; to the eye each match is a graphic that fits a phone without scrolling sideways. */
function TeamBlock({ team, scales }: { team: OwnTeam; scales: Scales }) {
  const { club, rows, totals } = team, scored = team.won + team.drawn + team.lost;
  return <div className="space-y-3">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line pt-5">
      <TeamBadge name={club} size="sm" />
      <h3 className="mr-auto text-base font-semibold">{club}</h3>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-muted tabular-nums">
        <span><b className="text-sm text-fg">{rows.length}</b> {rows.length === 1 ? "match" : "matches"}</span>
        {scored > 0 && <span><b className="text-sm text-fg">{team.won}-{team.drawn}-{team.lost}</b> won, drawn, lost</span>}
        {SUMMED.map(([k, one, more]) => <span key={k}><b className="text-sm text-fg">{totals[k]}</b> {totals[k] === 1 ? one : more}</span>)}
      </p>
    </div>
    <div role="table" aria-label={`${club}, match by match`}>
      <div role="rowgroup" className="sr-only"><div role="row"><span role="columnheader">Match</span><span role="columnheader">{MINUTES}</span>
        {OWN_KEYS.map(k => <span key={k} role="columnheader">{CREDIT_LABEL[k]}</span>)}</div></div>
      <div role="rowgroup" className="space-y-3">{rows.map(row => <OwnMatchRow key={row.match.id} club={club} row={row} scales={scales} />)}</div>
    </div>
  </div>;
}

function HowTo({ matches, name, first }: { matches: TrialMatch[]; name: string; first: string }) {
  return <section aria-label="Own numbers from analysed matches" className="panel min-w-0 space-y-3 p-5">
    <h2 className="text-lg font-semibold">{first}&rsquo;s own numbers</h2>
    <p className="max-w-3xl text-sm text-fg-muted">Nothing is counted for {first} alone yet. In a match the app analysed the players have numbers: open its Player Stats, choose Name players
      and give {first}&rsquo;s number the name {name}. Their goals, shots and passes from that match then show here.</p>
    <ul className="flex flex-wrap gap-2">{matches.map(m => <li key={m.id}><Link to={trialLink(m.record.id)} className="tile inline-flex min-h-9 items-center gap-2 px-3 text-sm hover:border-accent/60">
      {versus(m)}{dated(m) && <span className="text-xs text-fg-subtle">{dated(m)}</span>}</Link></li>)}</ul>
  </section>;
}
