import { analysedCommentary } from "../lib/commentaryInput";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { veoScoreNote } from "../components/analysed/veoNote";
import { useQueries, useQuery } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Info, SkipBack, SkipForward } from "lucide-react";
import { analysedBase, recordKickOff, useTrialMatches, type TrialMatch } from "../api/analysedMatches";
import { getAnalysed } from "../api/analysedFiles";
import { SourceCompare } from "../components/analysed/AppAnalytics";
import { LibraryPlayerStats, PlayerStatsLoading } from "../components/analysed/LibraryPlayerStats";
import { useMatchNames } from "../lib/matchPlayerNames";
import { numberAndShirt, useLibraryPlayers } from "../components/analysed/matchPlayers";
import { ShirtsNotRead } from "../components/analysed/ShirtsNotRead";
import { RailGroup, RailPlayers, RailRow, useFreshPlayers } from "../components/analysed/RailGroup";
import { ofPlayers, railPlayers } from "../components/analysed/railPlayers";
import { LabBaseContext } from "../components/videoLab/useLabData";
import { matchKits } from "../components/analysed/libraryVersion";
import type { KitPrototype } from "../components/videoLab/kits";
import type { LabSample } from "../components/videoLab/useHudlRun";
import { CALL_LABEL } from "../components/videoLab/liveCalls";
import type { HudlTag } from "../components/videoLab/hudlTags";
import { MomentBug } from "../components/match/MomentBug";
import { MatchDrawing } from "../components/match/MatchDrawing";
import { BroadcastOverlay, PLAYER_GRAPHICS_KEY, useMatchGraphics } from "../components/match/BroadcastOverlay";
import { MatchSections } from "../components/match/MatchSections";
import { AppPitch } from "../components/analysed/AppPitch";
import { appMatchStats } from "../lib/appMatchStats";
import { MatchStatsPanel } from "../components/match/MatchStatsPanel";
import { GoalsPanel } from "../components/match/GoalsPanel";
import { appScorers } from "../components/analysed/appScorers";
import { Button } from "../components/ui/Button";
import { ACTIVE_ROW } from "../components/match/statsUi";
import { HUDL_STEM, matchAtVideo, segmentAtVideo, shiftOf, videoAtMatch, type AppTag } from "../lib/appMatch";
import { broadcastCallAt, broadcastGraphic, matchClock, scoreAt, veoPeriods } from "../lib/broadcast";
import { formatClock } from "../lib/format";
import { fixtureHome, fixtureLabel, fixtureParts } from "../lib/hudlFixture";
import { matchGoals, useGoalEntries } from "../lib/goals";
import { keepingOf } from "../lib/keeping";
import { periodName } from "../lib/matchStats";
import { showPlayer } from "../lib/showPlayer";
import { useNotes, useSaveNote } from "../lib/viewerState";
import { Workspace, type LabJob } from "./VideoLabPage";

/* App spec 1280, revision 2 (owner, 14 December 2026): a whole match analysed by the app, in the
 * library as its final version. The Video Lab is where the match is analysed and edited; here it
 * plays as one continuous game (the windows' follow-cams joined, from kick-off, half-time left
 * out) with the Lab's graphics on the players and the library's own score bug and strap, and lists
 * every app analytic as a Hudl match lists its tags. Nothing here edits anything. */

const LEAD_S = 3;


export default function AnalysedMatchPage() {
  const { id = "" } = useParams();
  const trials = useTrialMatches();
  const trial = trials.data?.find(t => t.record.id === id);
  if (trials.isPending) return <div className="panel p-6 text-sm text-fg-muted">Loading the match…</div>;
  if (!trial) return <div className="panel space-y-3 p-6"><Link to="/">← Library</Link><p className="text-sm text-fg-muted">This match is not available to you.</p></div>;
  return <AnalysedMatch key={trial.id} trial={trial} />;
}

/** What the library calls an analytic: "OUR CORNER", "OPPONENT ON TARGET", "PASS". */
export function tagLabel(t: Pick<AppTag, "type" | "team">): string {
  const name = (CALL_LABEL[t.type] ?? t.type).toUpperCase();
  return t.team === "own" ? `OUR ${name}` : t.team === "opponent" ? `OPPONENT ${name}` : name;
}

/** The analytics as the broadcast strap reads a Hudl match's tags. */
function strapTags(tags: AppTag[]): HudlTag[] {
  return tags.map(t => ({ id: t.id, code: HUDL_STEM[t.type] ?? t.type, label: (CALL_LABEL[t.type] ?? t.type).toLowerCase(), type: t.type, team: t.team, time_s: t.time_s, end_s: t.end_s, source_time_s: t.time_s }));
}

