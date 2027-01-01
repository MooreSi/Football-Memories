import { useEffect, useRef, useState } from "react";
import type { AnalyticsTag } from "../videoLab/analyticsTags";
import type { KitPrototype } from "../videoLab/kits";
import { isMoment, possessionShare } from "../videoLab/possession";
import { BASE, csrfToken } from "../videoLab/useLabData";

/* App spec 1280 (revision 2): the Video Lab is where a match is analysed and edited; the library
 * shows the final version. A window of a published whole match keeps a "library version" of its
 * analytics: every app analytic the Lab shows for the run (with your labels, kits and pitch edits),
 * in run time, and each team's time on the ball. The Lab saves it whenever what it shows changes,
 * so the library lists the whole match's analytics without loading every window's tracking files,
 * and an edit in the Lab reaches the library without analysing again. */

export type LibraryTag = Pick<AnalyticsTag, "id" | "type" | "team" | "time_s" | "end_s" | "track_id" | "evidence" | "to_track_id" | "metres" | "speed_ms" | "how" | "from_track_id">;
export type LibraryVersion = {
  source_sha256: string; review_revision: number; tags: LibraryTag[];
  possession?: { own: number; opponent: number }; job_id?: string; saved_at?: string;
  /** The kits this window's labels taught (referee, keepers, teams), for the match's other windows. */
  kits?: KitPrototype[];
};

const r3 = (t: number) => Math.round(t * 1000) / 1000;

/** What the library keeps of the Lab's analytics: the moments (possession is a statistic, kept as
 *  each team's seconds on the ball), with only the fields the library lists and counts. */
export function libraryVersion(analytics: AnalyticsTag[], sourceSha: string, revision: number, taught: KitPrototype[] = []): LibraryVersion {
  const tags = analytics.filter(t => isMoment(t) && t.time_s >= 0).map(t => {
    const tag: LibraryTag = { id: t.id.slice(0, 96).replace(/[^A-Za-z0-9_.:-]/g, "-"), type: t.type, team: t.team, time_s: r3(t.time_s), end_s: r3(Math.max(t.time_s, t.end_s)),
      track_id: t.track_id ?? null, evidence: (t.evidence ?? "").slice(0, 300) };
    if (typeof t.to_track_id === "number") tag.to_track_id = t.to_track_id;
    if (typeof t.metres === "number" && Number.isFinite(t.metres)) tag.metres = Math.round(Math.min(500, Math.max(0, t.metres)) * 10) / 10;
    if (typeof t.speed_ms === "number" && Number.isFinite(t.speed_ms)) tag.speed_ms = Math.round(Math.min(100, Math.max(0, t.speed_ms)) * 10) / 10;
    if (t.how === "tackle" || t.how === "interception") tag.how = t.how;
    if (typeof t.from_track_id === "number") tag.from_track_id = t.from_track_id;
    return tag;
  });
  const held = possessionShare(analytics)?.held_s;
  const r1 = (n: number) => Math.round(Math.min(255, Math.max(0, n)) * 10) / 10;
  const kits = taught.slice(0, 24).map(k => ({ team: k.team, role: k.role, lab: k.lab.map(r1), examples: Math.max(1, Math.round(k.examples)), ...(k.spread ? { spread: k.spread.map(r1) } : {}) }));
  return { source_sha256: sourceSha, review_revision: revision, tags, ...(held ? { possession: { own: held.own, opponent: held.opponent } } : {}), ...(kits.length ? { kits } : {}) };
}

const kitKey = (k: KitPrototype) => `${k.team}|${k.role}`;

/** The kits the other windows of a published match taught (14 December 2026): for each kit (team and
 *  role), every shade from the one window whose labels saw it most. */
export function matchKits(versions: (LibraryVersion | null | undefined)[], here: string): KitPrototype[] {
  const best = new Map<string, { seen: number; kits: KitPrototype[] }>();
  for (const v of versions) {
    if (!v?.kits?.length || v.job_id === here) continue;
    const byKey = new Map<string, KitPrototype[]>();
    for (const k of v.kits) byKey.set(kitKey(k), [...(byKey.get(kitKey(k)) ?? []), k]);
    for (const [key, kits] of byKey) {
      const seen = kits.reduce((n, k) => n + k.examples, 0);
      if (seen > (best.get(key)?.seen ?? 0)) best.set(key, { seen, kits });
    }
  }
  return [...best.values()].flatMap(b => b.kits);
}

/** The part that matters when deciding whether the saved version is out of date. */
const sameAs = (a: LibraryVersion | null, b: LibraryVersion) => !!a && JSON.stringify([a.source_sha256, a.tags, a.possession ?? null, a.kits ?? null]) === JSON.stringify([b.source_sha256, b.tags, b.possession ?? null, b.kits ?? null]);

/** Spec 1410: the keepers decide which way each side attacks, and versions saved before they were found
 *  by position had whole parts' entries and chances on the wrong side. Spec 1420: the goals are judged by
 *  the restart after them and the model's shots are the chances. Older ones are worked out again. */
const RULES_SINCE = Date.parse("2026-12-22T16:15:00Z");
export const beforeRules = (v: LibraryVersion | null | undefined): boolean => !!v?.saved_at && Date.parse(v.saved_at) < RULES_SINCE;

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
        // One saved before the rules changed is saved again even when nothing in it moved, so it is not taken for stale for ever.
        if (sameAs(stored.current.value, version) && !beforeRules(stored.current.value)) { setState("current"); return; }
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
