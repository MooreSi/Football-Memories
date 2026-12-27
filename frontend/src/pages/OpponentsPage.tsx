import { ArrowDown, ArrowUp, ChevronDown, Play, Swords } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { type HudlMatch, useHudlLibrary } from "../api/hudl";
import { CompactMatchStats } from "../components/match/MatchStatsPanel";
import { hudlTeamStats } from "../lib/hudlTeamStats";
import { fixtureHome } from "../lib/hudlFixture";
import { type Territory, territory } from "../lib/territory";
import type { TeamRow } from "../lib/veoTeamSplit";
import { trialLink, useTrialMatches } from "../api/analysedMatches";
import { useVeoLibrary } from "../api/veo";
import { sameClub } from "../lib/clubs";
import { trialStats } from "../lib/trialStats";
import { useVeoOnly } from "../lib/useVeoOnly";
import { veoAsHudl } from "../lib/veoAsHudl";
import { veoClubNames, veoClubOf } from "../lib/veoClubs";
import { matchGoals, useGoalEntries } from "../lib/goals";
import { ON_TARGET_ESTIMATED } from "../lib/onTargetEstimate";
import { keepingOf, SAVES_ESTIMATED, withKeepingRows } from "../lib/keeping";
import { teamSplit } from "../lib/veoTeamSplit";
import { useVeoTeam } from "../lib/useHomeTeams";
import { TeamBadge } from "../components/TeamBadge";
import { EmptyState } from "../components/ui/EmptyState";
import { Spinner } from "../components/ui/Spinner";
import { useTeamChoice } from "../lib/useTeamChoice";
import { type Record as H2H, type Meeting, bySeason, opponentRecords } from "../lib/headToHead";
import { useScoreCorrections } from "../lib/matchScore";
import { ageIn, agesIn, allSeasons, cohortOf, inCohort, teamSeasons } from "../lib/teams";
import { useHomeClub } from "../lib/useHomeClub";

const SEASON_KEY = "fm.opponents.season";
const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* a convenience only */ } };

function Line({ r }: { r: { played: number; scored: number; won: number; drawn: number; lost: number; goalsFor: number; goalsAgainst: number } }) {
  return <>
    <span className="tabular-nums">{r.played}</span><span className="tabular-nums">{r.won}</span><span className="tabular-nums">{r.drawn}</span>
    <span className="tabular-nums">{r.lost}</span><span className="tabular-nums">{r.scored ? `${r.goalsFor}-${r.goalsAgainst}` : "-"}</span>
  </>;
}

const GRID = "grid grid-cols-[minmax(0,1fr)_repeat(4,2rem)_3.5rem] items-center gap-x-2 sm:grid-cols-[minmax(0,1fr)_repeat(4,2.5rem)_4rem_9rem]";

/** One game's numbers for the compact stats under it. */
type GameStats = { rows: TeamRow[]; territory: Territory | null; ours: string };
type RowOptions = {
  seasonTitle: (season: string) => string; link: (id: string) => string; stats?: (r: H2H) => string | null;
  game: (id: string) => GameStats;
};

/** Owner request 2026-12-08: clicking a game shows its match stats here, compact, instead of
 *  opening it; the Play button opens the game. */
function GameRow({ m, opponent, options }: { m: Meeting; opponent: string; options: RowOptions }) {
  const [open, setOpen] = useState(false);
  const stats = open ? options.game(m.id) : null;
  return <li className={open ? "rounded-xl bg-white/[0.03]" : ""}>
    <div className="flex items-center gap-2">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-lg py-1 pl-1 text-left text-fg-muted hover:text-fg">
        <ChevronDown size={12} aria-hidden className={`shrink-0 text-fg-subtle transition ${open ? "rotate-180" : ""}`} />
        <span className="w-24 shrink-0 tabular-nums">{m.date ?? "Undated"}</span>
        <span className="w-14 shrink-0 whitespace-nowrap font-semibold tabular-nums text-fg">{m.score ? `${m.score.ours}-${m.score.theirs}` : "no score"}</span>
        <span className="truncate">{m.title}</span>
      </button>
      <Link to={options.link(m.id)} aria-label={`Play ${m.title}`} title="Watch this game"
        className="flex shrink-0 items-center gap-1 rounded-full border border-line px-2.5 py-1 font-medium text-fg-muted hover:border-accent hover:text-accent">
        <Play size={11} aria-hidden className="fill-current" /> Play</Link>
    </div>
    {stats && <div className="px-3 pt-2 pb-3 sm:pl-7"><CompactMatchStats rows={stats.rows} territory={stats.territory} ours={stats.ours} theirs={opponent} /></div>}
  </li>;
}

