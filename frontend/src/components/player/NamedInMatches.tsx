import { useQueries } from "@tanstack/react-query";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { trialLink, useTrialMatches, type TrialMatch } from "../../api/analysedMatches";
import { fixtureDate, fixtureParts, ukDate } from "../../lib/hudlFixture";
import { matchNamesQuery } from "../../lib/matchPlayerNames";
import { OWN_KEYS, ownLine, ownTotals, sameName, type OwnLine } from "../../lib/namedPlayer";
import { ENOUGH, libraryPlayersQuery } from "../analysed/matchPlayers";
import { Figure } from "../match/statsUi";
import { CREDIT_LABEL } from "./CreditsTable";

/** Working out a match's players takes a few seconds of this page's time, so the matches take turns. */
let last: Promise<unknown> = Promise.resolve();
const inTurn = <T,>(work: () => Promise<T>): Promise<T> => { const run = last.then(work, work); last = run.catch(() => undefined); return run; };

const when = (m: TrialMatch) => fixtureDate(m.title)?.getTime() ?? Date.parse(m.record.created_at);
const versus = (m: TrialMatch) => { const parts = fixtureParts(m.title, m.team); return parts ? `vs ${parts.opponent}` : m.title; };
const dated = (m: TrialMatch) => { const date = fixtureDate(m.title); return date ? ukDate(date) : ""; };
const HEADLINES = ["goals", "shots", "passes"] as const;
const HINT_MATCHES = 3;
const MINUTES = "Minutes, about";

/** Spec 1680: the player's own numbers from the matches the app analysed, wherever a numbered player was
 *  given this name in the match's Player Stats. The counts are that tab's own. `hint`: with nobody named
 *  yet, say how (for a library whose player has nothing else of their own). */
export function NamedInMatches({ name, hint = false }: { name: string; hint?: boolean }) {
  const trials = useTrialMatches().data;
  // Newest first. A Hudl match the app analysed has no numbered players.
  const matches = useMemo(() => (trials ?? []).filter(t => t.record.match.provider !== "hudl").sort((a, b) => when(b) - when(a)), [trials]);
  const named = useQueries({ queries: matches.map(m => matchNamesQuery(m)) });
  const mine = matches.flatMap((match, i) => { const names = named[i]?.data?.names;
    return names && Object.values(names).some(n => sameName(n, name)) ? [{ match, names }] : []; });
  const players = useQueries({ queries: mine.map(({ match }) => { const q = libraryPlayersQuery(match); return { ...q, queryFn: () => inTurn(q.queryFn) }; }) });
  const rows = mine.flatMap(({ match, names }, i) => { const found = players[i]?.data, line = found && found.share >= ENOUGH ? ownLine(found, names, name) : null;
    return line ? [{ match, line }] : []; });
  const working = players.filter(q => q.isPending).length, first = name.trim().split(/\s+/)[0] || name;
  if (!matches.length || named.some(q => q.isPending)) return null;
  if (!rows.length && !working) return hint ? <HowTo matches={matches.slice(0, HINT_MATCHES)} name={name} first={first} /> : null;
  const totals = ownTotals(rows.map(r => r.line));
  return <section aria-label="Own numbers from analysed matches" className="panel min-w-0 space-y-4 p-5">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="text-lg font-semibold">{first}&rsquo;s own numbers</h2>
      <span className="text-xs text-fg-subtle">From matches the app analysed</span>
    </div>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Figure name="Matches" value={rows.length} note="Where named" />
      {HEADLINES.map(key => <Figure key={key} name={CREDIT_LABEL[key]} value={totals[key]} note="Counted by the app" />)}
    </div>
    {/* A table to a screen reader; to the eye each match is a card whose cells carry their own label, so it
        fits a phone without scrolling sideways. */}
    {rows.length > 0 && <div role="table" aria-label="Own numbers, match by match">
      <div role="rowgroup" className="sr-only"><div role="row"><span role="columnheader">Match</span><span role="columnheader">{MINUTES}</span>
        {OWN_KEYS.map(k => <span key={k} role="columnheader">{CREDIT_LABEL[k]}</span>)}</div></div>
      <div role="rowgroup" className="space-y-2">{rows.map(({ match, line }) => <Row key={match.id} match={match} line={line} />)}</div>
    </div>}
    {working > 0 && <p role="status" className="text-sm text-fg-muted">Working out who did what in {working === 1 ? "1 match" : `${working} matches`}…</p>}
    <p className="max-w-3xl text-xs text-fg-subtle">Counted from the video by the app, unconfirmed, for the player given the name {name} in each match&rsquo;s Player Stats. A moment counts only when the app is sure
      who it was, so these are lower than the true totals. On target is an estimate. Open a match to watch each moment.</p>
  </section>;
}

const CELL = "min-w-0 text-lg font-semibold tabular-nums after:block after:text-[11px] after:leading-tight after:font-normal after:text-fg-subtle after:content-[attr(data-label)]";
function Row({ match, line }: { match: TrialMatch; line: OwnLine }) {
  return <div role="row" className="rounded-xl border border-line bg-ink-850 p-3 sm:p-4">
    <div role="rowheader" className="mb-3 flex flex-wrap items-baseline gap-x-2"><Link to={trialLink(match.record.id)} className="font-semibold hover:text-accent hover:underline">{versus(match)}</Link>
      {dated(match) && <span className="text-xs text-fg-subtle">{dated(match)}</span>}</div>
    <div role="presentation" className="grid grid-cols-3 gap-x-3 gap-y-3 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-12">
      <div role="cell" data-label={MINUTES} className={CELL}>{Math.round(line.seconds / 60)}</div>
      {OWN_KEYS.map(k => <div key={k} role="cell" data-label={CREDIT_LABEL[k]} className={`${CELL} ${line.counts[k] ? "" : "text-fg-subtle"}`}>{line.counts[k]}</div>)}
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
