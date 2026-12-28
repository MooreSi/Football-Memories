import { BookOpen } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { countOf, ownSeasons, type OwnMatchMoments, progress } from "../../lib/ownMoments";
import type { CreditKey } from "../../lib/playerCredits";
import { OURS_COLUMN } from "../match/statsUi";
import { CREDIT_LABEL } from "./CreditsTable";

type Key = CreditKey | "minutes";
const KEYS: Key[] = ["minutes", "passes", "won", "shots", "goals", "assists", "chances", "crosses", "saves"];
const LABEL = (k: Key) => k === "minutes" ? "Minutes" : CREDIT_LABEL[k];
const LAST = 20;

/** Spec 1920: the season in words, and one count match by match against the player's own average. */
export function OwnSeasonPanel({ matches, first }: { matches: OwnMatchMoments[]; first: string }) {
  const seasons = ownSeasons(matches, first), [picked, setPicked] = useState<string>(), [key, setKey] = useState<Key>("passes");
  const season = seasons.find(s => s.season === picked) ?? seasons[0];
  if (!season) return null;
  const of = matches.filter(m => m.season === season.season), keys = KEYS.filter(k => k === "minutes" || of.some(m => countOf(m, k) > 0));
  const shown = keys.includes(key) ? key : "minutes", { points, average } = progress(of, shown), last = points.slice(-LAST), max = Math.max(1, average, ...last.map(p => p.value));
  return <section aria-label="Season so far" className="panel min-w-0 space-y-5 p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><BookOpen size={18} className="text-accent" aria-hidden />{first}&rsquo;s {season.season}</h2>
      {seasons.length > 1 && <div role="group" aria-label="Season of the story" className="flex flex-wrap gap-1.5">{seasons.map(s => <button key={s.season} type="button" aria-pressed={s === season} onClick={() => setPicked(s.season)}
        className={`min-h-9 rounded-full px-3 text-xs font-semibold ${s === season ? "bg-accent text-ink-950" : "border border-line text-fg-muted hover:text-fg"}`}>{s.season}</button>)}</div>}
    </div>
    <p className="max-w-4xl rounded-2xl border border-line bg-linear-to-br from-accent/10 to-transparent p-4 text-[15px] leading-relaxed">{season.text}</p>
    <div className="space-y-4">
      <div role="group" aria-label="What to follow" className="flex flex-wrap gap-2">{keys.map(k => <button key={k} type="button" aria-pressed={k === shown} onClick={() => setKey(k)}
        className={`min-h-9 rounded-lg border px-3 text-sm ${k === shown ? "border-accent bg-accent/10 font-semibold text-fg" : "border-line text-fg-muted hover:text-fg"}`}>{LABEL(k)}</button>)}</div>
      <p className="text-sm text-fg-muted">Average {average} a match</p>
      <div className="relative">
        <ol aria-label={`${LABEL(shown)} match by match, oldest to newest`} className="flex h-44 items-end gap-1.5">{last.map(({ match, value }) => <li key={match.id} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
          <span className={`text-sm font-semibold tabular-nums ${value > average ? "text-accent" : ""}`}>{value}</span>
          <div className="flex min-h-0 w-full flex-1 items-end justify-center">
            <Link to={`/analysed/${encodeURIComponent(match.record)}`} aria-label={`${value} ${LABEL(shown).toLowerCase()} vs ${match.opponent}`} title={`vs ${match.opponent}`}
              className="w-full max-w-10 rounded-t-md rounded-b-sm transition hover:brightness-125" style={{ height: `${Math.max(3, (value / max) * 100)}%`, background: OURS_COLUMN, opacity: value >= average ? 1 : 0.55 }} /></div>
          <span className="w-full truncate text-center text-[11px] text-fg-muted" title={match.opponent}>{match.opponent}</span>
          <span className="w-full truncate text-center text-[10px] text-fg-subtle">{match.date && new Date(`${match.date}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
        </li>)}</ol>
      </div>
      <p className="text-xs text-fg-subtle">Bright bars are at or above {first}&rsquo;s own average. The app counts a moment only when it is sure who it was, so a match it could follow less well shows lower.</p>
    </div>
  </section>;
}
