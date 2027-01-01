import { useQuery, type Query } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { ANALYSED_BASE } from "../../api/analysedMatches";
import { LOOK_MS } from "../../api/followTrials";
import { fixtureDate, fixtureParts, ukDate } from "../../lib/hudlFixture";
import type { Baselines } from "../../lib/matchRating";
import { namedFromKept, ratingSummary, type KeptRatings, type NamedRating } from "../../lib/matchRatings";
import { read } from "../analysed/matchPlayers";
import { useLabIdentity } from "../PlayerLabAccess";
import { Figure } from "../match/statsUi";
import { positionsText, RatingBadge, RatingBreakdown } from "../playerTags/RatingBreakdown";
import { BASELINES } from "../playerTags/useMatchRatings";
import { useNamedNumbers } from "./useNamedNumbers";

/* Spec 2570 (owner, 31 December 2026): "add ratings over all games to My Player". The player's rating in every
 * analysed match where a number carries his name, worked out the way Player Tags rates a match (spec 2550), with the
 * average and best. Accounts with the Player Tags switch only (decision 048).
 * Spec 2580 (owner, 1 January 2027): "loading the match ratings each time takes too long". The server works every
 * match's ratings out once, with its player numbers, and again when the match is reanalysed, the counting code changes
 * or a position is chosen; this page only reads them.
 * Spec 2600 (owner, 1 January 2027): "Postgres table". The gateway keeps them in its database, and this page reads
 * every match's in one request. */

/** A game: `rated` null while it is still being worked out, "failed" where it could not be. */
export type RatedGame = { id: string; title: string; date: string; rated: NamedRating | null | "failed" };
/** What the gateway answers: the ratings last worked out (null for none yet), as `savedNumbers` answers the numbers. */
export type KeptAnswer = { current: boolean; overdue: boolean; ratings: KeptRatings | null };
const LOOK_AGAIN_MS = 4_000;

type KeptAnswers = Record<string, KeptAnswer>;

async function load(ids: string[]): Promise<KeptAnswers> {
  const data = await read(`${ANALYSED_BASE}/ratings?${ids.map(id => `ids=${encodeURIComponent(id)}`).join("&")}`) as { matches?: unknown } | null;
  if (!data?.matches || typeof data.matches !== "object") throw new Error("ratings unreadable");
  const out: KeptAnswers = {};
  for (const [id, a] of Object.entries(data.matches as Record<string, Partial<KeptAnswer> | null>)) {
    if (typeof a?.current === "boolean") out[id] = { current: a.current, overdue: a.overdue === true, ratings: a.ratings ?? null };
  }
  return out;
}
/** Every match's ratings in one request, asked again every few seconds while any is being worked out. */
export const savedRatingsQuery = (ids: string[]) => ({ queryKey: ["player-ratings", ...ids], queryFn: () => load(ids), retry: false, staleTime: 30_000,
  enabled: ids.length > 0,
  refetchInterval: ({ state: { data } }: Query<KeptAnswers>) => !data ? false as const
    : Object.values(data).every(a => a.current || a.overdue) ? LOOK_MS : LOOK_AGAIN_MS });

/** One game's rating for the numbers carrying the name. The last kept is shown while a changed match is worked out again. */
export function gameRated(kept: KeptAnswer | undefined, failed: boolean, ids: string[], base: Baselines): NamedRating | null | "failed" {
  if (kept?.ratings) return namedFromKept(kept.ratings, ids, base);
  return failed || kept?.overdue ? "failed" : null;
}

export function RatingsOverGames({ name }: { name: string }) {
  const tagger = !!useLabIdentity("player_tags").data;
  return tagger ? <Ratings name={name} /> : null;
}

function Ratings({ name }: { name: string }) {
  const { rows } = useNamedNumbers(name);
  const ids = [...new Set(rows.map(r => r.match.record.id))].sort();
  const kept = useQuery(savedRatingsQuery(ids));
  if (!rows.length) return null;
  const games: RatedGame[] = rows.map(r => {
    const parts = fixtureParts(r.match.title, r.match.team), date = fixtureDate(r.match.title), id = r.match.record.id;
    // A match the answer leaves out is one the gateway could not give: not one to wait for.
    const answer = kept.data?.[id], failed = kept.isError || (kept.data !== undefined && !answer);
    return { id, title: parts ? `vs ${parts.opponent}` : r.match.title, date: date ? ukDate(date) : "",
      rated: gameRated(answer, failed, r.line.players, BASELINES) };
  });
  return <RatingsOverGamesView first={name.trim().split(/\s+/)[0] || name} games={games} />;
}

export function RatingsOverGamesView({ first, games }: { first: string; games: RatedGame[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const done = games.flatMap(g => g.rated && g.rated !== "failed" ? [g.rated] : []), sum = ratingSummary(done.map(r => r.rating));
  const working = games.filter(g => g.rated === null).length, guessed = done.filter(r => !r.chosen).length;
  return <section aria-label="Match ratings over all games" className="panel min-w-0 space-y-4 p-5">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="text-lg font-semibold">{first}&rsquo;s match ratings</h2>
      <span className="text-xs text-fg-subtle">Out of 10, by position. Only accounts with Player Tags see this.</span>
    </div>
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
  </section>;
}
