import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Eye, Goal, Heart, ListOrdered, Shield, Sparkles, Star, Trophy, UserRound } from "lucide-react";
import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api/client";
import type { PlayerProfile } from "../api/types";
import { useVeoLibrary } from "../api/veo";
import { useHudlLibrary } from "../api/hudl";
import { hudlPerMatch, hudlPlayerMatches } from "../lib/hudlPlayer";
import { watchedHudlMoments } from "../lib/hudlWatched";
import { MomentsPerMatch } from "../components/player/Charts";
import { MemoriesTimeline } from "../components/player/MemoriesTimeline";
import { NamedInMatches } from "../components/player/NamedInMatches";
import { PlayerCard } from "../components/player/PlayerCard";
import { useNamedNumbers } from "../components/player/useNamedNumbers";
import { ProfilePanel } from "../components/player/ProfilePanel";
import { StatTile } from "../components/library/StatTile";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";
import { Spinner } from "../components/ui/Spinner";
import { PlayerInsights } from "../components/player/PlayerInsights";
import { RecordsPanel } from "../components/player/RecordsPanel";
import { SeasonStory } from "../components/player/SeasonStory";
import { MilestonesTimeline } from "../components/player/MilestonesTimeline";
import { OpponentMap } from "../components/player/OpponentMap";
import { TopMoments } from "../components/player/TopMoments";
import { VeoTeamMatches } from "../components/player/VeoTeamMatches";
import { useVeoOnly } from "../lib/useVeoOnly";
import { useScoreCorrections } from "../lib/matchScore";
import { useHomeClub } from "../lib/useHomeClub";
import { useVeoTeam } from "../lib/useHomeTeams";
import { type VeoTeam, veoTeamOf } from "../lib/veoPlayer";

/** Layout follows reference 03: card left, teams/numbers/teammates beside it (dates column and moments feed removed as duplicates, 2026-11-11),
 *  per-match bars below (the tag radar moved to the Library as the Match Profile, 2026-11-11) */
export function PlayerHubPage() {
  const id = Number(useParams().id);
  const profile = useQuery({ queryKey: ["player", id], queryFn: () => api.player(id), enabled: Number.isFinite(id) });

  const rule = useVeoOnly();

  if (profile.isPending || rule.pending) return <Spinner label="Loading player" />;
  if (profile.isError) {
    return (
      <EmptyState icon={UserRound} title="Player not found">
        <Link to="/player/choose" className="text-accent hover:underline">Choose a player</Link>
      </EmptyState>
    );
  }
  // Spec 1670: with only Veo in the library the hub fills in from the club's Veo matches.
  return rule.veoOnly ? <VeoHub p={profile.data} /> : <Hub p={profile.data} veo={null} />;
}

/** The club's Veo matches for a player typed in by hand; read only where the library has only Veo. */
function VeoHub({ p }: { p: PlayerProfile }) {
  const library = useVeoLibrary();
  const veoTeam = useVeoTeam();
  const corrections = useScoreCorrections();
  const team = useMemo(() => veoTeamOf(library.data, p.club_name, veoTeam, corrections.data), [library.data, p.club_name, veoTeam, corrections.data]);
  if (library.isPending && library.fetchStatus !== "idle") return <Spinner label="Loading player" />;
  return <Hub p={p} veo={team} />;
}

