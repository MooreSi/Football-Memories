import { useMemo } from "react";
import { Link } from "react-router-dom";
import { isAppearance, isAssignments } from "../labTypes";
import { BASE, useJobFile, useReview, useSavedModels, type SaveState } from "../useLabData";
import { labPlace, labTeams, type RunFiles } from "../decisions";
import { isDense } from "../playArea";
import { isCameraMotion } from "../pitch";
import { isPanorama } from "../panorama";
import { isShirtCandidates, shirtNumbers } from "../shirtNumbers";
import { kitColour, rememberKits, type KitPrototype } from "../kits";
import { matchTitle, relatedRuns } from "../relatedRuns";
import { KitsLearned, LookAlikeGroups } from "../TeamSetup";
import { PeoplePicker } from "./PeoplePicker";
import { tally } from "./people";
import type { Run } from "./runs";
import { isPeopleDoc } from "../identityLayer";
import { isPitchTracks, pitchPeople } from "../veoPitch";

const SAVE: Record<SaveState, string> = { idle: "", pending: "Unsaved changes…", saving: "Saving…", saved: "All changes saved", error: "Not saved" };
const ourKit = (k: KitPrototype) => k.team === "own" && (k.role === "player" || k.role === "goalkeeper");

/**
 * One run's people and what your labels taught (spec 890). Teams are decided by `labTeams`, from the
 * same files and functions as the Analysis tab, so a person's ring here is their ring on the video.
 */export function RunPeople({ job, runs }: { job: Run; runs: Run[] }) {
  const has = (name: string) => job.artifacts?.includes(name) ?? false;
  const sha = job.summary?.source_sha256;
  const appearance = useJobFile(job.id, "track_appearance.json", has("track_appearance.json"), isAppearance);
  const assignments = useJobFile(job.id, "team_assignments.json", has("team_assignments.json"), isAssignments);
  const dense = useJobFile(job.id, "dense_tracks.json", has("dense_tracks.json"), isDense);
  const motion = useJobFile(job.id, "camera_motion.json", has("camera_motion.json"), isCameraMotion);
  const atlas = has("pitch_atlas.json") && has("pitch_atlas.jpg");
  const panorama = useJobFile(job.id, atlas ? "pitch_atlas.json" : "pitch_panorama.json", atlas || (has("pitch_panorama.json") && has("pitch_panorama.jpg")), isPanorama);
  const peopleFile = useJobFile(job.id, "identities.json", has("identities.json"), isPeopleDoc);
  const pitchTracks = useJobFile(job.id, "pitch_tracks.json", has("pitch_tracks.json"), isPitchTracks);
  const pitch = useMemo(() => pitchTracks.data ? pitchPeople(pitchTracks.data) : undefined, [pitchTracks.data]);
  const reads = useJobFile(job.id, "jersey_candidates.json", has("jersey_candidates.json"), isShirtCandidates);
  const { review, update, state, error } = useReview(job.id);
  const title = matchTitle(job, runs);
  // Kits taught in related runs, exactly as the Analysis tab finds them.
  const saved = useSavedModels(relatedRuns(title, runs.filter(o => o.id !== job.id && o.state === "complete")));
  const remembered = useMemo(() => rememberKits(saved.data ?? [], title ?? ""), [saved.data, title]);
  // Decide only once every file has arrived, so rings never show a half-built call.
  const settled = ![appearance, assignments, dense, motion, panorama, saved, peopleFile, pitchTracks].some(q => q.isLoading);
  const files: RunFiles | null = settled && review && assignments.data && sha
    ? { sourceSha: sha, assignments: assignments.data, review, appearance: appearance.data, dense: dense.data, motion: motion.data, panorama: panorama.data, remembered, title, people: peopleFile.data, pitch, pitchSize: pitchTracks.data?.pitch } : null;
  // Where the pitch is depends on the camera and the pitch marks, not on who you label.
  const place = useMemo(() => files && labPlace(files),
    [!!files, assignments.data, dense.data, motion.data, panorama.data, title, sha, review?.pitch_size, review?.pitch_panorama, review?.pitch_keyframes, review?.pitch_boundaries]);
  const teams = useMemo(() => files && place ? labTeams(files, place) : null, [place, review, appearance.data, dense.data, remembered, peopleFile.data, pitch]);
  const numbers = useMemo(() => shirtNumbers(reads.data, review?.shirt_numbers), [reads.data, review?.shirt_numbers]);

  if (appearance.isError) return <p role="alert" className="text-sm text-warn">This run's player pictures could not be loaded.</p>;
  if (!review || !appearance.data) return <p role="status" className="text-sm text-fg-muted">{error || "Loading this run's people…"}</p>;
  const counts = tally(review.track_labels);
  const carried = (teams?.kits ?? []).filter(k => ourKit(k) && !remembered.includes(k));
  return <div className="space-y-4">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <p className="text-sm"><strong>You identified {review.track_labels.length} {review.track_labels.length === 1 ? "person" : "people"}</strong>
        <span className="text-fg-muted">: {counts.own} our team, {counts.opponent} opponent, {counts.referee} referee, {counts.other} sideline</span></p>
      <div className="flex items-center gap-3 text-sm">
        <span role="status" className={state === "error" ? "text-warn" : "text-fg-muted"}>{error || SAVE[state]}</span>
        <Link to={{ search: `?run=${job.id}` }} className="text-accent underline">See them on the video</Link>
      </div>
    </div>
    <PeoplePicker jobId={job.id} appearance={appearance.data} review={review} update={update} verdicts={teams?.timeline.tracks} offPitch={teams?.offPitch} numbers={numbers} />
    <div className="space-y-3 rounded-xl border border-line p-3" aria-label="What your labels teach">
      <h3 className="text-sm font-semibold">What your labels teach</h3>
      {teams ? <KitsLearned kits={teams.kits} remembered={remembered} teams={teams.timeline.tracks} /> : <p className="text-sm text-fg-muted">{files || settled ? "This run has no shirt colours to learn kits from; labels still teach look-alikes." : "Working out kits…"}</p>}
      <p className="text-sm text-fg-muted"><strong className="text-fg">This match:</strong> every label re-decides everyone else straight away, here and on the video, by kit colour and by look-alikes; other windows of this match reuse every kit. Nothing is retrained on the worker.</p>
      <p className="text-sm text-fg-muted"><strong className="text-fg">Later matches:</strong> {!title ? "this run has no match title, so what it teaches stays with this match."
        : carried.length ? <>your team's kit{carried.length === 1 ? "" : "s"} <span className="inline-flex gap-1 align-middle">{carried.map((k, i) => <span key={i} className="inline-block size-3 rounded-sm border border-line" style={{ background: kitColour(k.lab) }} aria-hidden />)}</span> {carried.length === 1 ? "is" : "are"} reused on later matches that share a club name with “{title}”.</>
        : "label a few of your own players and your team's kit is reused on later matches that share a club name with this one."} Opponents, referees and sideline people change from match to match, so they teach this match only.</p>
      <a className="text-xs text-accent underline" href={`${BASE}/jobs/${job.id}/review/learned-model`}>View saved learned model</a>
    </div>
    {appearance.data.groups.length > 0 && <details className="rounded-xl border border-line p-3">
      <summary className="cursor-pointer text-sm font-semibold">Label a whole look-alike group</summary>
      <div className="mt-3"><LookAlikeGroups jobId={job.id} appearance={appearance.data} review={review} update={update} /></div>
    </details>}
  </div>;
}
