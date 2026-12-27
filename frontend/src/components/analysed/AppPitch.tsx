import { useMemo, type RefObject } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { analysedBase, recordKickOff, type TrialMatch } from "../../api/analysedMatches";
import { getAnalysed } from "../../api/analysedFiles";
import { windowAt } from "../../lib/appMatch";
import { formatClock } from "../../lib/format";
import { LabBaseContext } from "../videoLab/useLabData";
import type { KitPrototype } from "../videoLab/kits";
import type { LabSample } from "../videoLab/useHudlRun";
import { matchKits } from "./libraryVersion";
import type { MatchPlayers } from "./matchPlayers";
import { Workspace, type LabJob } from "../../pages/VideoLabPage";

/* Owner request 14 December 2026: on a Veo match the app analysed, the 2D button shows the match on
 * the Lab's 2D pitch under the player's buttons while Veo's video plays on. The part of the match at
 * the playhead is drawn as the Lab draws it (read-only), moving with the video's frames. */

/** now: match time. The video is Veo's own (run time 0 at the part's offset) unless `playing` says
 *  which part the video shows and where its run time 0 is (the analysed match's joined video). */
export function AppPitch({ trial, now, videoRef, playing, players }: { trial: TrialMatch; now: number; videoRef: RefObject<HTMLVideoElement | null>;
  playing?: { job_id: string; shift: number } | null;
  /** Spec 1750: the match's numbered players, for their numbers on the markers. */
  players?: Pick<MatchPlayers, "tagAt" | "oursAt" | "filmAt" | "tags"> | null }) {
  const record = trial.record, base = analysedBase(record.id);
  const part = playing !== undefined ? (playing ? trial.windows.find(w => w.window.job_id === playing.job_id)?.window ?? null : null) : windowAt(trial.windows.map(w => w.window), now);
  // Every part's run (shared with the analysed match page): the Lab reads kits from related runs.
  const jobs = useQueries({ queries: record.windows.map(w => ({ queryKey: ["analysed-job", record.id, w.job_id], queryFn: () => getAnalysed<LabJob>(`${base}/jobs/${w.job_id}`), retry: false, staleTime: 60_000 })) });
  const samples = useQuery({ queryKey: ["analysed-samples", record.id], queryFn: () => getAnalysed<LabSample[]>(`${base}/samples`), retry: false, staleTime: 60_000 });
  const index = part ? record.windows.findIndex(w => w.job_id === part.job_id) : -1;
  const job = index >= 0 ? jobs[index] : undefined;
  const sample = job?.data && samples.data ? samples.data.find(s => s.id === job.data.sample_id) ?? null : undefined;
  const taughtKey = part ? JSON.stringify(matchKits(trial.windows.map(w => w.version), part.job_id)) : "[]";
  const published = useMemo(() => part ? { ownKitIndex: part.own_kit_index, taught: JSON.parse(taughtKey) as KitPrototype[] } : undefined, [part?.job_id, part?.own_kit_index, taughtKey]);
  const others: LabJob[] = useMemo(() => [
    ...jobs.flatMap(q => q.data ? [q.data] : []),
    ...record.kit_runs.map(kit => ({ id: kit, match_title: record.match.kit_titles?.[kit], state: "complete", progress: 1 })),
  ], [jobs.map(q => q.data?.id).join(","), record.kit_runs, record.match.kit_titles]);
  const kickOff = recordKickOff(record);

  return <section aria-label="2D match" className="space-y-2">
    {!part ? <p className="panel p-3 text-sm text-fg-muted">No 2D pitch at {formatClock(now)}: the app analysed this match from kick-off, a part at a time, and this moment is in none of them (the warm-up or half-time).</p>
      : job?.isError ? <p role="alert" className="panel p-3 text-sm text-warn">{job.error?.message}</p>
      : !job?.data ? <p className="panel p-3 text-sm text-fg-muted">Loading the 2D pitch…</p>
      : <LabBaseContext.Provider value={{ base, readOnly: true }}>
        <Workspace key={part.job_id} job={job.data} others={others} sample={sample} onQueued={() => undefined} published={published}
          viewer={{ rail: null, seek: null, kickOff: kickOff === null ? null : kickOff - part.offset_s,
            pitch: { at: Math.max(0, now - part.offset_s), videoRef, shift: playing ? playing.shift : part.offset_s, players: players ?? undefined } }} />
      </LabBaseContext.Provider>}
  </section>;
}