function Hub({ p, veo }: { p: PlayerProfile; veo: VeoTeam | null }) {
  const id = p.id;
  const hudlLibrary = useHudlLibrary();
  // With Hudl hidden its matches are not this page's to count.
  const remote = { data: veo ? undefined : hudlLibrary.data };
  const home = useHomeClub();
  const qc = useQueryClient();
  const makePrimary = useMutation({
    mutationFn: () => {localStorage.removeItem("fm.hudl.player");return api.setPrimaryPlayer(id);},
    onSuccess: () => void qc.invalidateQueries(),
  });
  // Hudl tag metadata counts alongside imported matches (owner request 2026-11-10).
  const hudl = hudlPlayerMatches(remote.data, p.display_name, p.club_name);
  const hudlMoments = hudl.flatMap((m) => m.moments);
  const watched = watchedHudlMoments();
  const perMatch = [...p.per_match, ...hudlPerMatch(hudl, p.display_name), ...(veo?.series ?? [])]
    .filter((m) => m.match_date)
    .sort((a, b) => a.match_date.localeCompare(b.match_date));
  const club = p.club_name || veo?.club || home;
  // Spec 1730: the panel's own numbers (spec 1680) also go on the card of a library with only Veo.
  const named = useNamedNumbers(p.display_name);
  const own = veo && named.rows.length > 0 ? { matches: named.rows.length, counts: named.totals } : undefined;
  const href = (m: (typeof perMatch)[number]) => m.href ?? `/matches/${m.match_id}`;
  const first = perMatch[0];
  const latest = perMatch[perMatch.length - 1];
  const hudlMatches = hudl.map((m) => ({ id: m.id, title: m.title, count: m.moments.length })).reverse();
  const since = [p.first_match_date, first?.match_date].filter(Boolean).sort()[0];

  return (
    <div className="player-profile space-y-6">
      <header className="profile-heading flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-1 text-xs font-semibold tracking-[0.2em] text-accent uppercase">Player hub</p>
          <h1 className="text-3xl font-semibold tracking-tight">{p.display_name}</h1>
          <p className="mt-1 text-sm text-fg-muted">
            {since ? `Archived since ${new Date(`${since}T00:00:00`).toLocaleDateString(undefined, { month: "long", year: "numeric" })}` : "No matches yet"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/player/choose"><Button variant="ghost">Change player</Button></Link>
          {hudlMatches.length > 0 && <Link to={`/player/hudl/${encodeURIComponent(p.display_name)}`}><Button variant="primary">Download player moments (highest quality)</Button></Link>}
          {first && <Link to={href(first)}><Button variant="subtle"><CalendarClock size={15} aria-hidden /> First archived game</Button></Link>}
          {latest && <Link to={href(latest)}><Button variant="subtle"><Trophy size={15} aria-hidden /> Latest game</Button></Link>}
          {p.is_primary ? (
            <span className="inline-flex h-9 items-center gap-2 rounded-lg border border-pin/40 bg-pin/10 px-3.5 text-sm text-pin">
              <Star size={15} className="fill-pin" aria-hidden /> Your player
            </span>
          ) : (
            <Button variant="primary" onClick={() => makePrimary.mutate()} disabled={makePrimary.isPending}>
              <Star size={15} aria-hidden /> Make this my player
            </Button>
          )}
        </div>
      </header>

      <div className="profile-workspace">
        <div className="profile-details min-w-0 space-y-6">
          <div className="profile-top">
            {veo
              ? <PlayerCard player={p} moments={p.totals.moments + veo.moments} games={p.totals.matches + veo.played} caption="Team totals from Veo" own={own} />
              : <PlayerCard player={p} moments={p.totals.moments + hudlMoments.length} games={p.totals.matches + hudl.length} />}
            <ProfilePanel key={`${p.id}-${p.display_name}-${p.shirt_number}-${p.position}-${p.club_name}-${p.card_style}`} player={p} />
            {/* Owner request 2026-11-13: the four counts stack beside Teams, as tall as the card. */}
            {veo ? (
              <div className="profile-stats" aria-label="Team totals from Veo">
                <StatTile compact label="Team matches" icon={Trophy} value={String(veo.played)} unit="on Veo" />
                <StatTile compact label="Record" icon={ListOrdered} value={`${veo.won}-${veo.drawn}-${veo.lost}`} unit="won, drawn, lost"
                  hint={veo.scored < veo.played ? `${veo.scored} of ${veo.played} have a score` : undefined} />
                <StatTile compact label="Goals for" icon={Goal} value={String(veo.goalsFor)} unit="team goals" />
                <StatTile compact label="Goals against" icon={Shield} value={String(veo.goalsAgainst)} unit="conceded" />
              </div>
            ) : (
              <div className="profile-stats" aria-label="Player totals">
                <StatTile compact label="Matches" icon={Trophy} value={String(p.totals.matches + hudl.length)} unit="tagged in" />
                <StatTile compact label="Moments" icon={Sparkles} value={String(p.totals.moments + hudlMoments.length)} unit="tagged" />
                <StatTile compact label="Unwatched" icon={Eye} value={String(p.totals.unwatched + hudlMoments.filter((m) => !watched.has(m.id)).length)} unit="new" />
                <StatTile compact label="Favourites" icon={Heart} value={String(p.totals.favourites)} unit="saved" />
              </div>
            )}
          </div>

          {/* Spec 1680: the player's own numbers where a match's Player Stats carries their name. */}
          <NamedInMatches name={p.display_name} hint={!!veo} />
          {veo ? <VeoTeamMatches team={veo} name={p.display_name} /> : <RecordsPanel library={remote.data} name={p.display_name} position={p.position} club={club} />}
          <TopMoments playerId={p.id} name={p.display_name} library={remote.data} club={club} />
          <SeasonStory series={p.per_match} library={remote.data} name={p.display_name} position={p.position} club={club} />
          <MilestonesTimeline library={remote.data} name={p.display_name} position={p.position} club={club} importedGames={p.totals.matches} />
          <OpponentMap series={perMatch} />

          <section aria-label="Moments per match" className="panel min-w-0 p-5">
            <h2 className="mb-3 text-lg font-semibold">Recent matches</h2>
            {veo && veo.series.length > 0 && <p className="-mt-2 mb-3 text-xs text-fg-subtle">Veo&rsquo;s moments in each match are the team&rsquo;s.</p>}
            <MomentsPerMatch series={perMatch} />
          </section>
        </div>

      </div>

      {hudlMatches.length > 0 && (
        <section aria-label="Tagged in Hudl matches" className="panel space-y-3 p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold">Tagged in Hudl matches</h2>
            <span className="text-xs text-fg-subtle">{hudlMatches.length} {hudlMatches.length === 1 ? "match" : "matches"} · tag metadata only, no download needed</span>
          </div>
          <ul className="grid min-w-0 max-h-40 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
            {hudlMatches.map((m) => (
              <li key={m.id} className="min-w-0">
                <Link to={`/hudl/${encodeURIComponent(m.id)}?player=${encodeURIComponent(p.display_name)}`} className="tile flex items-center justify-between gap-3 p-3 hover:border-accent/60">
                  <span className="min-w-0 truncate text-sm">{m.title}</span>
                  <span className="shrink-0 text-xs text-pin">{m.count} moments</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <PlayerInsights library={remote.data} name={p.display_name} club={p.club_name || home} />

      {/* With only Veo there are no moments of the player's own unless a match was imported with them. */}
      {(!veo || p.totals.moments > 0) && <MemoriesTimeline playerId={p.id} categories={p.categories.map((c) => c.name)} hudl={hudl} />}
    </div>
  );
}