function AnalysedMatch({ trial }: { trial: TrialMatch }) {
  const record = trial.record, base = analysedBase(record.id), timeline = trial.timeline;
  const segments = timeline?.segments ?? [];
  const jobs = useQueries({ queries: segments.map(s => ({ queryKey: ["analysed-job", record.id, s.job_id], queryFn: () => getAnalysed<LabJob>(`${base}/jobs/${s.job_id}`), retry: false, staleTime: 60_000 })) });
  const samples = useQuery({ queryKey: ["analysed-samples", record.id], queryFn: () => getAnalysed<LabSample[]>(`${base}/samples`), retry: false, staleTime: 60_000 });
  // Spec 1600: our players' numbers, on the video, beside the moments and in Player Stats.
  const playersQuery = useLibraryPlayers(trial), players = playersQuery.data;
  const names = useMatchNames(players ? trial : undefined).data?.names;
  useFreshPlayers(trial);
  const notes = useNotes(trial.id);
  const saveNote = useSaveNote();
  const goalEntries = useGoalEntries();
  // Owner request 22 December 2026: off leaves only the score and the strap on the picture.
  const [graphics, toggleGraphics] = useMatchGraphics(PLAYER_GRAPHICS_KEY);
  const [videoNow, setVideoNow] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [who, setWho] = useState<string[]>([]);
  const [active, setActive] = useState<string | null>(null);
  // Ticked moments are the ones N and B step through (all shown when none is ticked).
  const [ticked, setTicked] = useState<string[]>([]);
  const [help, setHelp] = useState(false);
  const [drawing, setDrawing] = useState(false);
  // Owner request 14 December 2026: the 2D match under the player's buttons; the video plays on.
  const [pitch2d, setPitch2d] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);

  // The run playing now: the stretch of the video the playhead is in.
  const segment = timeline ? segmentAtVideo(timeline, videoNow) : null;
  const index = segment ? segments.indexOf(segment) : -1;
  const job = index >= 0 ? jobs[index]?.data : undefined;
  const shift = segment ? shiftOf(segment) : 0;
  const shiftNow = useRef(shift);
  shiftNow.current = shift;
  const matchNow = timeline ? matchAtVideo(timeline, videoNow) : 0;
  const kickOff = recordKickOff(record);
  const part = segment ? record.windows.find(w => w.job_id === segment.job_id) : undefined;
  const sample = job && samples.data ? samples.data.find(s => s.id === job.sample_id) ?? null : undefined;
  // The kits taught in the match's other parts (the referee and keepers you labelled in the Lab).
  const taughtKey = part ? JSON.stringify(matchKits(trial.windows.map(w => w.version), part.job_id)) : "[]";
  const published = useMemo(() => part ? { ownKitIndex: part.own_kit_index, taught: JSON.parse(taughtKey) as KitPrototype[] } : undefined, [part?.job_id, part?.own_kit_index, taughtKey]);
  const others: LabJob[] = useMemo(() => [
    ...jobs.flatMap(q => q.data ? [q.data] : []),
    ...record.kit_runs.map(kit => ({ id: kit, match_title: record.match.kit_titles?.[kit], state: "complete", progress: 1 })),
  ], [jobs.map(q => q.data?.id).join(","), record.kit_runs, record.match.kit_titles]);

  const videoEl = () => stage.current?.querySelector("video") ?? null;
  // The Lab's player inside the stage, as a ref for the 2D pitch to follow its frames.
  const videoRef = useMemo(() => ({ get current() { return stage.current?.querySelector("video") ?? null; } }), []);
  /** Plays from a match time (a few seconds before a moment). */
  const seekMatch = useCallback((t: number) => {
    const el = stage.current?.querySelector("video");
    if (!el || !timeline) return;
    const v = videoAtMatch(timeline, Math.max(0, t));
    if (v === null) return;
    const go = () => { el.currentTime = v; setVideoNow(v); void Promise.resolve(el.play?.()).catch(() => undefined); };
    if (el.readyState >= 1) go(); else el.addEventListener("loadedmetadata", go, { once: true });
  }, [timeline]);
  // Spec 1540: a link to a moment (?t= in match seconds) opens there, once the player is up.
  const asked = useSearchParams()[0].get("t"), start = useRef(asked && /^\d+$/.test(asked) ? Number(asked) : null);
  useEffect(() => {
    if (start.current === null || !videoEl()) return;
    seekMatch(start.current - LEAD_S);
    start.current = null;
  }, [job, seekMatch]);
  // The Lab's player tells run time in the run playing; the page keeps video time.
  const onRunTime = useCallback((runT: number) => setVideoNow(runT + shiftNow.current), []);

  // Every app analytic, as a Hudl match lists its tags: kinds to pick (several at once), ours first.
  const tags = trial.analytics;
  // Spec 1870: our players above them; with some picked, only their moments, and the kinds counted by those.
  const people = useMemo(() => railPlayers(players, tags, names), [players, tags, names]);
  const whose = who.filter(w => people.some(p => p.player === w)), theirs = useMemo(() => ofPlayers(tags, whose, players), [tags, whose.join(), players]);
  const kinds = useMemo(() => {
    const counts = new Map<string, number>(picked.map(k => [k, 0]));
    for (const t of theirs) counts.set(tagLabel(t), (counts.get(tagLabel(t)) ?? 0) + 1);
    const stem = (k: string) => k.replace(/^(OUR|OPPONENT) /, "");
    return [...counts].sort((a, b) => stem(a[0]).localeCompare(stem(b[0])) || (a[0].startsWith("OUR") ? -1 : b[0].startsWith("OUR") ? 1 : 0));
  }, [theirs, picked]);
  const shown = picked.length ? theirs.filter(t => picked.includes(tagLabel(t))) : theirs;
  const toggled = (k: string) => (p: string[]) => p.includes(k) ? p.filter(x => x !== k) : [...p, k];
  const pick = (k: string) => setPicked(toggled(k)), pickWho = (k: string) => setWho(toggled(k)), pickAll = () => { setPicked([]); setWho([]); }, none = !picked.length && !whose.length;
  const play = (t: AppTag) => { setActive(t.id); seekMatch(t.time_s - LEAD_S); showPlayer(stage.current); };
  const skip = (dir: 1 | -1) => {
    const steps = ticked.length ? shown.filter(t => ticked.includes(t.id)) : shown;
    const next = dir > 0 ? steps.find(t => t.time_s - LEAD_S > matchNow + 0.5) : [...steps].reverse().find(t => t.time_s - LEAD_S < matchNow - 1.5);
    if (!next) return;
    play(next);
    requestAnimationFrame(() => list.current?.querySelector<HTMLElement>(`li[data-moment="${CSS.escape(next.id)}"]`)?.scrollIntoView?.({ block: "nearest" }));
  };
  const skipRef = useRef(skip);
  skipRef.current = skip;
  useEffect(() => {
    if (drawing) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target;
      if (e.metaKey || e.ctrlKey || e.altKey || (el instanceof HTMLElement && (["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName) || el.isContentEditable))) return;
      if (e.key.toLowerCase() === "n") skipRef.current(1);
      if (e.key.toLowerCase() === "b") skipRef.current(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawing]);

  const team = record.match.team ?? fixtureHome(record.title, null) ?? "Us";
  const opponent = fixtureParts(record.title, team)?.opponent ?? "Opponent";
  const age = record.match.age_group && record.match.age_group !== "Unclassified" ? record.match.age_group : "";
  const label = fixtureLabel(record.title, team, age);
  const halves = record.match.halves ?? [];
  const periods = useMemo(() => veoPeriods(record.match.halves, record.match.team_data?.events), [record.match]);
  // Owner, 1 January 2027: our scorers from the app's own player credits.
  const scored = { ...trial, scorers: appScorers(players, names) };
  const matchTotals = matchGoals(scored, team, goalEntries.data?.[trial.id]), goals = matchTotals.goals;
  const hudlTags = useMemo(() => strapTags(tags), [tags]);
  const call = broadcastCallAt({ hudl: hudlTags }, matchNow, kickOff), scoreNow = scoreAt(goals, matchNow), clock = matchClock(matchNow, periods);
  const overlay = <BroadcastOverlay ours={team} theirs={opponent} score={scoreNow} fullTime={scoreAt(goals, Number.POSITIVE_INFINITY)} final={trial.score ?? null} clock={clock} call={call} graphics />;
  const graphic = broadcastGraphic(team, opponent, scoreNow, clock, call);
  // Owner request 14 December 2026: the match stats and momentum read the app's analytics as a Hudl
  // match reads its tags (trial.moments, named for the record's team).
  const app = useMemo(() => appMatchStats(trial.moments ?? [], record.match.team ?? "Us", record.match.halves, record.match.duration_s, record.match.provider === "hudl" ? undefined : record.match.team_data?.events), [trial.moments, record.match]);
  const rows = app.rows;
  const veoEvents = (record.match.team_data?.events ?? []).filter(e => e.time_s >= (kickOff ?? 0) && segments.some(s => e.time_s >= s.match_from && e.time_s < s.match_to));
  const veoNote = veoScoreNote(record.match);

  const chip = (on: boolean) => `rounded-full border px-2.5 py-0.5 text-[11px] uppercase ${on ? `border-blue-500 ${ACTIVE_ROW}` : "border-line text-fg-muted hover:bg-white/5"}`;
  const momentsPanel = <section className="panel space-y-3 p-4" aria-label="App analytics">
    <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold">App analytics</h2>
      <span className="mr-auto text-xs text-fg-subtle">{shown.length} shown{ticked.length ? ` · ${ticked.length} ticked` : ""}
        {ticked.length > 0 && <> · <button type="button" className="text-accent underline" onClick={() => setTicked([])}>Clear ticks</button></>}</span>
      <button type="button" className="rounded-lg p-2 text-fg-muted hover:bg-white/5 hover:text-fg" aria-expanded={help} onClick={() => setHelp(v => !v)} title="How this works"><Info size={16} aria-hidden /><span className="sr-only">How this works</span></button></div>
    {help && <p className="text-xs text-fg-muted">Every moment the app found in the match, from its analysis as last edited in the Video Lab. They are a model's suggestions, not a person's tagging. Pick players to see only the moments the app is sure are theirs, and several kinds to see them together; click one to watch it; N and B step through them (the ticked ones, when some are ticked).</p>}
    {people.length > 0 && <div role="group" aria-label="Our players" className="flex flex-wrap items-center gap-1.5">
      {people.map(p => <button type="button" key={p.player} className={chip(whose.includes(p.player))} aria-pressed={whose.includes(p.player)} onClick={() => pickWho(p.player)}>{p.label} <span className="opacity-70">{p.count}</span></button>)}
    </div>}
    <div role="group" aria-label="Analytics kinds" className="flex flex-wrap items-center gap-1.5">
      <button type="button" className={chip(none)} aria-pressed={none} onClick={pickAll}>All analytics <span className="opacity-70">{tags.length}</span></button>
      {kinds.map(([k, n]) => <button type="button" key={k} className={chip(picked.includes(k))} aria-pressed={picked.includes(k)} onClick={() => pick(k)}>{k} <span className="opacity-70">{n}</span></button>)}
    </div>
    <ul ref={list} aria-label="App analytics moments" className="grid max-h-[540px] grid-cols-1 gap-1.5 overflow-y-auto min-[420px]:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
      {shown.map(t => <MomentBug key={t.id} id={t.id} time={formatClock(t.time_s)} label={tagLabel(t)} active={active === t.id} onPlay={() => play(t)} detail={<span>{players?.by.has(t.id) ? numberAndShirt(players, players.by.get(t.id)!, names) : "App analytics"}</span>}
        checkLabel={`Select ${tagLabel(t)} at ${formatClock(t.time_s)}`} checked={ticked.includes(t.id)} onCheck={on => setTicked(x => on ? [...x, t.id] : x.filter(i => i !== t.id))} />)}
    </ul>
  </section>;

  return <div className="analysis-workspace">
    <aside className="analysis-rail moments-rail panel flex flex-col overflow-hidden">
      <div className="space-y-2 border-b border-line p-4"><Link to="/" className="text-sm text-fg-muted">← LIBRARY</Link>
        <h2 className="text-sm font-semibold">{label}</h2><p className="text-xs text-fg-subtle">{[age || null, `${tags.length} app analytics`].filter(Boolean).join(" · ")}</p></div>
      <nav aria-label="Analytics kinds in the match" className="min-h-0 flex-1 overflow-y-auto">
        <RailRow on={none} count={tags.length} onClick={pickAll}>All analytics</RailRow>
        <RailPlayers players={people} picked={whose} onPick={pickWho} loading={playersQuery.isLoading} />
        <RailGroup heading="Moments">{kinds.map(([k, n]) => <RailRow key={k} on={picked.includes(k)} count={n} onClick={() => pick(k)}><span className="truncate">{k}</span></RailRow>)}</RailGroup>
      </nav>
    </aside>
    <div className="analysis-stage min-w-0 space-y-5">
      <header className="flex flex-wrap items-center gap-4">
        <div className="mr-auto"><Link to="/" className="text-sm text-fg-muted">← Library</Link>
          <p className="screen-eyebrow mt-4">{[age, record.match.season_label, "APP ANALYTICS"].filter(Boolean).join(" · ")}</p>
          <h1 className="flex flex-wrap items-center gap-3 text-2xl font-semibold">{label}
            <span className="rounded-full bg-warn px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-ink-950">{record.label}</span></h1>
          <p className="mt-2 text-sm text-fg-muted">{[record.match.home_or_away === "home" ? "Home" : record.match.home_or_away === "away" ? "Away" : null,
            ...halves.map((h, i, all) => `${periodName(i, all.length)} ${formatClock(h[0])}–${formatClock(h[1])}`), record.shared_by ? `shared by ${record.shared_by}` : null].filter(Boolean).join(" · ")}</p></div>
        {trial.score && <div className="tile flex items-baseline gap-3 px-5 py-3"><span className="text-3xl font-semibold tabular-nums">{trial.score.ours}–{trial.score.theirs}</span><span className="text-xs text-fg-subtle">From the app</span></div>}
      </header>
      <div ref={stage}>{!timeline ? <p className="panel p-5 text-sm text-fg-muted">The match video is being prepared.</p>
        : jobs[index]?.isError ? <p role="alert" className="panel p-5 text-warn">{jobs[index].error?.message}</p>
        : !job || !part ? <div className="panel grid aspect-video place-items-center text-sm text-fg-muted">Loading the match…</div>
        : <MatchDrawing matchId={trial.id} title={label} notes={notes.data} now={videoNow} saving={saveNote.isPending}
            error={saveNote.isError ? saveNote.error.message : undefined} onSave={(note, done) => saveNote.mutate(note, { onSuccess: done })}
            onGoTo={time => { const el = videoEl(); if (el) { el.currentTime = time; setVideoNow(time); } }} onEditing={setDrawing}
            overlay={overlay} graphics={{ on: graphics, onToggle: toggleGraphics, what: "the graphics on the players and the ball (the score and the moment stay)" }} graphic={graphic}
            pitch2d={{ on: pitch2d, onToggle: () => setPitch2d(v => !v) }}
            controls={shown.length > 0 && <span className="flex items-center gap-1">
              <Button variant="ghost" aria-label="Previous moment (B)" title="Previous moment (B)" onClick={() => skip(-1)}><SkipBack size={15} /></Button>
              <Button aria-label="Next moment (N)" title="Next moment (N)" onClick={() => skip(1)}><SkipForward size={15} className="text-accent" /> Next moment</Button>
            </span>}>
            <LabBaseContext.Provider value={{ base, readOnly: true }}>
              <Workspace job={job} others={others} sample={sample} onQueued={() => undefined} published={published}
                viewer={{ rail: null, seek: null, onTime: onRunTime, kickOff: kickOff === null ? null : kickOff - part.offset_s,
                  bare: { src: `${base}/media/match.mp4`, shift, graphics, tagAt: players?.tagAt, oursAt: players?.oursAt, filmAt: players?.filmAt, tags: players?.tags } }} />
            </LabBaseContext.Provider>
          </MatchDrawing>}</div>
      <ShirtsNotRead tags={players?.tags} />
      {pitch2d && timeline && <AppPitch trial={trial} now={matchNow} videoRef={videoRef} playing={segment ? { job_id: segment.job_id, shift } : null} players={players} />}
      <MatchSections match={trial} club={team} rows={rows} flow={app.flow}
        ours={team} theirs="Opponent" now={matchNow} onSeek={seekMatch}
        moments={tags.length ? momentsPanel : null}
        matchStats={rows.length ? <div className="space-y-4">
          <MatchStatsPanel rows={rows} events={app.events} halves={record.match.halves} saves={matchTotals.saves} keeping={keepingOf(matchTotals)} territory={app.territory}
            duration={record.match.duration_s ?? 0} ours={team} theirs="Opponent" onSeek={seekMatch} source="App" previous={[]} />
          {trial.team_data && <div className="panel p-4"><SourceCompare app={trial.team_data} veo={{ stats: {}, events: veoEvents }} ours={team} theirs={opponent} source={record.match.provider === "hudl" ? "Hudl" : "Veo"} />
            {veoNote && <p className="mt-2 text-xs text-fg-subtle">{veoNote}</p>}</div>}
        </div> : null}
        players={players ? <LibraryPlayerStats match={trial} found={players} onSeek={seekMatch} /> : playersQuery.isLoading ? <PlayerStatsLoading /> : undefined}
        commentary={analysedCommentary(trial)}
        goals={<GoalsPanel match={scored} club={team} onSeek={seekMatch} ours={team} theirs="Opponent" />} />
    </div>
  </div>;
}
