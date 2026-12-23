import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Review } from "./labTypes";
import type { SavedModel } from "./kits";
import { joinMarks, splitMarks } from "./boxShapes";

export { VIDEO_LAB_BASE as BASE } from "../../api/videoLabEndpoint";
import { VIDEO_LAB_BASE as BASE } from "../../api/videoLabEndpoint";

/** App spec 1280: where the lab's run data is read from. The Video Lab itself uses the lab API; a
 *  published match (shared read-only) wraps the same views in its own base, which serves the same
 *  paths for its runs only. Read at render, so the lab's endpoint choice still applies. */
export const LabBaseContext = createContext<{ base: string; readOnly: boolean } | null>(null);
export function useLabBase(): string { return useContext(LabBaseContext)?.base ?? BASE; }
/** A shared, read-only view: nothing is saved (the share has no write routes). */
export function useLabReadOnly(): boolean { return useContext(LabBaseContext)?.readOnly ?? false; }

/** A fixed-name, manifest-declared artifact of a completed run; absent files are never requested. */
export function useJobFile<T>(jobId: string, name: string, available: boolean, validate: (value: unknown) => value is T) {
  const base = useLabBase();
  return useQuery({
    queryKey: ["video-lab-file", base, jobId, name], enabled: available, retry: false, staleTime: Infinity,
    queryFn: async () => {
      const response = await fetch(`${base}/jobs/${jobId}/files/${name}`, { credentials: "same-origin", cache: "no-store" });
      if (!response.ok) throw new Error(`${name} unavailable`);
      const value: unknown = await response.json();
      if (!validate(value)) throw new Error(`${name} invalid`);
      return value;
    },
  });
}

export async function csrfToken() {
  const me = await fetch("/_portal/api/me", { credentials: "same-origin", cache: "no-store" });
  if (!me.ok) throw new Error("Please sign in again.");
  return (await me.json() as { csrf_token: string }).csrf_token;
}

/** A review as the lab uses it, every list present (the server leaves empty ones out of a new review). */
export const asReview = (review: Partial<Review>): Review => {
  const { marks, shapes } = splitMarks(review.pitch_keyframes ?? []);
  return {
    revision: 0, source_sha256: "", events: [], identities: [], reviewed_intervals: [], review_complete: false,
    track_labels: [], group_labels: [], rejected_suggestions: [], ...review, pitch_keyframes: marks,
    // Spec 1480: the penalty boxes you shaped travel among the pitch marks; here they are apart from them.
    ...(shapes.length ? { box_shapes: shapes } : {}),
  };
};

/** What a save sends: only the keys the gateway knows, and the newer ones only once used. */
export function reviewBody(review: Review) {
  return {
    revision: review.revision, source_sha256: review.source_sha256,
    events: review.events.map(({ id, type, time_s, track_id, confirmed, team }) => ({ id, type, time_s, track_id, confirmed, team: team ?? null })),
    identities: review.identities.map(({ track_id, player_id, start_s, end_s }) => ({ track_id, player_id, start_s, end_s })),
    reviewed_intervals: review.reviewed_intervals, review_complete: review.review_complete,
    track_labels: review.track_labels, group_labels: review.group_labels, rejected_suggestions: review.rejected_suggestions,
    pitch_keyframes: joinMarks(review.pitch_keyframes ?? [], review.box_shapes ?? []), pitch_size: review.pitch_size ?? null,
    ...(review.pitch_panorama !== undefined ? {pitch_panorama:review.pitch_panorama}:{}),
    ...(review.pitch_boundaries !== undefined ? {pitch_boundaries:review.pitch_boundaries}:{}),
    // Spec 930: sent only once a label made on the video has a moment (older gateways refuse the key).
    ...(review.label_moments?.length ? { label_moments: review.label_moments.map(({ track_id, time_s }) => ({ track_id, time_s })) } : {}),
    // Sent only once you set one, so reviews without numbers still save against an older gateway.
    ...(review.shirt_numbers !== undefined ? { shirt_numbers: review.shirt_numbers.map(({ track_id, number }) => ({ track_id, number })) } : {}),
    // App spec 1220: sent only once set, like the shirt numbers above.
    ...(review.meeting_checks?.length ? { meeting_checks: review.meeting_checks.map(({ job_id, a, b, start_s, answer }) => ({ job_id, a, b, start_s, answer })) } : {}),
    // App spec 1470: numbered players; sent once you answered anything, an undone answer included.
    ...(review.squad ? { squad: { marks: review.squad.marks.map(({ job_id, track, time_s, player }) => ({ job_id, track, time_s, player })), subs: review.squad.subs.map(({ time_s, off, on }) => ({ time_s, off, on })), tags: review.squad.tags.map(({ player, tag }) => ({ player, tag })) } } : {}),
    ...(review.match_names?.length ? { match_names: review.match_names.map(({ number, player_id }) => ({ number, player_id })) } : {}),
  };
}

export type SaveState = "idle" | "pending" | "saving" | "saved" | "error";

