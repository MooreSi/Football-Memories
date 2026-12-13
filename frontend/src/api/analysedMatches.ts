import { useQuery } from "@tanstack/react-query";
import { HOSTED } from "./hostedFlag";
import type { VeoMatch } from "./veo";
import { isMatchMoments, type MatchMoments } from "../components/videoLab/matchMoments";
import { appMatchMoments, appScore, appTeamData, appTeamMoments, type AppMoment, type PublishedWindow } from "../lib/appMatch";
import { kickOffOf, veoPeriods } from "../lib/broadcast";

/* App spec 1280: a whole-match analysis the owner published to named people's libraries, read
 * through the gateway's read-only share routes (hosted libraries only). */

export const ANALYSED_BASE = "/_portal/api/analysed-matches";
export const TRIAL_PREFIX = "analysed-";

export type AnalysedRecord = {
  id: string; title: string; label: string; veo_match_id: string; created_at: string;
  windows: PublishedWindow[]; kit_runs: string[];
  match: Partial<VeoMatch> & { kit_titles?: Record<string, string> };
  mine: boolean; shared_by?: string; shared_count?: number;
};
/** A published match as the library reads it: a Veo-shaped match whose score, events and team
 *  moments are the app's, with the record and its match moments beside it. */
export type TrialMatch = VeoMatch & { trial: string; record: AnalysedRecord; app: AppMoment[] };

export const analysedBase = (id: string) => `${ANALYSED_BASE}/${id}`;
export const trialLink = (id: string) => `/analysed/${encodeURIComponent(id)}`;
export const isTrialId = (id: string) => id.startsWith(TRIAL_PREFIX);

async function getJson(url: string): Promise<unknown> {
  const response = await fetch(url, { credentials: "same-origin", cache: "no-store" });
  if (!response.ok) throw new Error(`${response.status}`);
  return response.json();
}

/** The match's kick-off from the snapshot of Veo's halves and events (null when unknown). */
export function recordKickOff(record: AnalysedRecord): number | null {
  return kickOffOf(veoPeriods(record.match.halves, record.match.team_data?.events));
}

export function trialFrom(record: AnalysedRecord, files: (MatchMoments | null)[]): TrialMatch {
  const app = appMatchMoments(record.windows.map((window, i) => ({ window, file: files[i] ?? null })), recordKickOff(record));
  const m = record.match;
  return {
    id: TRIAL_PREFIX + record.id, source: "veo", title: record.title, team: m.team ?? null, age_group: m.age_group ?? "",
    age_groups: m.age_groups, season_label: m.season_label, duration_s: m.duration_s, available: true, expiration_status: null,
    home_or_away: m.home_or_away ?? null, halves: m.halves, poster_url: null,
    score: appScore(app), team_data: appTeamData(app, m.halves),
    moments: app.filter(a => a.type === "GOAL" || a.type === "SHOT").map(a => ({ id: a.id, category: a.type === "GOAL" ? "GOAL" : "SHOT ON GOAL", time_s: a.time_s, duration_s: 15 })),
    team_moments: appTeamMoments(app),
    trial: record.label, record, app,
  };
}

async function loadTrials(): Promise<TrialMatch[]> {
  const records = await getJson(ANALYSED_BASE) as AnalysedRecord[];
  if (!Array.isArray(records)) return [];
  return Promise.all(records.map(async record => {
    const files = await Promise.all(record.windows.map(async w => {
      try {
        const value = await getJson(`${analysedBase(record.id)}/jobs/${w.job_id}/files/match_moments.json`);
        return isMatchMoments(value) ? value : null;
      } catch { return null; }
    }));
    return trialFrom(record, files);
  }));
}

/** Published matches for this library (none outside a hosted library, or when the gateway has none). */
export function useTrialMatches() {
  return useQuery<TrialMatch[]>({
    queryKey: ["analysed-matches"], enabled: HOSTED, retry: false, staleTime: 5 * 60_000,
    queryFn: () => loadTrials().catch(() => []),
  });
}
