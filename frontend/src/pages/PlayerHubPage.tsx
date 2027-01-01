import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Eye, Heart, Sparkles, Star, Trophy, UserRound } from "lucide-react";
import { useMemo, useState } from "react";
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
import { ownMatchesOf } from "../components/player/ownMatches";
import { OwnPanels } from "../components/player/OwnPanels";
import { PlayerCard } from "../components/player/PlayerCard";
import { RatingsOverGames } from "../components/player/RatingsOverGames";
import { TeamTiles } from "../components/player/TeamTiles";
import { useNamedMatches, useNamedNumbers } from "../components/player/useNamedNumbers";
import { foundClubs } from "../lib/ownByTeam";
import { playerClubs } from "../lib/playerClubs";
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
import { inSeason, seasonsOf, seriesOf, type VeoTeam, veoClubChoices, veoTeamOf, veoTeamsOf } from "../lib/veoPlayer";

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
  const saved = playerClubs(p), named = useNamedMatches(p.display_name);
  // Spec 1840: with no team saved, the teams of the analysed matches the player is named in are theirs.
  const found = saved.length ? [] : foundClubs(named.mine);
  const mine = (saved.length ? saved : found).join("\n");
  const all = useMemo(() => (mine ? veoTeamsOf(library.data, mine.split("\n"), veoTeam, corrections.data) : [veoTeamOf(library.data, null, veoTeam, corrections.data)]), [library.data, mine, veoTeam, corrections.data]);
  const choices = useMemo(() => veoClubChoices(library.data, veoTeam), [library.data, veoTeam]);
  // The newest season until another is picked: an account keeps every year it filmed.
  const seasons = seasonsOf(all), [picked, setPicked] = useState<string>(), season = picked ?? seasons[0] ?? ALL;
  const teams = useMemo(() => all.map((t) => inSeason(t, season === ALL ? null : season)), [all, season]);
  if ((library.isPending && library.fetchStatus !== "idle") || (!saved.length && named.asking)) return <Spinner label="Loading player" />;
  const guessed = !mine && !veoTeam && !!all[0].club;
  return <Hub p={p} veo={{ teams, found, choices, guessed, season, seasons, pick: setPicked }} />;
}

const ALL = "All seasons";
/** What the hub of a library with only Veo is drawn from. `found`: teams not saved, from the matches the player is
 *  named in. `guessed`: nothing says which team, so it is the one filmed most this season. */
type VeoSide = { teams: VeoTeam[]; found: string[]; choices: string[]; guessed: boolean; season: string; seasons: string[]; pick: (season: string) => void };

function SeasonPicker({ season, seasons, pick }: Pick<VeoSide, "season" | "seasons" | "pick">) {
  return (
    <div role="group" aria-label="Season" className="flex flex-wrap items-center gap-2">
      <span aria-hidden className="text-sm text-fg-muted">Team numbers for</span>
      {[...seasons, ALL].map((s) => (
        <button key={s} type="button" aria-pressed={s === season} onClick={() => pick(s)}
          className={`min-h-9 rounded-lg border px-3 text-sm ${s === season ? "border-accent bg-accent/10 font-semibold text-fg" : "border-line text-fg-muted hover:text-fg"}`}>{s}</button>
      ))}
    </div>
  );
}