function OpponentRow({ r, options }: { r: H2H; options: RowOptions }) {
  const stats = options.stats?.(r);
  return (
    <details className="group border-t border-line">
      <summary className={`${GRID} cursor-pointer list-none p-3 text-sm hover:bg-white/5`}>
        <span className="flex min-w-0 items-center gap-2"><ChevronDown size={14} className="shrink-0 text-fg-subtle transition group-open:rotate-180" aria-hidden />
          <TeamBadge name={r.opponent} size="sm" tone="away" /><span className="truncate font-medium">{r.opponent}</span></span>
        <Line r={r} />
        <span className="hidden truncate text-xs text-fg-muted sm:block">{r.last?.date ?? ""}{r.last?.score ? ` · ${r.last.score.ours}-${r.last.score.theirs}` : ""}</span>
      </summary>
      <div className="space-y-3 px-3 pb-4 sm:pl-14">
        {stats && <p className="text-xs text-fg-muted">{stats}</p>}
        {bySeason(r).map((s) => (
          <section key={s.season} aria-label={`${r.opponent} ${s.season}`} className="tile p-3">
            <div className={`${GRID} text-xs`}>
              <span className="font-semibold">{options.seasonTitle(s.season)}</span><Line r={s} /><span className="hidden sm:block" />
            </div>
            <ul className="mt-2 space-y-0.5 text-xs">
              {s.meetings.map((m) => <GameRow key={m.id} m={m} opponent={r.opponent} options={options} />)}
            </ul>
          </section>
        ))}
      </div>
    </details>
  );
}

type Order = { by: "opponent" | "last"; up: boolean };
/** Opponents by name, or by their last meeting; one never dated is after the rest either way. */
function inOrder(records: H2H[], { by, up }: Order): H2H[] {
  const named = (a: H2H, b: H2H) => a.opponent.localeCompare(b.opponent, undefined, { sensitivity: "base" });
  const way = up ? 1 : -1;
  return [...records].sort((a, b) => {
    if (by === "opponent") return way * named(a, b);
    const x = a.last?.date, y = b.last?.date;
    return !x || !y ? Number(!x) - Number(!y) || named(a, b) : way * x.localeCompare(y) || named(a, b);
  });
}

/** Spec 1850 (owner request 2026-12-27): the latest opponent first, and either title sorts the list; again turns it round. */
function SortTitle({ by, label, order, onOrder, className = "" }: { by: Order["by"]; label: string; order: Order; onOrder: (o: Order) => void; className?: string }) {
  const on = order.by === by, Arrow = order.up ? ArrowUp : ArrowDown;
  const said = !on ? "" : by === "opponent" ? (order.up ? ", A to Z" : ", Z to A") : order.up ? ", oldest first" : ", newest first";
  return <button type="button" aria-pressed={on} aria-label={`Sort by ${label.toLowerCase()}${said}`} onClick={() => onOrder({ by, up: on ? !order.up : by === "opponent" })}
    className={`flex items-center gap-1 text-left hover:text-fg ${on ? "font-semibold text-fg" : ""} ${className}`}>{label}{on && <Arrow size={12} aria-hidden />}</button>;
}

function Table({ records, options }: { records: H2H[]; options: RowOptions }) {
  const [order, setOrder] = useState<Order>({ by: "last", up: false });
  return (
    <div className="panel overflow-hidden p-0" role="list" aria-label="Opponents">
      <div className={`${GRID} p-3 text-xs text-fg-muted`}>
        <SortTitle by="opponent" label="Opponent" order={order} onOrder={setOrder} />
        <span aria-hidden>P</span><span aria-hidden>W</span><span aria-hidden>D</span><span aria-hidden>L</span><span aria-hidden>Goals</span>
        <SortTitle by="last" label="Last meeting" order={order} onOrder={setOrder} className="col-span-full sm:col-span-1" />
      </div>
      {inOrder(records, order).map((r) => <div role="listitem" key={r.opponent}><OpponentRow r={r} options={options} /></div>)}
    </div>
  );
}

export function OpponentsPage() {
  // Owner request 2026-11-15: with Hudl hidden and Veo shown, Opponents uses the Veo matches.
  // Spec 1730: also where Hudl is shown but only a Veo login is saved.
  // Spec 1770: and with Veo hidden, where Veo is all the library has.
  const rule = useVeoOnly({ evenHidden: true });
  if (rule.pending) return <Spinner />;
  return rule.veoOnly ? <VeoOpponents /> : <HudlOpponents />;
}

