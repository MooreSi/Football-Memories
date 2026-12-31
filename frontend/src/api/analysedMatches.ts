import type { JoinedGoal } from "../components/videoLab/oneGoal";
import { useQuery } from "@tanstack/react-query";
import { HOSTED } from "./hostedFlag";
import type { VeoMatch } from "./veo";
import { isMatchMoments, type MatchMoments } from "../components/videoLab/matchMoments";
import { appAnalytics, appHudlMoments, appScore, appTeamData, appTeamMoments, asVeoMoments, isTimeline, type AppMoment, type AppTag, type MatchTimeline, type PublishedWindow, withFilmSaves, type WindowData } from "../lib/appMatch";
import { withLeadUp } from "../lib/leadUp";
import { appSaves, type MatchSaves } from "../lib/goals";
import { matchKits, type LibraryVersion } from "../components/analysed/libraryVersion";
import { partSide } from "../components/analysed/matchSides";
import { kickOffOf, veoPeriods } from "../lib/broadcast";
import { matchRestarts } from "../components/videoLab/goalRestart";
import { matchThrowIns } from "../components/videoLab/throwRestart";
import { matchSetPieces } from "../components/videoLab/setPieceRestart";

/* App spec 1280: a whole-match analysis the owner published to named people's libraries, read
 * through the gateway's read-only share routes (hosted libraries only). */

export const ANALYSED_BASE = "/_portal/api/analysed-matches";
export const TRIAL_PREFIX = "analysed-";

export type AnalysedRecord = {
  id: string; title: string; label: string; veo_match_id: string; created_at: string;
  windows: PublishedWindow[]; kit_runs: string[];
  /** provider "hudl" (spec 1380): a Hudl match, its snapshot's events are Hudl's codings as Veo kinds. */
  match: Partial<VeoMatch> & { kit_titles?: Record<string, string>; provider?: "veo" | "hudl" };
  mine: boolean; shared_by?: string; shared_count?: number;
};
/** A published match as the library reads it: a Veo-shaped match whose score, events and team
 *  moments are the app's, with the record and its match moments beside it. Revision 2 (owner, 14 Dec
 *  2026): `analytics` is every app analytic of the match (each window's library version, saved by the
 *  Video Lab), `moments` the same as Hudl-style tags so the library's profile and recent moments read
 *  them as they read Hudl's, and `timeline` places the whole-match video (null until it is built). */
export type TrialMatch = VeoMatch & { trial: string; record: AnalysedRecord; app: AppMoment[]; analytics: AppTag[]; timeline: MatchTimeline | null; windows: WindowData[];
  /** Spec 1460: both keepers' saves, read on film where the shots were. */
  saves: MatchSaves;
  /** Spec 2280: the goals seen more than once and counted once. */
  joined?: JoinedGoal[] };

export const analysedBase = (id: string) => `${ANALYSED_BASE}/${id}`;
export const trialLink = (id: string) => `/analysed/${encodeURIComponent(id)}`;
export const isTrialId = (id: string) => id.startsWith(TRIAL_PREFIX);

export async function getJson(url: string): Promise<unknown> {
  const response = await fetch(url, { credentials: "same-origin", cache: "no-store" });
  if (!response.ok) throw new Error(`${response.status}`);
  return response.json();
}

/** The match's kick-off from the snapshot of Veo's halves and events (null when unknown). */
export function recordKickOff(record: AnalysedRecord): number | null {
  return kickOffOf(veoPeriods(record.match.halves, record.match.team_data?.events));
}

export function trialFrom(record: AnalysedRecord, files: (MatchMoments | null)[], versions: (LibraryVersion | null)[] = [], timeline: MatchTimeline | null = null): TrialMatch {
  // Spec 1290: each part's side follows the kits you taught in any part of the match (the record's is the last resort).
  const taught = versions.map((v, i) => v ? { ...v, job_id: v.job_id ?? record.windows[i]?.job_id } : null);
  const windows: WindowData[] = record.windows.map((w, i) => ({
    window: { ...w, own_kit_index: partSide(files[i]?.kits_ab, versions[i]?.kits ?? [], matchKits(taught, w.job_id), w.own_kit_index) },
    file: files[i] ?? null, version: versions[i] ?? null }));
  const events = record.match.team_data?.events;
  const joined: JoinedGoal[] = [];
  // Spec 2540 (owner, 31 December 2026: "rely on your own stats"): where the app's model read every part, Veo's events
  // decide nothing and only confirm; a match it has not read keeps them.
  const own = windows.length > 0 && windows.every(w => w.file);
  const analytics = own ? appAnalytics(windows, recordKickOff(record), null, null, null, j => joined.push(j), matchRestarts(events))
    : appAnalytics(windows, recordKickOff(record), matchRestarts(events), matchThrowIns(events), matchSetPieces(events), j => joined.push(j));
  const app = asVeoMoments(analytics);
  const m = record.match;
  const club = m.team ?? "Us";
  const moments = appHudlMoments(withLeadUp(analytics), windows, club);
  return {
    id: TRIAL_PREFIX + record.id, source: "veo", title: record.title, team: m.team ?? null, age_group: m.age_group ?? "",
    age_groups: m.age_groups, season_label: m.season_label, duration_s: m.duration_s, available: true, expiration_status: null,
    home_or_away: m.home_or_away ?? null, halves: m.halves, poster_url: timeline ? `${analysedBase(record.id)}/media/poster.jpg` : null,
    score: appScore(app), team_data: appTeamData(app, m.halves),
    moments, saves: appSaves(moments, club),
    team_moments: appTeamMoments(app),
    trial: record.label, record, app, analytics: withLeadUp(withFilmSaves(analytics)), timeline, windows, joined,
  };
}

async function loadTrials(): Promise<TrialMatch[]> {
  const records = await getJson(ANALYSED_BASE) as AnalysedRecord[];
  if (!Array.isArray(records)) return [];
  return Promise.all(records.map(async record => {
    const base = analysedBase(record.id);
    const optional = async <T,>(url: string, ok: (v: unknown) => v is T): Promise<T | null> => {
      try { const value = await getJson(url); return ok(value) ? value : null; } catch { return null; }
    };
    const [files, versions, timeline] = await Promise.all([
      Promise.all(record.windows.map(w => optional(`${base}/jobs/${w.job_id}/files/match_moments.json`, isMatchMoments))),
      Promise.all(record.windows.map(w => optional(`${base}/jobs/${w.job_id}/library-analytics`, isLibraryVersion))),
      optional(`${base}/media/timeline.json`, isTimeline),
    ]);
    return trialFrom(record, files, versions, timeline);
  }));
}

export const isLibraryVersion = (v: unknown): v is LibraryVersion => !!v && typeof v === "object" && Array.isArray((v as LibraryVersion).tags);

/** Published records alone (no window files), for the Video Lab to know which runs make a published
 *  match (the owner's own). */
export function usePublishedRecords() {
  return useQuery<AnalysedRecord[]>({
    queryKey: ["analysed-records"], enabled: HOSTED, retry: false, staleTime: 60_000,
    queryFn: () => getJson(ANALYSED_BASE).then(v => Array.isArray(v) ? v as AnalysedRecord[] : []).catch(() => []),
  });
}

/** Published matches for this library (none outside a hosted library, or when the gateway has none). */
export function useTrialMatches(wanted = true) {
  return useQuery<TrialMatch[]>({
    queryKey: ["analysed-matches"], enabled: HOSTED && wanted, retry: false, staleTime: 5 * 60_000,
    queryFn: () => loadTrials().catch(() => []),
  });
}
