import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { connectionShown } from "../../lib/connections";
import { Link } from "react-router-dom";
import { CircleDashed, Film, FolderArchive, RefreshCw } from "lucide-react";
import { type HudlMatch, downloadState, hudlAgeGroups, hudlBlocked, hudlRequest, useDownloadIndex, useHudlLibrary, useHudlStatus } from "../../api/hudl";
import { Button } from "../ui/Button";
import { TeamBadge } from "../TeamBadge";
import { fixtureDate, fixtureParts, ordinalDate } from "../../lib/hudlFixture";
import { matchScore, useScoreCorrections } from "../../lib/matchScore";

import { TournamentSelect, useTournamentSelection } from "../library/Tournaments";
import { storageGet, storageRemove, storageSet } from "../../lib/safeStorage";

export type HudlFilters = { age: string; season: string; search: string; offlineOnly?: boolean };

/** Cached footage collection: accepts the parent All matches filters, or its own controls. */
export function HudlLibrary({ filters, club = null }: { filters?: HudlFilters; club?: string | null }) {
  const library = useHudlLibrary();
  const tournament = useTournamentSelection();
  const corrections = useScoreCorrections();
  const status = useHudlStatus();
  const saved = downloadState(useDownloadIndex().data);
  const qc = useQueryClient();
  const [savedAge, setSavedAge] = useState(() => storageGet("fm.hudl.age") || "");
  const [savedSeason, setSavedSeason] = useState("");
  const [shown, setShown] = useState(12);
  const videos = library.data ?? [];
  const groups = [...new Set(videos.flatMap(hudlAgeGroups))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const seasons = [...new Set(videos.map(m => m.season_label || "Unclassified"))].sort().reverse();
  const age = filters?.age ?? savedAge;
  const season = filters?.season ?? savedSeason;
  useEffect(() => setShown(12), [age, season, filters?.search, tournament?.tournamentId, tournament?.team]);
  const refresh = useMutation({
    mutationFn: () => hudlRequest("/account/action", { action: "refresh" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["hudl-account"] }),
  });
  useEffect(() => {
    if (status.data && !status.data.busy) void qc.invalidateQueries({ queryKey: ["hudl-library"] });
  }, [status.data?.busy, qc]);
  useEffect(() => {
    if (!filters && videos.length && savedAge && !groups.includes(savedAge)) {
      setSavedAge(""); storageRemove("fm.hudl.age");
    }
  }, [library.data, filters, savedAge]);
  const matches = videos.filter(m => (tournament?.includes(`hudl:${m.id}`) ?? true) && !filters?.offlineOnly && (!age || hudlAgeGroups(m).includes(age))
    && (!season || (m.season_label || "Unclassified") === season)
    && (!filters?.search || m.title.toLowerCase().includes(filters.search.toLowerCase())));

  // Owner request 2026-11-13: Settings > Connections > Show Hudl chooses this library.
  if (!connectionShown("hudl")) return null;
  return <section aria-label="Hudl match library" className="space-y-4 border-t border-line pt-5">
    <div className="flex flex-wrap items-center gap-3">
      <div className="mr-auto"><h3 className="text-sm font-semibold">Connected Hudl</h3>
        <p className="mt-1 text-xs text-fg-subtle">{matches.length} of {videos.length} cached videos · Stream or download</p></div>
      {!filters && <>
        <label className="text-xs text-fg-muted">Age group<select aria-label="Hudl age group" className="field mt-1 w-auto" value={savedAge}
          onChange={e => { setSavedAge(e.target.value); storageSet("fm.hudl.age", e.target.value); }}>
          <option value="">All age groups</option>{groups.map(g => <option key={g}>{g}</option>)}
        </select></label>
        <label className="text-xs text-fg-muted">Season<select aria-label="Hudl season" className="field mt-1 w-auto" value={savedSeason} onChange={e => setSavedSeason(e.target.value)}>
          <option value="">All seasons</option>{seasons.map(s => <option key={s}>{s}</option>)}
        </select></label>
      </>}
      <Button disabled={hudlBlocked(status.data) || refresh.isPending || library.isError} onClick={() => refresh.mutate()}>
        <RefreshCw size={14} /> Refresh Hudl
      </Button>
    </div>
    {library.isError && <div role="alert" className="space-y-2 rounded-xl border border-warn/20 bg-warn/5 p-3 text-sm">
      <p>Hudl connection unavailable. Start the desktop helper or check Settings → Connections. {videos.length > 0 && "Showing the last cached matches."}</p>
      <Button onClick={() => { void library.refetch(); void status.refetch(); }}>Retry connection</Button>
    </div>}
    {(refresh.isError || status.data?.state === "error") && <p role="alert" className="text-sm text-danger">{refresh.error?.message || status.data?.message}</p>}
    {status.data?.busy && <p role="status" className="text-xs text-accent">{status.data.message}</p>}
    {library.isPending ? <p className="text-sm text-fg-muted">Loading cached Hudl matches…</p> : !library.isError && matches.length === 0 &&
      <p className="text-sm text-fg-muted">{videos.length ? "No Hudl videos match these filters. Choose All age groups or All seasons to see more." : "No Hudl videos cached yet. Refresh Hudl to load your library."}</p>}
    <div className="grid gap-4 sm:grid-cols-2">{matches.slice(0, shown).map(m => <HudlMatchCard key={m.id} match={m} club={club} score={matchScore(m, club, corrections.data)} saved={saved.get(m.id)} />)}</div>
    {shown < matches.length && <div className="flex justify-center"><Button onClick={() => setShown(n => n + 12)}>Show more Hudl matches ({matches.length - shown})</Button></div>}
  </section>;
}

/** Shared original footage card for both the released Library and tournament views. */
export function HudlMatchCard({match:m,club,score,saved}:{match:HudlMatch;club:string|null;score:{ours:number;theirs:number}|null;saved?:{match:boolean;moments:boolean}}) {
  const date=fixtureDate(m.title);
  return <article className="tile overflow-hidden transition hover:-translate-y-0.5">
      <Link to={`/hudl/${encodeURIComponent(m.id)}`} aria-label={m.title} className="block">
        <div className="relative aspect-video overflow-hidden bg-ink-800">
          {m.thumbnail_url ? <img crossOrigin="anonymous" src={m.thumbnail_url} alt={m.title} loading="lazy" className="size-full object-cover" />
            : <div className="grid h-full place-items-center text-fg-subtle"><Film size={28} /><span className="text-xs">Thumbnail pending refresh</span></div>}
          <span className="absolute left-2.5 top-2.5 rounded-full bg-ink-950/80 px-2 py-1 text-[11px] text-accent">{hudlAgeGroups(m).join(" / ")} · Hudl</span>
          <DownloadBadges state={saved} />
          <ScoreBadge title={m.title} club={club} score={score} />
        </div>
        <div className="space-y-2 p-4"><h3 className="text-sm font-semibold leading-snug">{m.title}</h3>
          <p className="text-xs text-fg-subtle">{m.season_label || "Unclassified season"}</p>
          <p className="text-xs text-fg-muted">{date ? ordinalDate(date) : "Undated"}</p></div>
      </Link>
      <TournamentSelect matchKey={`hudl:${m.id}`} title={m.title} />
    </article>;
}

/** Owner request 2026-11-15: both crests and the score, bottom right of the thumbnail.
 *  Only when the score is known and the title names the opponent. */
export function ScoreBadge({ title, club, score }: { title: string; club: string | null; score: { ours: number; theirs: number } | null }) {
  const parts = fixtureParts(title, club);
  if (!score || !parts) return null;
  const home = club || "Home";
  return <span role="group" aria-label={`${home} ${score.ours}, ${parts.opponent} ${score.theirs}`}
    className="absolute right-2.5 bottom-2.5 flex items-center gap-2 rounded-full border border-white/10 bg-ink-950/75 p-1.5 backdrop-blur-md">
    <TeamBadge name={home} size="sm" tone="home" />
    <span className="px-1 text-base font-semibold tabular-nums">{score.ours}–{score.theirs}</span>
    <TeamBadge name={parts.opponent} size="sm" tone="away" />
  </span>;
}

/** Spec 190: which parts of a match are already on this computer. */
function DownloadBadges({ state }: { state?: { match: boolean; moments: boolean } }) {
  const chip = "grid size-7 place-items-center rounded-full ring-1 backdrop-blur";
  return <span className="absolute top-2.5 right-2.5 flex gap-1.5">
    {state?.match && <span role="img" aria-label="Full match downloaded" title="Full match downloaded" className={`${chip} bg-ok/90 text-ink-950 ring-white/30`}><Film size={14} aria-hidden /></span>}
    {state?.moments && <span role="img" aria-label="Moments downloaded" title="Moments downloaded" className={`${chip} bg-pin/90 text-ink-950 ring-white/30`}><FolderArchive size={14} aria-hidden /></span>}
    {!state && <span role="img" aria-label="Not downloaded yet" title="Not downloaded yet" className={`${chip} bg-ink-950/70 text-fg-subtle ring-white/15`}><CircleDashed size={14} aria-hidden /></span>}
  </span>;
}