// Veo's own counts summed over the meetings that have them (goals are in the table).
const VEO_STATS: [string, string][] = [["Attempts", "Shots on goal"], [ON_TARGET_ESTIMATED, "On target about"], [SAVES_ESTIMATED, "Saves about"], ["Corners", "Corners"], ["Fouls", "Fouls"], ["Free kicks", "Free kicks"], ["Penalties", "Penalties"]];

/** Spec 1850 (owner request 2026-12-27): the owner's two clubs are first in the list. */
const FIRST_CLUBS = ["Racing Club Warwick", "Norton Lindsey"];
const place = (club: string) => { const at = FIRST_CLUBS.findIndex((c) => sameClub(c, club)); return at < 0 ? FIRST_CLUBS.length : at; };

/** Owner request 2026-11-15: "add opponents to the match profile for veo and provide match
 *  stats like you do with hudl". One Veo account films more than one club, so the record
 *  is one club's (the Veo team first, else the most filmed); Veo titles seldom name an age
 *  group, so seasons stand alone. */
function VeoOpponents() {
  const veoLibrary = useVeoLibrary();
  const corrections = useScoreCorrections();
  const goalEntries = useGoalEntries();
  const veoTeam = useVeoTeam();
  const trials = useTrialMatches();
  const [params, setParams] = useSearchParams();
  const [season, setSeason] = useState("");
  if (veoLibrary.isPending) return <Spinner label="Loading matches" />;
  const veo = veoLibrary.data ?? [];
  const known = veoClubNames(veo, veoTeam);
  const clubOfId = new Map(veo.map((m) => [m.id, veoClubOf(m, known)]));
  const counts = new Map<string, number>();
  for (const c of clubOfId.values()) if (c !== "Other") counts.set(c, (counts.get(c) ?? 0) + 1);
  const clubs = [...counts.keys()].sort((a, b) => place(a) - place(b) || (counts.get(b)! - counts.get(a)!) || a.localeCompare(b));
  const asked = params.get("club") ?? "";
  const club = counts.has(asked) ? asked : veoTeam && counts.has(veoTeam) ? veoTeam : clubs[0] ?? "";
  if (!club) return <EmptyState icon={Swords} title="No Veo fixtures yet">Veo matches titled "Us vs Them" appear here.</EmptyState>;
  const ofClub = veo.filter((m) => clubOfId.get(m.id) === club);
  const seasons = [...new Set(ofClub.map((m) => m.season_label || "Unclassified"))].sort().reverse();
  const shownSeason = seasons.includes(season) ? season : "";
  const scope = ofClub.filter((m) => !shownSeason || (m.season_label || "Unclassified") === shownSeason);
  const records = opponentRecords(scope.map(veoAsHudl), club, corrections.data);
  const byId = new Map(scope.map((m) => [m.id, withKeepingRows(teamSplit(m.team_data), keepingOf(matchGoals(m, null, goalEntries.data?.[m.id])))]));
  // Spec 1850: a game the app analysed has its own page's stats, as full as a Hudl game's.
  const analysed = new Map((trials.data ?? []).filter((t) => t.record.match.provider !== "hudl" && sameClub(t.team ?? "", club)).map((t) => [t.record.veo_match_id, t]));
  const game = (id: string): GameStats => {
    const trial = analysed.get(id);
    return { ...(trial ? trialStats(trial, goalEntries.data?.[trial.id]) : { rows: byId.get(id) ?? [], territory: null }), ours: club };
  };
  const stats = (r: H2H) => {
    const rows = r.meetings.map((m) => byId.get(m.id) ?? []).filter((x) => x.length);
    if (!rows.length) return null;
    const parts = VEO_STATS.flatMap(([key, label]) => {
      const hits = rows.flatMap((x) => x.filter((row) => row.label === key));
      if (!hits.length) return [];
      return [`${label} ${hits.reduce((n, h) => n + h.own, 0)}-${hits.reduce((n, h) => n + h.opponent, 0)}`];
    });
    const note = rows.length < r.played ? ` (Veo stats from ${rows.length} of ${r.played} games)` : "";
    return parts.length ? parts.join(" · ") + note : null;
  };
  return (
    <div className="space-y-5">
      <header className="space-y-4">
        <div><Link to="/" className="text-sm text-fg-muted">← Library</Link><p className="screen-eyebrow mt-4">HEAD TO HEAD</p><h1 className="text-3xl font-semibold">Stats</h1></div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs text-fg-muted">Club<select className="field mt-1 w-auto" aria-label="Club" value={club}
            onChange={(e) => setParams({ club: e.target.value }, { replace: true })}>
            {clubs.map((c) => <option key={c} value={c}>{c} ({counts.get(c)})</option>)}</select></label>
          <label className="text-xs text-fg-muted">Season<select className="field mt-1 w-auto" aria-label="Season" value={shownSeason} onChange={(e) => setSeason(e.target.value)}>
            <option value="">All seasons</option>
            {seasons.map((x) => <option key={x} value={x}>{x}</option>)}</select></label>
        </div>
        <p className="text-sm text-fg-muted">
          {club}{shownSeason ? ` in ${shownSeason}` : ", every season"}, from Veo. Results come from Veo's score or your corrected scores;
          {" "}open a club to see each season and every game, then a game for its match stats: the app's analytics where it has analysed the game, otherwise Veo's.
        </p>
      </header>
      {records.length === 0 ? <p className="panel p-6 text-sm text-fg-muted">No fixtures for {club}{shownSeason ? ` in ${shownSeason}` : ""}.</p>
        : <Table records={records} options={{ seasonTitle: (x) => x, link: (id) => analysed.has(id) ? trialLink(analysed.get(id)!.id) : `/veo/${encodeURIComponent(id)}`, stats, game }} />}
    </div>
  );
}

