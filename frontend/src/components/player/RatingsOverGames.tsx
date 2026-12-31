import { useQueries } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { fixtureDate, fixtureParts, ukDate } from "../../lib/hudlFixture";
import { NO_POSITIONS, positionsQuery } from "../../lib/matchPositions";
import { nameKey } from "../../lib/matchPlayerNames";
import { namedRating, ratingSummary, type NamedRating } from "../../lib/matchRatings";
import type { Saved, Settled } from "../../lib/playerPositions";
import { libraryPlayersQuery } from "../analysed/matchPlayers";
import { useLabIdentity } from "../PlayerLabAccess";
import { Figure } from "../match/statsUi";
import { positionsText, RatingBadge, RatingBreakdown } from "../playerTags/RatingBreakdown";
import { BASELINES } from "../playerTags/useMatchRatings";
import { Button } from "../ui/Button";
import { inTurn, useNamedNumbers } from "./useNamedNumbers";

/* Spec 2570 (owner, 31 December 2026): "add ratings over all games to My Player". The player's rating in every
 * analysed match where a number carries his name, worked out the way Player Tags rates a match (spec 2550), with the
 * average and best. Accounts with the Player Tags switch only (decision 048). */

/** A game: `rated` null while it is still being worked out, "failed" where it could not be. */
export type RatedGame = { id: string; title: string; date: string; rated: NamedRating | null | "failed" };

export function RatingsOverGames({ name }: { name: string }) {
  const tagger = !!useLabIdentity("player_tags").data;
  return tagger ? <Ratings name={name} /> : null;
}

function Ratings({ name }: { name: string }) {
  const { rows } = useNamedNumbers(name), [started, setStarted] = useState(false);
  const found = useQueries({ queries: rows.map(r => { const q = libraryPlayersQuery(r.match); return { ...q, enabled: started && q.enabled, queryFn: () => inTurn(q.queryFn) }; }) });
  const held = useQueries({ queries: rows.map(r => positionsQuery(r.match.record.id, started)) });
  if (!rows.length) return null;
  const games: RatedGame[] = rows.map((r, i) => {
    const f = found[i], h = held[i], parts = fixtureParts(r.match.title, r.match.team), date = fixtureDate(r.match.title);
    const base = { id: r.match.record.id, title: parts ? `vs ${parts.opponent}` : r.match.title, date: date ? ukDate(date) : "" };
    if (f?.isError || h?.isError) return { ...base, rated: "failed" };
    if (!f?.data || !h?.data) return { ...base, rated: null };
    const kept = h.data ?? NO_POSITIONS, ids = r.line.players, run = f.data.run;
    const mine = <T,>(all: Record<string, T>) => Object.fromEntries(ids.flatMap(p => all[nameKey(p, run)] ? [[p, all[nameKey(p, run)]]] : [])) as Record<string, T>;
    return { ...base, rated: namedRating(f.data, r.match.analytics, ids, mine(kept.positions) as Saved, mine(kept.settled) as Settled, BASELINES, kept.format) };
  });
  return <RatingsOverGamesView first={name.trim().split(/\s+/)[0] || name} name={name} games={games} started={started} onStart={() => setStarted(true)} />;
}

export function RatingsOverGamesView({ first, name, games, started, onStart }: { first: string; name: string; games: RatedGame[]; started: boolean; onStart: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const done = games.flatMap(g => g.rated && g.rated !== "failed" ? [g.rated] : []), sum = ratingSummary(done.map(r => r.rating));
  const working = games.filter(g => g.rated === null).length, guessed = done.filter(r => !r.chosen).length;
  return <section aria-label="Match ratings over all games" className="panel min-w-0 space-y-4 p-5">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="text-lg font-semibold">{first}&rsquo;s match ratings</h2>
      <span className="text-xs text-fg-subtle">Out of 10, by position. Only accounts with Player Tags see this.</span>
    </div>
    {!started ? <div className="space-y-2">
      <p className="max-w-3xl text-sm text-fg-muted">{first}&rsquo;s rating in each match the app analysed where a number carries the name {name}, judged by the position played, the way Player Tags rates a match. Working it out takes a few seconds a match.</p>
      <Button onClick={onStart}>Work out {first}&rsquo;s ratings in {games.length === 1 ? "1 match" : `${games.length} matches`}</Button>
    </div> : <>
      <div role="group" aria-label="Over all games" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Figure name="Average" value={sum.average === null ? "–" : sum.average.toFixed(1)} note={sum.games === 1 ? "1 game rated" : `${sum.games} games rated`} />
        <Figure name="Best" value={sum.best === null ? "–" : sum.best.toFixed(1)} note="One match" />
        <Figure name="Matches" value={games.length} note="Where named" />
      </div>
      {working > 0 && <p role="status" className="text-sm text-fg-muted">Working out {working === 1 ? "1 match" : `${working} matches`}…</p>}
      <ul className="space-y-2">{games.map(g => <li key={g.id} aria-label={g.title} className="space-y-2">
        {g.rated === null ? <p className="rounded-xl border border-line px-3 py-2 text-sm text-fg-muted">{g.title} <span className="text-xs">{g.date}</span>: working out…</p>
          : g.rated === "failed" ? <p className="rounded-xl border border-line px-3 py-2 text-sm text-fg-muted">{g.title} <span className="text-xs">{g.date}</span>: could not be worked out.</p>
          : <><button type="button" aria-expanded={open === g.id} onClick={() => setOpen(o => o === g.id ? null : g.id)} className="flex w-full items-center gap-3 rounded-xl border border-line px-3 py-2 text-left text-sm hover:border-accent">
              <RatingBadge rating={g.rated.rating} />
              <span className="min-w-0 flex-1"><span className="block truncate font-medium">{g.title} <span className="text-xs font-normal text-fg-subtle">{g.date}</span></span>
                <span className="block truncate text-xs text-fg-muted">{positionsText(g.rated.stretches, g.rated.chosen)}{g.rated.format ? ` · ${g.rated.format}v${g.rated.format}` : ""}</span></span>
              {"rating" in g.rated.rating && <span className="text-xs text-accent">{open === g.id ? "Hide how" : "How"}</span>}
            </button>
            {g.rated.questions > 0 && <p className="text-xs text-warn">{first} may have changed position in this match. <Link className="text-accent underline" to={`/player-tags?match=${g.id}`}>Settle it in Player Tags</Link>.</p>}
            {open === g.id && "rating" in g.rated.rating && <RatingBreakdown rated={g.rated.rating} stretches={g.rated.stretches} chosen={g.rated.chosen} called={first} />}</>}
      </li>)}</ul>
      <p className="max-w-3xl text-xs text-fg-subtle">Each game is compared with an average player in the same position over the published matches; 6.5 is an average game. {guessed > 0 ? `In ${guessed === 1 ? "1 game" : `${guessed} games`} the position is still the app's guess from the first kick-off: set it in Player Tags. ` : ""}A game where {first} was seen under 10 minutes is not rated.</p>
    </>}
  </section>;
}
