import { Images } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { formatDate } from "../../lib/format";
import type { VeoGame, VeoTeam } from "../../lib/veoPlayer";
import { TeamBadge } from "../TeamBadge";

const FIRST = 12;

function result(g: VeoGame): { word: string; tone: string } | null {
  if (!g.score) return null;
  if (g.score.ours > g.score.theirs) return { word: "Won", tone: "border-ok/40 bg-ok/10 text-ok" };
  if (g.score.ours < g.score.theirs) return { word: "Lost", tone: "border-danger/40 bg-danger/10 text-danger" };
  return { word: "Drew", tone: "border-line bg-white/5 text-fg-muted" };
}

/** Spec 1670: the club's matches on Veo, newest first, for a player typed in by hand. Veo does not say whose
 *  moment it is, so the panel says these are the team's and counts nothing for the player alone. */
export function VeoTeamMatches({ team, name }: { team: VeoTeam; name: string }) {
  const [all, setAll] = useState(false);
  const first = name.trim().split(/\s+/)[0] || name;
  const shown = all ? team.games : team.games.slice(0, FIRST);
  return (
    <section aria-label="Team matches on Veo" className="panel min-w-0 space-y-4 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">{team.club ? `${team.club} on Veo` : "Team matches on Veo"}</h2>
        {team.played > 0 && <span className="text-xs text-fg-subtle">{team.played} {team.played === 1 ? "match" : "matches"} · {team.moments.toLocaleString("en-GB")} team moments</span>}
      </div>
      <p className="max-w-3xl text-sm text-fg-muted">
        Veo does not say which player a moment belongs to, so nothing here is counted for {first} alone: these are the team&rsquo;s matches,
        results and moments. Telling the players apart on Veo is being worked on.
      </p>
      {team.games.length === 0 ? (
        <p className="rounded-xl border border-line p-4 text-sm text-fg-muted">
          No Veo fixtures yet{team.club ? ` for ${team.club}` : ""}. Matches titled &ldquo;Us vs Them&rdquo; appear here once Veo has them.
        </p>
      ) : (
        <ul className="grid min-w-0 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((g) => {
            const r = result(g), score = g.score ? `${g.score.ours}–${g.score.theirs}` : "No score";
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
