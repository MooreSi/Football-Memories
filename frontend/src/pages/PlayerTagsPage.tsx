import { type ReactNode, useCallback, useMemo, useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { Tags } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { getAnalysed } from "../api/analysedFiles";
import { analysedBase, recordKickOff, useTrialMatches, type TrialMatch } from "../api/analysedMatches";
import { matchKits } from "../components/analysed/libraryVersion";
import { MomentsToCheck } from "../components/playerTags/MomentsToCheck";
import { TagRoster } from "../components/playerTags/TagRoster";
import { useSharedSquad, type TagSave } from "../components/playerTags/useSharedSquad";
import type { KitPrototype } from "../components/videoLab/kits";
import type { LabSample } from "../components/videoLab/useHudlRun";
import { LabBaseContext } from "../components/videoLab/useLabData";
import type { PartStart } from "../components/videoLab/useSquadNumbers";
import { formatClock } from "../lib/format";
import { nameKey, useMatchNames } from "../lib/matchPlayerNames";
import { Workspace, type LabJob } from "./VideoLabPage";

/* App spec 1720 (owner, 27 December 2026): Player Tags, a cut-down Video Lab. Somebody with the Player Tags switch
 * puts the numbers on our players right, and names them, in the analysed matches of their library. Nothing is
 * analysed, queued or deleted here; a correction is saved through the match (the gateway checks the switch) and is
 * one set of answers for every part of it, which the match page and Player Stats read for everybody who sees it. */

const SAVE: Record<TagSave, string> = {
  idle: "Changes save by themselves, for everybody who can see this match.",
  pending: "Saving your change…", saving: "Saving your change…",
  saved: "Saved. The match page and Player Stats now use these numbers, in every part of the match.",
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
      <p className="mt-1 max-w-3xl text-sm text-fg-muted">Put the numbers on our players right, and name them. Watch a match in the library, click a player whose number is wrong and say who they are. Nothing is analysed again: the match page and Player Stats use your change straight away.</p>
    </header>
    {trials.isPending ? <p role="status" className="panel p-5 text-sm text-fg-muted">Loading the matches in your library…</p>
      : !trial ? <p className="panel p-5 text-sm text-fg-muted">There are no analysed matches in your library yet. A match appears here once the app has analysed it and it is in your library.</p>
      : <TagMatch key={trial.record.id} trial={trial} picker={<label className="block text-sm">Analysis run
          <select className="mt-1 block w-full rounded-lg border border-line bg-ink-900 p-2" value={trial.record.id} onChange={e => setPicked(e.target.value)}>
            {matches.map(({ record: r }) => <option key={r.id} value={r.id}>{r.title} · {r.label} · {r.windows.length} {r.windows.length === 1 ? "part" : "parts"}</option>)}</select></label>} />}
  </div>;
}

function TagMatch({ trial, picker }: { trial: TrialMatch; picker: ReactNode }) {
  const record = trial.record, base = analysedBase(record.id), numbered = record.match.provider !== "hudl";
  const [selected, setSelected] = useState(record.windows[0].job_id);
  // A moment or a question in another part of the match opens that part here, in the same player.
  const [start, setStart] = useState<{ job: string; at: PartStart } | null>(null);
  const openPart = useCallback((id: string, at: PartStart) => { setStart({ job: id, at }); setSelected(id); }, []);
  const jobs = useQueries({ queries: record.windows.map(w => ({ queryKey: ["analysed-job", record.id, w.job_id], queryFn: () => getAnalysed<LabJob>(`${base}/jobs/${w.job_id}`), retry: false, staleTime: 60_000 })) });
  const samples = useQuery({ queryKey: ["analysed-samples", record.id], queryFn: () => getAnalysed<LabSample[]>(`${base}/samples`), retry: false, staleTime: 60_000 });
  const shared = useSharedSquad(record.id, undefined, numbered), run = shared.numbers?.run;
  const names = useMatchNames(run ? trial : undefined).data?.names;
  const named = useCallback((player: string) => run ? names?.[nameKey(player, run)] : undefined, [names, run]);
  const index = Math.max(0, record.windows.findIndex(w => w.job_id === selected)), part = record.windows[index], loaded = jobs[index], job = loaded?.data;
  const kickOff = recordKickOff(record);
  // The kits taught in the match's other parts (the referee and keepers labelled in the Lab), as the match page reads them.
  const taughtKey = JSON.stringify(matchKits(trial.windows.map(w => w.version), part.job_id));
  const published = useMemo(() => ({ ownKitIndex: part.own_kit_index, taught: JSON.parse(taughtKey) as KitPrototype[] }), [part.own_kit_index, taughtKey]);
  const others: LabJob[] = useMemo(() => [
    ...jobs.flatMap(q => q.data ? [q.data] : []),
    ...record.kit_runs.map(kit => ({ id: kit, match_title: record.match.kit_titles?.[kit], state: "complete", progress: 1 })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [jobs.map(q => q.data?.id).join(","), record.kit_runs, record.match.kit_titles]);
  const whole = !!job?.artifacts?.includes("veo_geometry.json") && job.artifacts.includes("pitch_tracks.json");
  const outside = whole && shared.numbers && !shared.numbers.doc.windows.some(w => w.job_id === part.job_id);
  return <>
    <nav className="panel space-y-2 p-3" aria-label="Match and part">{picker}
      <div role="group" aria-label="Parts of the match" className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="mr-1 text-fg-muted">Part</span>
        {record.windows.map((w, i) => <button key={w.job_id} type="button" aria-pressed={w.job_id === part.job_id} onClick={() => setSelected(w.job_id)}
          className={`rounded-full border px-2.5 py-1 tabular-nums ${w.job_id === part.job_id ? "border-accent bg-accent/15 text-fg" : "border-line text-fg-muted hover:bg-white/5"}`}>{i + 1} · {formatClock(w.offset_s)}–{formatClock(w.offset_s + w.duration_s)}</button>)}
        {record.shared_by && <span className="text-fg-subtle">Shared by {record.shared_by}.</span>}
      </div>
      {numbered && shared.numbers && <p role="status" aria-label="Your changes" className={`text-xs ${shared.state === "error" ? "text-warn" : shared.state === "saved" ? "text-ok" : "text-fg-muted"}`}>{SAVE[shared.state]}</p>}
    </nav>
    {numbered && shared.none && <p role="status" className="panel p-3 text-sm text-fg-muted">This match's players have not been numbered yet. The app numbers them by itself after a match is analysed; until then there is nothing to tag here.</p>}
    {shared.failed && <p role="alert" className="panel p-3 text-sm text-warn">The numbered players could not be loaded. Reload the page to try again.</p>}
    {outside && <p role="status" className="panel p-3 text-sm text-fg-muted">This part was not among the parts the players were numbered from, so it has no numbers to put right.</p>}
    {loaded?.isError ? <p role="alert" className="panel p-5 text-warn">{loaded.error?.message}</p>
      : !job ? <div className="panel grid aspect-[32/9] place-items-center text-sm text-fg-muted">Loading this part of the match…</div>
      : <LabBaseContext.Provider value={{ base, readOnly: true }}>
          <Workspace key={job.id} job={job} others={others} sample={samples.data ? samples.data.find(s => s.id === job.sample_id) ?? null : undefined} onQueued={() => undefined} published={published}
            viewer={{ rail: null, seek: null, kickOff: kickOff === null ? null : kickOff - part.offset_s }}
            start={start?.job === job.id ? start.at : null} onStarted={() => setStart(null)} onOpenPart={openPart}
            tagger={{ squad: shared.numbers, named, side: panel => <>
              {panel && run && <TagRoster match={trial} panel={panel} run={run} />}
              {panel && <MomentsToCheck trial={trial} panel={panel} names={names} />}
              <section className="panel space-y-2 p-3 text-sm text-fg-muted" aria-label="How to check a player">
                <h2 className="font-semibold text-fg">How to check a player</h2>
                <ol className="list-decimal space-y-1 pl-5">
                  <li>Pause where you can see who it is. Slow the video down if it helps.</li>
                  <li>Click the player on the video (either view) and choose their number, or type their shirt number.</li>
                  <li>A dashed ring is a number the app is not sure of: those are the ones worth checking first.</li>
                </ol>
                <p className="text-xs">An answer is for the whole match, in every part. Undo last answer takes the last one back. Space plays and pauses.</p>
              </section></> }} />
        </LabBaseContext.Provider>}
  </>;
}