/** A Hudl game's numbers, worked out from its tags as on the match page. */
function hudlGame(match: HudlMatch | undefined, club: string | null): GameStats {
  const moments = match?.moments ?? [];
  return { rows: hudlTeamStats(moments, club), territory: territory(moments, club), ours: (match && fixtureHome(match.title, club)) || club || "Us" };
}

/** Spec 230, owner request 2026-11-13: our record against every club, for one team
 *  followed across seasons (U11 in 2026/27 = U10 in 2025/26 = U9 in 2024/25). */
function HudlOpponents() {
  const library = useHudlLibrary();
  const corrections = useScoreCorrections();
  const club = useHomeClub();
  const [params] = useSearchParams();
  const seasons = allSeasons(library.data);
  const latest = seasons[0];
  const [team, setTeam] = useTeamChoice(library.data, { age: params.get("age"), season: params.get("season") });
  const [season, setSeason] = useState(() => (params.get("age") ? "" : read(SEASON_KEY) ?? ""));
  useEffect(() => { write(SEASON_KEY, season); }, [season]);

  if (library.isPending) return <Spinner label="Loading matches" />;
  if (team === null || !latest) return <EmptyState icon={Swords} title="No dated matches yet">Matches with a date in their Hudl title appear here.</EmptyState>;
  const mine = teamSeasons(library.data, team);
  const shownSeason = season && mine.some((s) => s.season === season) ? season : "";
  const labelSeason = shownSeason || mine[0]?.season || latest;
  const ageOptions = [...new Set([...agesIn(library.data, labelSeason), ageIn(team, labelSeason)])]
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const scope = (library.data ?? []).filter((m) => inCohort(m, team) && (!shownSeason || m.season_label === shownSeason));
  const records = opponentRecords(scope, club, corrections.data);
  const byId = new Map(scope.map((m) => [m.id, m]));
  const others = mine.filter((s) => s.season !== labelSeason);

  return (
    <div className="space-y-5">
      <header className="space-y-4">
        <div><Link to="/" className="text-sm text-fg-muted">← Library</Link><p className="screen-eyebrow mt-4">HEAD TO HEAD</p><h1 className="text-3xl font-semibold">Stats</h1></div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs text-fg-muted">Age group<select className="field mt-1 w-auto" aria-label="Age group" value={ageIn(team, labelSeason)}
            onChange={(e) => { const t = cohortOf(e.target.value, labelSeason); if (t !== null) setTeam(t); }}>
            {ageOptions.map((a) => <option key={a}>{a}</option>)}</select></label>
          <label className="text-xs text-fg-muted">Season<select className="field mt-1 w-auto" aria-label="Season" value={shownSeason} onChange={(e) => setSeason(e.target.value)}>
            <option value="">All seasons of this team</option>
            {mine.map((s) => <option key={s.season} value={s.season}>{s.season} ({s.age})</option>)}</select></label>
        </div>
        <p className="text-sm text-fg-muted">
          {club || "Our team"} {ageIn(team, labelSeason)} in {labelSeason}{others.length > 0 && <>, the same team as {others.map((s) => `${s.age} in ${s.season}`).join(", ")}</>}.
          {" "}Results come from goal tags or your corrected scores; matches without a score count as played only. Open a club to see each season and every game, then a game for its match stats.
        </p>
      </header>
      {records.length === 0 ? <p className="panel p-6 text-sm text-fg-muted">No matches for this team{shownSeason ? ` in ${shownSeason}` : ""}.</p>
        : <Table records={records} options={{ seasonTitle: (x) => `${x} · ${ageIn(team, x)}`, link: (id) => `/hudl/${encodeURIComponent(id)}`,
          game: (id) => hudlGame(byId.get(id), club) }} />}
    </div>
  );
}
