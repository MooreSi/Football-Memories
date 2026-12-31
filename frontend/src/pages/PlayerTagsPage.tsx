import { type ReactNode, useCallback, useMemo, useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { Tags } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { getAnalysed } from "../api/analysedFiles";
import { analysedBase, recordKickOff, useTrialMatches, type TrialMatch } from "../api/analysedMatches";
import { matchKits } from "../components/analysed/libraryVersion";
import { useKept, type Kept } from "../components/playerTags/kept";
import { Button } from "../components/ui/Button";
import { MatchBar } from "../components/playerTags/MatchBar";
import { MatchFormat } from "../components/playerTags/MatchFormat";
import { MomentsToCheck } from "../components/playerTags/MomentsToCheck";
import { PositionQuestions, whoIs } from "../components/playerTags/PositionQuestions";
import { TagRoster } from "../components/playerTags/TagRoster";
import { useMatchRatings } from "../components/playerTags/useMatchRatings";
import { useLibraryPlayers } from "../components/analysed/matchPlayers";
import { useSharedSquad, type TagSave } from "../components/playerTags/useSharedSquad";
import type { AnalyticsTag } from "../components/videoLab/analyticsTags";
import { TagCaptions } from "../components/videoLab/NumberTag";
import type { KitPrototype } from "../components/videoLab/kits";
import type { LabSample } from "../components/videoLab/useHudlRun";
import { LabBaseContext } from "../components/videoLab/useLabData";
import type { PartStart } from "../components/videoLab/useSquadNumbers";
import { windowAt } from "../lib/appMatch";
import { titleAndDate } from "../lib/hudlFixture";
import { POSITION_SHORT } from "../lib/matchRating";
import { positionAt } from "../lib/playerPositions";
import { nameKey, useMatchNames } from "../lib/matchPlayerNames";
import { Workspace, type LabJob } from "./VideoLabPage";

/* App spec 1720 (owner, 27 December 2026): Player Tags, a cut-down Video Lab. Somebody with the Player Tags switch
 * puts the numbers on our players right, and names them, in the analysed matches of their library. Nothing is
 * analysed, queued or deleted here; a correction is saved through the match (the gateway checks the switch) and is
 * one set of answers for the whole of it, which the match page and Player Stats read for everybody who sees it.
 * Spec 1850 (owner, 27 December 2026): a match is one game here. That it was analysed in stretches is nobody's
 * business on this page: one bar covers the match, and each stretch takes over from the last by itself. */

const LEAD_S = 3, READY_S = 30, STEP_ON_S = 1.5;

const SAVE: Record<TagSave, string> = {
  idle: "Changes save by themselves, for everybody who can see this match.",
  pending: "Saving your change…", saving: "Saving your change…",
  saved: "Saved. The match page and Player Stats now use these numbers, for the whole match and everybody who can see it.",
  error: "Not saved.",
};

export default function PlayerTagsPage() {
  const trials = useTrialMatches(), [params] = useSearchParams();
  const [picked, setPicked] = useState<string | null>(params.get("match"));
  const matches = trials.data ?? [], trial = matches.find(t => t.record.id === picked) ?? matches[0];
  return <div className="mx-auto w-full max-w-[1800px] space-y-4 pb-10">
    <header>
      <p className="mb-1 flex items-center gap-2 text-xs uppercase tracking-widest text-accent"><Tags size={16} aria-hidden />Our players, by number</p>
      <h1 className="text-2xl font-semibold">Player Tags</h1>
      <p className="mt-1 max-w-3xl text-sm text-fg-muted">Put the numbers on our players right, and name them. Pick a match and watch it, click a player whose number is wrong and say who they are. Nothing is analysed again: the match page and Player Stats use your change straight away.</p>
    </header>
    {trials.isPending ? <p role="status" className="panel p-5 text-sm text-fg-muted">Loading the matches in your library…</p>
      : !trial ? <p className="panel p-5 text-sm text-fg-muted">There are no analysed matches in your library yet. A match appears here once the app has analysed it and it is in your library.</p>
      : <TagMatch key={trial.record.id} trial={trial} picker={<label className="block text-sm">Match
          <select className="mt-1 block w-full rounded-lg border border-line bg-ink-900 p-2" value={trial.record.id} onChange={e => setPicked(e.target.value)}>
            {matches.map(({ record: r }) => <option key={r.id} value={r.id}>{titleAndDate(r.title)}{matches.some(o => o.record.id !== r.id && o.record.title === r.title) && ` (${r.label})`}</option>)}</select></label>} />}
  </div>;
}

function TagMatch({ trial, picker }: { trial: TrialMatch; picker: ReactNode }) {
  const record = trial.record, base = analysedBase(record.id), numbered = record.match.provider !== "hudl";
  const [selected, setSelected] = useState(record.windows[0].job_id);
  // A moment or a question elsewhere in the match opens the run that has it, in the same player.
  const [start, setStart] = useState<{ job: string; at: PartStart } | null>(null);
  const openPart = useCallback((id: string, at: PartStart) => { setStart({ job: id, at }); setSelected(id); }, []);
  const [values, setValues] = useState<Record<string, unknown>>({}), kept: Kept = useMemo(() => ({ values, set: setValues }), [values]);
  // The run that comes next, loaded out of sight shortly before it is needed.
  const [coming, setComing] = useState<string | null>(null);
  const jobs = useQueries({ queries: record.windows.map(w => ({ queryKey: ["analysed-job", record.id, w.job_id], queryFn: () => getAnalysed<LabJob>(`${base}/jobs/${w.job_id}`), retry: false, staleTime: 60_000 })) });
  const samples = useQuery({ queryKey: ["analysed-samples", record.id], queryFn: () => getAnalysed<LabSample[]>(`${base}/samples`), retry: false, staleTime: 60_000 });
  const shared = useSharedSquad(record.id, undefined, numbered), run = shared.numbers?.run;
  const names = useMatchNames(run ? trial : undefined).data?.names;
  // Spec 2550: positions, the questions about a move, and each player's rating, from the library's count of who did what,
  // which takes a few seconds for a whole match, so only once asked for.
  const [rating, setRating] = useKept(kept, "ratings-open", false);
  const players = useLibraryPlayers(numbered && rating ? trial : undefined), found = players.data, rated = useMatchRatings(trial, found, numbered && rating);
  const named = useCallback((player: string) => run ? names?.[nameKey(player, run)] : undefined, [names, run]);
  // Owner: the number on a player says his name where named, and where he is playing at that moment of the match.
  const stretches = useMemo(() => new Map((rated.ratings?.players ?? []).map(p => [p.player, p.stretches])), [rated.ratings]);
  const caption = useCallback((player: string, t: number) => {
    const where = stretches.get(player), position = where?.length ? positionAt(where, t) : null;
    return [named(player), position && POSITION_SHORT[position]].filter(Boolean).join(" · ") || undefined;
  }, [stretches, named]);
  const sayWho = (player: string) => whoIs(player, found?.tags.get(player), named(player));
  const index = Math.max(0, record.windows.findIndex(w => w.job_id === selected)), part = record.windows[index], loaded = jobs[index], job = loaded?.data;
  const kickOff = recordKickOff(record);
  const windows = useMemo(() => [...record.windows].sort((a, b) => a.offset_s - b.offset_s), [record.windows]);
  const first = windows[0].offset_s, last = Math.max(...windows.map(w => w.offset_s + w.duration_s)), end = part.offset_s + part.duration_s;
  const next = windows.find(w => w.offset_s + w.duration_s > end && w.job_id !== part.job_id);
  const inFilm = (t: number) => t >= part.offset_s && t < end;
  /** Goes to a match time. Between the halves nothing was analysed: play goes on from where it starts again. */
  const seek = (t: number, play: boolean) => {
    const at = Math.min(last - 0.5, Math.max(first, t));
    const w = inFilm(at) ? part : windowAt(windows, at) ?? windows.find(x => x.offset_s >= at) ?? windows[windows.length - 1];
    openPart(w.job_id, { t: Math.max(0, at - w.offset_s), play, answering: false, sameView: true });
  };
  const near = part.duration_s - READY_S, nextJob = next?.job_id;
  const onTime = useCallback((t: number) => { if (nextJob && t >= near) setComing(nextJob); }, [near, nextJob]);
  // The match page's analytics, as the pitch map's table reads them.
  const analytics = useMemo<AnalyticsTag[]>(() => trial.analytics.map(t => ({ ...t, track_id: t.track_id ?? null })), [trial.analytics]);
  const goOn = () => {
    if (!next) return;
    const on = () => seek(Math.max(end, next.offset_s), true), typing = document.activeElement;
    // Somebody half way through a name is not interrupted: the match goes on once they leave the box.
    if (typing instanceof HTMLInputElement && typing.type === "text") typing.addEventListener("blur", () => setTimeout(on), { once: true }); else on();
  };
  const stepMoment = (t: number, dir: 1 | -1) => {
    const to = dir > 0 ? trial.analytics.find(m => m.time_s - LEAD_S > t + 0.5) : [...trial.analytics].reverse().find(m => m.time_s - LEAD_S < t - STEP_ON_S);
    if (to) seek(to.time_s - LEAD_S, true);
  };
  // The kits taught in the match's other runs (the referee and keepers labelled in the Lab), as the match page reads them.
  const published = useMemo(() => new Map(record.windows.map(w => [w.job_id, { ownKitIndex: w.own_kit_index, taught: matchKits(trial.windows.map(x => x.version), w.job_id) as KitPrototype[] }])), [record.windows, trial.windows]);
  const others: LabJob[] = useMemo(() => [
    ...jobs.flatMap(q => q.data ? [q.data] : []),
    ...record.kit_runs.map(kit => ({ id: kit, match_title: record.match.kit_titles?.[kit], state: "complete", progress: 1 })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [jobs.map(q => q.data?.id).join(","), record.kit_runs, record.match.kit_titles]);
  const whole = !!job?.artifacts?.includes("veo_geometry.json") && job.artifacts.includes("pitch_tracks.json");
  const outside = whole && shared.numbers && !shared.numbers.doc.windows.some(w => w.job_id === part.job_id);
  return <>
    <nav className="panel space-y-2 p-3" aria-label="Which match">{picker}
      {record.shared_by && <p className="text-xs text-fg-subtle">Shared by {record.shared_by}.</p>}
      {numbered && shared.numbers && <p role="status" aria-label="Your changes" className={`text-xs ${shared.state === "error" ? "text-warn" : shared.state === "saved" ? "text-ok" : "text-fg-muted"}`}>{SAVE[shared.state]}</p>}
    </nav>
    {numbered && shared.none && <p role="status" className="panel p-3 text-sm text-fg-muted">This match's players have not been numbered yet. The app numbers them by itself after a match is analysed; until then there is nothing to tag here.</p>}
    {shared.failed && <p role="alert" className="panel p-3 text-sm text-warn">The numbered players could not be loaded. Reload the page to try again.</p>}
    {outside && <p role="status" className="panel p-3 text-sm text-fg-muted">Our players were not numbered in this stretch of the match, so there is nothing to put right here. The rest of the match has their numbers.</p>}
    {!job && <>{loaded?.isError ? <p role="alert" className="panel p-5 text-warn">{loaded.error?.message}</p>
      : <div className="panel grid aspect-[32/9] place-items-center text-sm text-fg-muted">Loading the match…</div>}
      <MatchBar now={part.offset_s} from={first} to={last} playing={false} inFilm={() => false} onSeek={t => seek(t, false)} /></>}
    <LabBaseContext.Provider value={{ base, readOnly: true }}>
      {windows.map(w => {
        const shown = w.job_id === part.job_id, film = jobs[record.windows.indexOf(w)]?.data;
        if (!film || (!shown && w.job_id !== coming)) return null;
        return <TagCaptions.Provider key={film.id} value={(player, at) => caption(player, w.offset_s + at)}><Workspace job={film} background={!shown} others={others} sample={samples.data ? samples.data.find(s => s.id === film.sample_id) ?? null : undefined} onQueued={() => undefined} published={published.get(w.job_id)}
          viewer={{ rail: null, seek: null, kickOff: kickOff === null ? null : kickOff - w.offset_s, onTime: shown ? onTime : undefined, onEnded: goOn }}
          start={start?.job === film.id ? start.at : null} onStarted={() => setStart(null)} onOpenPart={openPart}
          tagger={{ squad: shared.numbers, named, kept, analytics, from: w.offset_s,
            bar: (at, on, onPlay) => <MatchBar now={w.offset_s + at} from={first} to={last} playing={on} inFilm={inFilm} onPlay={onPlay} onSeek={t => seek(t, on)} />,
            step: (at, by, play) => seek(w.offset_s + at + by, play), moment: (at, dir) => stepMoment(w.offset_s + at, dir), side: panel => <>
              {numbered && <section className="panel space-y-2 p-3" aria-label="Positions and ratings">
                <Button aria-expanded={rating} className="w-full justify-between" onClick={() => setRating(v => !v)}>Positions and ratings<span aria-hidden>{rating ? "−" : "+"}</span></Button>
                {rating && (players.isLoading || rated.loading ? <p role="status" className="text-sm text-fg-muted">Working out who did what and where they played…</p>
                  : players.isError || rated.failed ? <p role="alert" className="text-sm text-warn">The positions and ratings could not be worked out. Close this and open it again to retry.</p>
                  : <>{rated.ratings && <MatchFormat format={rated.ratings.format} saving={rated.save.isPending} onChoose={rated.setFormat} />}
                    <p className="text-xs text-fg-muted">Each player&rsquo;s position at kick-off, and their rating out of 10 for it, are in the list of players below, and beside their number on the video. Choose the right position where the app&rsquo;s guess is wrong.</p></>)}
              </section>}
              {rated.ratings && <PositionQuestions questions={rated.ratings.questions} called={sayWho} saving={rated.save.isPending}
                stretchesOf={p => rated.ratings?.players.find(e => e.player === p)?.stretches ?? []} onWatch={t => seek(t - LEAD_S, true)} onAnswer={rated.answer} />}
              {rated.save.isError && <p role="alert" className="panel p-3 text-sm text-warn">{rated.save.error.message}</p>}
              {panel && run && <TagRoster match={trial} panel={panel} run={run} kept={kept} rated={rated.ratings ? { ratings: rated.ratings, choose: rated.choose, saving: rated.save.isPending } : null} />}
              {panel && <MomentsToCheck trial={trial} panel={panel} names={names} kept={kept} />}
              <section className="panel space-y-2 p-3 text-sm text-fg-muted" aria-label="How to check a player">
                <h2 className="font-semibold text-fg">How to check a player</h2>
                <ol className="list-decimal space-y-1 pl-5">
                  <li>Pause where you can see who it is. Slow the video down if it helps.</li>
                  <li>Click the player on the video (either view) and choose their number, or type their shirt number.</li>
                  <li>A dashed ring is a number the app is not sure of: those are the ones worth checking first.</li>
                </ol>
                <p className="text-xs">An answer is for the whole match. Undo last answer takes the last one back. Space plays and pauses.</p>
              </section></> }} /></TagCaptions.Provider>;
      })}
    </LabBaseContext.Provider>
  </>;
}