function Hub({ p, veo }: { p: PlayerProfile; veo: VeoSide | null }) {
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
  const team = { played: 0, moments: 0 };
  for (const t of veo?.teams ?? []) { team.played += t.played; team.moments += t.moments; }
  const perMatch = [...p.per_match, ...hudlPerMatch(hudl, p.display_name), ...(veo ? seriesOf(veo.teams) : [])]
    .filter((m) => m.match_date)
    .sort((a, b) => a.match_date.localeCompare(b.match_date));
  const club = p.club_name || veo?.teams[0].club || home;
  const clubs = veo?.found.length ? veo.found : playerClubs(p), firstName = p.display_name.trim().split(/\s+/)[0];
  // Spec 1730: the panel's own numbers (spec 1680) also go on the card of a library with only Veo.
  const named = useNamedNumbers(p.display_name);
  const own = veo && named.rows.length > 0 ? { matches: named.rows.length, counts: named.totals } : undefined;
  const ownMatches = veo ? ownMatchesOf(named.rows, clubs) : [];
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
            {since ? `${veo ? "Matches since" : "Archived since"} ${new Date(`${since}T00:00:00`).toLocaleDateString(undefined, { month: "long", year: "numeric" })}` : "No matches yet"}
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
          {veo?.guessed && (
            <p className="rounded-xl border border-warn/40 bg-warn/10 p-4 text-sm">
              No team is saved for {firstName}, so this shows {veo.teams[0].club}, the club filmed most this season on this Veo account. Press Edit under Teams to choose the right one, or more than one.
            </p>
          )}
          {veo && veo.seasons.length > 1 && <SeasonPicker {...veo} />}
          <div className="profile-top">
            {veo
              ? <PlayerCard player={p} clubs={clubs} moments={p.totals.moments + team.moments} games={p.totals.matches + team.played}
                caption={`Team totals from Veo${veo.seasons.length > 1 ? `, ${veo.season}` : ""}`} own={own} />
              : <PlayerCard player={p} moments={p.totals.moments + hudlMoments.length} games={p.totals.matches + hudl.length} />}
            <ProfilePanel key={`${p.id}-${p.display_name}-${p.shirt_number}-${p.position}-${playerClubs(p).join()}-${p.card_style}`} player={p} found={veo?.found} choices={veo?.choices} />
            {/* Owner request 2026-11-13: the four counts stack beside Teams, as tall as the card. */}
            {veo ? (
              <TeamTiles teams={veo.teams} />
            ) : (
              <div className="profile-stats" aria-label="Player totals">
                <StatTile compact label="Matches" icon={Trophy} value={String(p.totals.matches + hudl.length)} unit="tagged in" />
                <StatTile compact label="Moments" icon={Sparkles} value={String(p.totals.moments + hudlMoments.length)} unit="tagged" />
                <StatTile compact label="Unwatched" icon={Eye} value={String(p.totals.unwatched + hudlMoments.filter((m) => !watched.has(m.id)).length)} unit="new" />
                <StatTile compact label="Favourites" icon={Heart} value={String(p.totals.favourites)} unit="saved" />
              </div>
            )}
          </div>

          {/* Spec 2570: their rating in each match that carries their name, for accounts with Player Tags; above their
              own numbers since spec 2580 (owner, 1 January 2027). */}
          <RatingsOverGames name={p.display_name} />
          {/* Spec 1680: the player's own numbers where a match's Player Stats carries their name. */}
          <NamedInMatches name={p.display_name} hint={!!veo} clubs={clubs} playerId={p.id} />
          {/* Spec 1920: with only Veo no tag names the player, so these come from the app's own analysis. */}
          {veo && <OwnPanels playerId={p.id} name={p.display_name} clubs={clubs} />}
          {veo ? veo.teams.map((t, i) => <VeoTeamMatches key={t.club ?? ""} team={t} name={p.display_name} of={veo.teams.length > 1 ? i : undefined} />) : <RecordsPanel library={remote.data} name={p.display_name} position={p.position} club={club} />}
          <TopMoments playerId={p.id} name={p.display_name} library={remote.data} club={club} />
          <SeasonStory series={p.per_match} library={remote.data} name={p.display_name} position={p.position} club={club} />
          <MilestonesTimeline library={remote.data} name={p.display_name} position={p.position} club={club} importedGames={p.totals.matches} />
          <OpponentMap series={perMatch} />

          <section aria-label="Moments per match" className="panel min-w-0 p-5">
            <h2 className="mb-3 text-lg font-semibold">Recent matches</h2>
            {veo && team.played > 0 && <p className="-mt-2 mb-3 text-xs text-fg-subtle">Veo&rsquo;s moments in each match are the team&rsquo;s.</p>}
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

      {/* With only Veo the player's own moments are those of imported matches and of matches the app analysed. */}
      {(!veo || p.totals.moments > 0 || ownMatches.some((m) => m.moments.length > 0)) && <MemoriesTimeline playerId={p.id} categories={p.categories.map((c) => c.name)} hudl={hudl} own={ownMatches} />}
    </div>
  );
}
