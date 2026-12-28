import { Images } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { formatDate } from "../../lib/format";
import { outcome, teamForm, type TeamForm, type VeoTeam } from "../../lib/veoPlayer";
import { TeamBadge } from "../TeamBadge";

const FIRST = 12;

/** Spec 1840: how the team is doing, from the results shown here. */
function Form({ form, club }: { form: TeamForm; club: string }) {
  const facts: [string, string][] = [["Goals a game", String(form.goalsAGame)], ["Clean sheets", String(form.cleanSheets)],
    ...(form.biggestWin ? [["Biggest win", `${form.biggestWin.score!.ours}–${form.biggestWin.score!.theirs} vs ${form.biggestWin.opponent}`] as [string, string]] : [])];
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border border-line bg-ink-850 px-4 py-3">
      <div className="flex items-center gap-3">
        <span className="text-xs text-fg-muted">Form</span>
        <ol aria-label={`${club} form, latest last`} className="flex gap-1.5">
          {form.last.map((r) => <li key={r.game.id} title={`${r.word} ${r.game.score!.ours}–${r.game.score!.theirs} vs ${r.game.opponent}`} className={`grid size-7 place-items-center rounded-md border text-xs font-bold ${r.tone}`}>{r.letter}</li>)}
        </ol>
      </div>
      <dl className="flex min-w-0 flex-wrap gap-x-6 gap-y-2 text-xs">
        {facts.map(([label, value]) => <div key={label} className="flex min-w-0 items-baseline gap-2"><dt className="text-fg-muted">{label}</dt><dd className="truncate text-sm font-semibold tabular-nums">{value}</dd></div>)}
      </dl>
    </div>
  );
}

/** Spec 1670: the club's matches on Veo, newest first, for a player typed in by hand. Veo does not say whose
 *  moment it is, so the panel says these are the team's and counts nothing for the player alone.
 *  `of`: this team's place among the player's, when there is more than one; the first carries the note. */
export function VeoTeamMatches({ team, name, of }: { team: VeoTeam; name: string; of?: number }) {
  const [all, setAll] = useState(false);
  const first = name.trim().split(/\s+/)[0] || name;
  const shown = all ? team.games : team.games.slice(0, FIRST);
  const form = teamForm(team), title = team.club ? `${team.club} on Veo` : "Team matches on Veo";
  return (
    <section aria-label={of === undefined ? "Team matches on Veo" : title} className="panel min-w-0 space-y-4 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-2.5 text-lg font-semibold">{team.club && <TeamBadge name={team.club} size="sm" />}{title}</h2>
        {team.played > 0 && <span className="text-xs text-fg-subtle">{team.played} {team.played === 1 ? "match" : "matches"} · {team.moments.toLocaleString("en-GB")} team moments</span>}
      </div>
      {!of && <p className="max-w-3xl text-sm text-fg-muted">
        Veo does not say which player a moment belongs to, so nothing here is counted for {first} alone: these are the team&rsquo;s matches,
        results and moments. What {first} did is counted separately, in the matches the app has analysed.
      </p>}
      {form && <Form form={form} club={team.club ?? "Team"} />}
      {team.games.length === 0 ? (
        <p className="rounded-xl border border-line p-4 text-sm text-fg-muted">
          No Veo fixtures yet{team.club ? ` for ${team.club}` : ""}. Matches titled &ldquo;Us vs Them&rdquo; appear here once Veo has them.
        </p>
      ) : (
        <ul className="grid min-w-0 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((g) => {
            const r = outcome(g.score), score = g.score ? `${g.score.ours}–${g.score.theirs}` : "No score";
            return (
              <li key={g.id} className="min-w-0">
                <Link to={g.href} aria-label={`vs ${g.opponent}${g.date ? `, ${formatDate(g.date)}` : ""}: ${r ? `${r.word} ${score}` : "no score"}`}
                  className="tile flex min-w-0 items-center gap-3 p-3 transition hover:border-accent/60">
                  <span className="relative grid aspect-video w-20 shrink-0 place-items-center overflow-hidden rounded-lg bg-ink-800">
                    {g.poster ? <img crossOrigin="anonymous" src={g.poster} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" /> : <Images size={18} className="text-fg-subtle" aria-hidden />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex min-w-0 items-center gap-2"><TeamBadge name={g.opponent} size="sm" tone="away" /><span className="truncate text-sm font-semibold">vs {g.opponent}</span></span>
                    <span className="mt-1 block truncate text-xs text-fg-muted">{g.date ? formatDate(g.date) : "Date unknown"} · {g.moments} {g.moments === 1 ? "moment" : "moments"}</span>
                  </span>
                  <span className={`shrink-0 rounded-lg border px-2 py-1 text-sm font-semibold tabular-nums ${r?.tone ?? "border-line text-fg-subtle"}`}>{score}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {team.games.length > FIRST && (
        <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="text-xs font-semibold text-accent hover:underline">
          {all ? "Show fewer matches" : `Show all ${team.games.length} matches`}
        </button>
      )}
    </section>
  );
}
