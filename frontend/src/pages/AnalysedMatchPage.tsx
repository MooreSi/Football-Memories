import { useCallback, useMemo, useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { FlaskConical } from "lucide-react";
import { analysedBase, recordKickOff, useTrialMatches, type TrialMatch } from "../api/analysedMatches";
import { AppMomentList, MomentList, SourceCompare } from "../components/analysed/AppAnalytics";
import { LabBaseContext } from "../components/videoLab/useLabData";
import type { LabSample } from "../components/videoLab/useHudlRun";
import { appTeamData, windowAt, type AppMoment, type PublishedWindow } from "../lib/appMatch";
import { formatClock } from "../lib/format";
import { fixtureHome, fixtureParts } from "../lib/hudlFixture";
import { periodName } from "../lib/matchStats";
import type { VeoTeamEvent } from "../lib/veoTeamSplit";
import { Workspace, type LabJob } from "./VideoLabPage";

/* App spec 1280: a whole match analysed by the app, opened from the library (the owner's, or a
 * family it was shared with). The left box lists Veo's moments and the app's analytics apart, with
 * the counts side by side; the video is the analysed follow-cam of each window with the Video
 * Lab's own graphics, read-only, carrying on from one window to the next. */

const LEAD_S = 3;

async function get<T>(url: string): Promise<T> {
  const response = await fetch(url, { credentials: "same-origin", cache: "no-store" });
  if (!response.ok) throw new Error(response.status === 409 ? "This part of the match is stored on the MacBook, which is not connected." : "This part of the match could not be loaded.");
  return response.json() as Promise<T>;
}

/** Where a window starts counting in its own run time: past the overlap's middle with the one before. */
function startIn(windows: PublishedWindow[], i: number): number {
  const prev = windows[i - 1], w = windows[i];
  if (!prev) return 0;
  const end = prev.offset_s + prev.duration_s;
  return end > w.offset_s ? (end + w.offset_s) / 2 - w.offset_s : 0;
}

export default function AnalysedMatchPage() {
  const { id = "" } = useParams();
  const trials = useTrialMatches();
  const trial = trials.data?.find(t => t.record.id === id);
  if (trials.isPending) return <div className="panel p-6 text-sm text-fg-muted">Loading the analysed match…</div>;
  if (!trial) return <div className="panel space-y-3 p-6"><Link to="/">← Library</Link><p className="text-sm text-fg-muted">This analysed match is not available to you.</p></div>;
  return <AnalysedMatch trial={trial} />;
}

function AnalysedMatch({ trial }: { trial: TrialMatch }) {
  const record = trial.record, base = analysedBase(record.id);
  const windows = useMemo(() => [...record.windows].sort((a, b) => a.offset_s - b.offset_s), [record.windows]);
  const jobs = useQueries({ queries: windows.map(w => ({ queryKey: ["analysed-job", record.id, w.job_id], queryFn: () => get<LabJob>(`${base}/jobs/${w.job_id}`), retry: false, staleTime: 60_000 })) });
  const samples = useQuery({ queryKey: ["analysed-samples", record.id], queryFn: () => get<LabSample[]>(`${base}/samples`), retry: false, staleTime: 60_000 });
  const [index, setIndex] = useState(0);
  const [seek, setSeek] = useState<{ t: number; n: number } | null>(null);
  const [runAt, setRunAt] = useState(0);
  const [active, setActive] = useState<string | null>(null);
  const kickOff = recordKickOff(record);
  const w = windows[index], job = jobs[index]?.data;
  const now = (w?.offset_s ?? 0) + runAt;

  const covered = useCallback((t: number) => windowAt(windows, t) !== null && (kickOff === null || t >= kickOff), [windows, kickOff]);
  const veoEvents = useMemo(() => (record.match.team_data?.events ?? []).filter(e => covered(e.time_s)), [record.match.team_data, covered]);
  const veoList = useMemo(() => veoEvents.map((e: VeoTeamEvent, i) => ({ id: `veo-${i}`, type: e.type, side: e.side, time_s: e.time_s })), [veoEvents]);

  const playAt = (id: string, t: number) => {
    const target = windowAt(windows, Math.max(0, t - LEAD_S)) ?? windowAt(windows, t);
    if (!target) return;
    setActive(id);
    setIndex(windows.indexOf(target));
    setSeek({ t: Math.max(0, t - LEAD_S - target.offset_s), n: Date.now() });
  };
  const onEnded = useCallback(() => {
    if (index + 1 >= windows.length) return;
    setIndex(index + 1);
    setSeek({ t: startIn(windows, index + 1), n: Date.now() });
  }, [index, windows]);
  const onTime = useCallback((t: number) => setRunAt(t), []);

  const team = record.match.team ?? fixtureHome(record.title, null) ?? "Us";
  const opponent = fixtureParts(record.title, team)?.opponent ?? "Opponent";
  const halves = record.match.halves ?? [];
  const others: LabJob[] = useMemo(() => [
    ...jobs.flatMap(q => q.data ? [q.data] : []),
    ...record.kit_runs.map(kit => ({ id: kit, match_title: record.match.kit_titles?.[kit], state: "complete", progress: 1 })),
  ], [jobs.map(q => q.data?.id).join(","), record.kit_runs, record.match.kit_titles]);
  const sample = job && samples.data ? samples.data.find(s => s.id === job.sample_id) ?? null : undefined;
  const veoScore = record.match.score;
  const appMoments: AppMoment[] = trial.app;

  const rail = <aside className="panel flex max-h-[calc(100vh-7rem)] flex-col gap-5 overflow-y-auto p-4" aria-label="Match moments">
    <div className="space-y-1"><Link to="/" className="text-sm text-fg-muted">← LIBRARY</Link>
      <h2 className="text-sm font-semibold leading-snug">{record.title}</h2>
      <p className="text-xs text-fg-subtle">{[record.match.age_group, `${appMoments.length} app moments`, `${veoList.length} Veo events`].filter(Boolean).join(" · ")}</p></div>
    <div className="grid grid-cols-2 gap-2 text-center">
      <div className="tile px-2 py-2"><p className="text-xl font-semibold tabular-nums">{trial.score ? `${trial.score.ours}–${trial.score.theirs}` : "–"}</p><p className="text-[10px] text-fg-subtle uppercase">App analytics</p></div>
      <div className="tile px-2 py-2"><p className="text-xl font-semibold tabular-nums">{veoScore ? `${veoScore.ours}–${veoScore.theirs}` : "–"}</p><p className="text-[10px] text-fg-subtle uppercase">Veo, full match</p></div>
    </div>
    <SourceCompare app={appTeamData(appMoments, halves)} veo={{ stats: {}, events: veoEvents }} ours={team} theirs={opponent} />
    <MomentList title="Veo moments" source="Veo team data" moments={veoList} activeId={active} compact onPlay={m => playAt(m.id, m.time_s)} empty="Veo has no events in the analysed minutes." />
    <AppMomentList moments={appMoments} activeId={active} compact onPlay={m => playAt(m.id, m.time_s)} />
  </aside>;

  return <div className="mx-auto w-full max-w-[1800px] space-y-4 pb-10">
    <header className="flex flex-wrap items-end gap-4">
      <div className="mr-auto">
        <p className="mb-1 flex items-center gap-2 text-xs uppercase tracking-widest text-accent"><FlaskConical size={16} aria-hidden />Whole match analysed by the app{record.shared_by ? ` · shared by ${record.shared_by}` : ""}</p>
        <h1 className="flex flex-wrap items-center gap-3 text-2xl font-semibold">{record.title}
          <span className="rounded-full bg-warn px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-ink-950">{record.label}</span></h1>
        <p className="mt-1 text-sm text-fg-muted">{[...halves.map((h, i, all) => `${periodName(i, all.length)} ${formatClock(h[0])}–${formatClock(h[1])}`), `${windows.length} analysed ${windows.length === 1 ? "part" : "parts"}`].join(" · ")}.
          The app's moments are a model's unconfirmed suggestions; Veo's are listed beside them to compare.</p>
      </div>
      <p className="tile px-4 py-2 text-sm tabular-nums">{formatClock(now)}</p>
    </header>
    <nav aria-label="Parts of the match" className="flex flex-wrap gap-1.5">
      {windows.map((x, i) => <button key={x.job_id} type="button" aria-pressed={i === index} onClick={() => { setIndex(i); setSeek({ t: startIn(windows, i), n: Date.now() }); }}
        className={`min-h-9 rounded-md border px-3 text-sm tabular-nums ${i === index ? "border-accent bg-accent/15 text-fg" : "border-line text-fg-muted hover:text-fg"}`}>
        {formatClock(x.offset_s)}–{formatClock(x.offset_s + x.duration_s)}</button>)}
    </nav>
    {jobs[index]?.isError ? <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">{rail}<p role="alert" className="panel p-4 text-warn">{jobs[index].error?.message}</p></div>
      : !job ? <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">{rail}<p className="panel p-4 text-sm text-fg-muted">Loading this part of the match…</p></div>
      : <LabBaseContext.Provider value={{ base, readOnly: true }}>
          <Workspace key={job.id} job={job} others={others} sample={sample} onQueued={() => undefined}
            viewer={{ rail, seek, onTime, onEnded, kickOff: kickOff === null ? null : kickOff - (w?.offset_s ?? 0) }} />
        </LabBaseContext.Provider>}
  </div>;
}
