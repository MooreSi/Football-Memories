import { useEffect, useRef, useState } from "react";
import type { AnalyticsTag } from "../videoLab/analyticsTags";
import { isMoment, possessionShare } from "../videoLab/possession";
import { BASE, csrfToken } from "../videoLab/useLabData";

/* App spec 1280 (revision 2): the Video Lab is where a match is analysed and edited; the library
 * shows the final version. A window of a published whole match keeps a "library version" of its
 * analytics: every app analytic the Lab shows for the run (with your labels, kits and pitch edits),
 * in run time, and each team's time on the ball. The Lab saves it whenever what it shows changes,
 * so the library lists the whole match's analytics without loading every window's tracking files,
 * and an edit in the Lab reaches the library without analysing again. */

export type LibraryTag = Pick<AnalyticsTag, "id" | "type" | "team" | "time_s" | "end_s" | "track_id" | "evidence" | "to_track_id" | "metres" | "speed_ms">;
export type LibraryVersion = {
  source_sha256: string; review_revision: number; tags: LibraryTag[];
  possession?: { own: number; opponent: number }; job_id?: string; saved_at?: string;
};

const r3 = (t: number) => Math.round(t * 1000) / 1000;

/** What the library keeps of the Lab's analytics: the moments (possession is a statistic, kept as
 *  each team's seconds on the ball), with only the fields the library lists and counts. */
export function libraryVersion(analytics: AnalyticsTag[], sourceSha: string, revision: number): LibraryVersion {
  const tags = analytics.filter(t => isMoment(t) && t.time_s >= 0).map(t => {
    const tag: LibraryTag = { id: t.id.slice(0, 96).replace(/[^A-Za-z0-9_.:-]/g, "-"), type: t.type, team: t.team, time_s: r3(t.time_s), end_s: r3(Math.max(t.time_s, t.end_s)),
      track_id: t.track_id ?? null, evidence: (t.evidence ?? "").slice(0, 300) };
    if (typeof t.to_track_id === "number") tag.to_track_id = t.to_track_id;
    if (typeof t.metres === "number" && Number.isFinite(t.metres)) tag.metres = Math.round(Math.min(500, Math.max(0, t.metres)) * 10) / 10;
    if (typeof t.speed_ms === "number" && Number.isFinite(t.speed_ms)) tag.speed_ms = Math.round(Math.min(100, Math.max(0, t.speed_ms)) * 10) / 10;
    return tag;
  });
  const held = possessionShare(analytics)?.held_s;
  return { source_sha256: sourceSha, review_revision: revision, tags, ...(held ? { possession: { own: held.own, opponent: held.opponent } } : {}) };
}

/** The part that matters when deciding whether the saved version is out of date. */
const sameAs = (a: LibraryVersion | null, b: LibraryVersion) => !!a && JSON.stringify([a.source_sha256, a.tags, a.possession ?? null]) === JSON.stringify([b.source_sha256, b.tags, b.possession ?? null]);

export type SaveState = "idle" | "saving" | "saved" | "current" | "error";

/** Keeps a published window's library version up to date from the Lab: once the run's files have
 *  loaded (`ready`) and what it shows has been still for a moment, the version is saved if it
 *  differs from the one stored. */
export function useLibraryVersionSave(jobId: string, version: LibraryVersion | null, ready: boolean): SaveState {
  const [state, setState] = useState<SaveState>("idle");
  const stored = useRef<{ job: string; value: LibraryVersion | null } | null>(null);
  useEffect(() => { stored.current = null; setState("idle"); }, [jobId]);
  useEffect(() => {
    if (!ready || !version) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        if (stored.current?.job !== jobId) {
          const got = await fetch(`${BASE}/jobs/${jobId}/library-analytics`, { credentials: "same-origin", cache: "no-store" });
          stored.current = { job: jobId, value: got.ok ? await got.json() as LibraryVersion : null };
        }
        if (cancelled) return;
        if (sameAs(stored.current.value, version)) { setState("current"); return; }
        setState("saving");
        const put = await fetch(`${BASE}/jobs/${jobId}/library-analytics`, { method: "PUT", credentials: "same-origin",
          headers: { "Content-Type": "application/json", "X-CSRF-Token": await csrfToken() }, body: JSON.stringify(version) });
        if (!put.ok) throw new Error(String(put.status));
        stored.current = { job: jobId, value: await put.json() as LibraryVersion };
        if (!cancelled) setState("saved");
      } catch {
        if (!cancelled) setState("error");
      }
    }, 2500);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [jobId, version, ready]);
  return state;
}