/** Saves a run's review (spec 1290 also saves the settings carried into another part of a match). */
export async function putReview(jobId: string, review: Review): Promise<Review> {
  const token = await csrfToken();
  const response = await fetch(`${BASE}/jobs/${jobId}/review`, { method: "PUT", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-CSRF-Token": token }, body: JSON.stringify(reviewBody(review)) });
  if (!response.ok) throw new Error(response.status === 409 ? "Your labels changed in another window. Reload the page before continuing." : "Your labels could not be saved. Undo the last change or reload.");
  return await response.json() as Review;
}

/**
 * Saves sent as a review closed (spec 890: label in Training, switch to Analysis at once), by run.
 * Opening that run again waits for its save, so it shows the change and the revision after it.
 */
const closing = new Map<string, Promise<void>>();

function sendOnClose(jobId: string, review: Review, before: Promise<number | null> | null) {
  const sent = (async () => {
    // A save already on its way sets the revision this one follows.
    const revision = before ? await before : null;
    await putReview(jobId, revision === null ? review : { ...review, revision });
  })().catch(() => undefined);
  closing.set(jobId, sent);
  void sent.then(() => { if (closing.get(jobId) === sent) closing.delete(jobId); });
}

/** Your labels for one run, saved automatically shortly after each change (revisioned, CSRF). No run (""): no labels. */
export function useReview(jobId: string, delay = 1200) {
  const base = useLabBase(), readOnly = useLabReadOnly();
  const [review, setReview] = useState<Review | null>(null);
  const [state, setState] = useState<SaveState>("idle");
  const [error, setError] = useState("");
  const latest = useRef<Review | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saving = useRef(false);
  // A change not sent yet, the save on its way (resolving to its new revision), and which opening of a run this is.
  const unsent = useRef(false);
  const inFlight = useRef<Promise<number | null> | null>(null);
  const opening = useRef(0);
  useEffect(() => {
    let live = true;
    const open = ++opening.current;
    latest.current = null;
    setReview(null); setState("idle"); setError("");
    if (!jobId) return;
    (closing.get(jobId) ?? Promise.resolve())
      .then(() => fetch(`${base}/jobs/${jobId}/review`, { credentials: "same-origin", cache: "no-store" }))
      .then(async response => { if (!response.ok) throw new Error("Your labels could not be loaded. Reload the page."); return asReview(await response.json() as Partial<Review>); })
      .then(value => { if (live) { latest.current = value; setReview(value); } })
      .catch((e: unknown) => { if (live) { setError(e instanceof Error ? e.message : "Labels unavailable."); setState("error"); } });
    return () => {
      live = false;
      if (opening.current === open) opening.current++;
      if (timer.current) { clearTimeout(timer.current); timer.current = null; }
      // A change still waiting is sent now rather than dropped with the panel.
      if (unsent.current && latest.current) sendOnClose(jobId, latest.current, inFlight.current);
      unsent.current = false;
    };
  }, [jobId, base]);
  const save = useCallback(async () => {
    const current = latest.current;
    if (!current || saving.current) return;
    const open = opening.current;
    saving.current = true; unsent.current = false; setState("saving");
    const sending = (async (): Promise<number | null> => {
      try {
        const saved = await putReview(jobId, current);
        // Closed while saving: what follows belongs to the close (sendOnClose), not to this panel.
        if (opening.current !== open) return saved.revision;
        const changedMeanwhile = latest.current !== current;
        latest.current = changedMeanwhile ? { ...latest.current!, revision: saved.revision } : asReview(saved);
        setReview(latest.current);
        setState(changedMeanwhile ? "pending" : "saved"); setError("");
        if (changedMeanwhile) timer.current = setTimeout(() => void save(), delay);
        return saved.revision;
      } catch (e) {
        if (opening.current === open) { setError(e instanceof Error ? e.message : "Your labels could not be saved."); setState("error"); }
        return null;
      } finally { saving.current = false; inFlight.current = null; }
    })();
    inFlight.current = sending;
    await sending;
  }, [jobId, delay]);
  const update = useCallback((change: (review: Review) => Review) => {
    if (!latest.current || readOnly) return;
    latest.current = change(latest.current);
    unsent.current = true;
    setReview(latest.current); setState("pending");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), delay);
  }, [save, delay, readOnly]);
  return { review, update, state, error, saveNow: save };
}

/** A fixed-name text artifact (e.g. `detections.jsonl`), fetched once. */
export function useJobText(jobId: string, name: string, available: boolean) {
  const base = useLabBase();
  return useQuery({
    queryKey: ["video-lab-text", base, jobId, name], enabled: available, retry: false, staleTime: Infinity,
    queryFn: async () => {
      const response = await fetch(`${base}/jobs/${jobId}/files/${name}`, { credentials: "same-origin", cache: "no-store" });
      if (!response.ok) throw new Error(`${name} unavailable`);
      return response.text();
    },
  });
}

/** Saved human-only learned models of your other titled runs (spec 660), newest first, at most six. */
export function useSavedModels(others: { id: string; match_title?: string }[]) {
  const runs = others.filter(j => j.match_title).slice(0, 6);
  const base = useLabBase();
  return useQuery({
    queryKey: ["video-lab-saved-models", base, runs.map(r => r.id)], enabled: runs.length > 0, retry: false, staleTime: 60_000,
    queryFn: async () => (await Promise.all(runs.map(async run => {
      try {
        const response = await fetch(`${base}/jobs/${run.id}/review/learned-model`, { credentials: "same-origin", cache: "no-store" });
        if (!response.ok) return null;
        const model = await response.json() as { examples?: unknown };
        return Array.isArray(model.examples) ? { title: run.match_title ?? "", examples: model.examples as SavedModel["examples"] } : null;
      } catch { return null; }
    }))).filter((m): m is SavedModel => m !== null),
  });
}
