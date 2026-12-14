import type { VeoHighlight } from "../api/veo";
import type { MatchMoments } from "../components/videoLab/matchMoments";
import type { VeoSide, VeoTeamData, VeoTeamEvent } from "./veoTeamSplit";
import type { HudlMoment } from "../api/hudl";
import type { AnalyticsType } from "../components/videoLab/analyticsTags";
import type { Team } from "../components/videoLab/labTypes";
import { KINDS } from "../components/videoLab/matchMoments";
import type { LibraryVersion } from "../components/analysed/libraryVersion";

/* App spec 1280: one match from the app's own analysis. A whole match is analysed as windows of
 * at most ten minutes that overlap by a few seconds (spec 1220); each window's match moments
 * (match_moments.json, spec 900) are placed in match time here, each overlap counted once (every
 * window keeps its side of the overlap's middle), nothing before kick-off (rule 90). The team
 * comes from which of the window's two kits is ours (`own_kit_index`, the same choice the Video Lab
 * makes from the kit you taught); unknown leaves the team out, as the Lab does. */

export type PublishedWindow = { job_id: string; offset_s: number; duration_s: number; own_kit_index: 0 | 1 | null };
export type AppMoment = { id: string; type: string; side: VeoSide | null; time_s: number; job_id: string; run_time_s: number; score: number };

/** The Veo event kinds the match moments model spots (worker match_moments.py). */
export const APP_KINDS = new Set(["KICK OFF", "SHOT", "GOAL", "OUT OF PLAY", "GOAL KICK", "CORNER KICK", "THROW IN", "FOUL", "FREE KICK", "PENALTY KICK"]);

/** Where each window stops counting: the middle of its overlap with the next, else its end. */
function cuts(windows: PublishedWindow[]): { from: number; to: number }[] {
  const sorted = [...windows].sort((a, b) => a.offset_s - b.offset_s);
  const ends = sorted.map((w, i) => {
    const end = w.offset_s + w.duration_s, next = sorted[i + 1];
    return next && next.offset_s < end ? (end + next.offset_s) / 2 : end;
  });
  return sorted.map((w, i) => ({ from: i > 0 && sorted[i - 1].offset_s + sorted[i - 1].duration_s > w.offset_s ? ends[i - 1] : w.offset_s, to: ends[i] }));
}

/** The window that shows a match time (the later one past an overlap's middle), or null. */
export function windowAt<W extends PublishedWindow>(windows: W[], t: number): W | null {
  const sorted = [...windows].sort((a, b) => a.offset_s - b.offset_s);
  const spans = cuts(sorted);
  const i = spans.findIndex(s => t >= s.from && t < s.to);
  return i >= 0 ? sorted[i] : null;
}

export function appMatchMoments(windows: { window: PublishedWindow; file: MatchMoments | null }[], kickOff: number | null): AppMoment[] {
  const sorted = [...windows].sort((a, b) => a.window.offset_s - b.window.offset_s);
  const spans = cuts(sorted.map(w => w.window));
  const out: AppMoment[] = [];
  sorted.forEach(({ window: w, file }, i) => {
    if (!file) return;
    file.moments.forEach((m, j) => {
      if (!APP_KINDS.has(m.type)) return;
      const t = Math.round((w.offset_s + m.time_s) * 1000) / 1000;
      if (t < spans[i].from || t >= spans[i].to || (kickOff !== null && t < kickOff)) return;
      const side = w.own_kit_index === null ? null : w.own_kit_index === 0 ? m.side : m.side === "own" ? "opponent" : "own";
      out.push({ id: `app-${w.job_id.slice(0, 8)}-${j}`, type: m.type, side, time_s: t, job_id: w.job_id, run_time_s: m.time_s, score: m.score });
    });
  });
  return out.sort((a, b) => a.time_s - b.time_s);
}

/** Goals by side; null when the app saw no goal with a known side. */
export function appScore(moments: AppMoment[]): { ours: number; theirs: number } | null {
  const goals = moments.filter(m => m.type === "GOAL" && m.side);
  if (!goals.length) return null;
  return { ours: goals.filter(m => m.side === "own").length, theirs: goals.filter(m => m.side === "opponent").length };
}

/** The app's events in Veo's team-data shape, so the library's profile and stats read them as they
 *  read Veo's (no summary counts: every row is counted from the events). */
export function appTeamData(moments: AppMoment[], halves: number[][] | undefined): VeoTeamData {
  const periodOf = (t: number) => {
    const i = (halves ?? []).findIndex(h => t >= h[0] - 60 && t <= h[1] + 60);
    return i >= 0 ? i + 1 : null;
  };
  const events: VeoTeamEvent[] = moments.map(m => ({ type: m.type, side: m.side, time_s: m.time_s, period: periodOf(m.time_s) }));
  return { stats: {}, events };
}

const TEAM_NAMES: Record<string, string> = { GOAL: "GOAL", SHOT: "SHOT", "CORNER KICK": "CORNER", FOUL: "FOUL", "FREE KICK": "FREE KICK", "PENALTY KICK": "PENALTY", "THROW IN": "THROW-IN", "GOAL KICK": "GOAL KICK" };

/** Team moments named as the helper names Veo's ("OUR CORNER", "OPPONENT GOAL"), from 10 s before. */
export function appTeamMoments(moments: AppMoment[]): VeoHighlight[] {
  return moments.flatMap(m => {
    const name = TEAM_NAMES[m.type];
    if (!name || !m.side) return [];
    return [{ id: `${m.id}-team`, category: `${m.side === "own" ? "OUR" : "OPPONENT"} ${name}`, side: m.side, time_s: Math.max(0, m.time_s - 10), duration_s: 15, team: true }];
  });
}

/* ---- Revision 2 (owner, 14 December 2026): the library's final version of the match ---------- */


/** One stretch of the whole-match video: video time v in it is match time match_from + (v -
 *  video_from) and run time run_from + the same, in run `job_id` (built by the operator beside the
 *  record: the windows' follow-cams joined, each overlap cut at its middle, the gap between the halves
 *  left out). */
export type Segment = { job_id: string; match_from: number; match_to: number; run_from: number; video_from: number };
export type MatchTimeline = { segments: Segment[]; kick_off?: number; duration_s?: number };

const fin = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
export function isTimeline(value: unknown): value is MatchTimeline {
  const v = value as MatchTimeline | null;
  return !!v && Array.isArray(v.segments) && v.segments.length > 0 && v.segments.every(s => typeof s.job_id === "string"
    && fin(s.match_from) && fin(s.match_to) && fin(s.run_from) && fin(s.video_from) && s.match_to > s.match_from);
}
const length = (s: Segment) => s.match_to - s.match_from;

/** The stretch playing at video time v (the last one that has started; the first before it). */
export function segmentAtVideo(t: MatchTimeline, v: number): Segment | null {
  let found: Segment | null = null;
  for (const s of t.segments) if (v >= s.video_from) found = s;
  return found ?? t.segments[0] ?? null;
}
/** Video time of the run's time 0 (the LabVideo shift). */
export const shiftOf = (s: Segment) => s.video_from - s.run_from;
/** Match time at video time v. */
export function matchAtVideo(t: MatchTimeline, v: number): number {
  const s = segmentAtVideo(t, v);
  return s ? s.match_from + Math.min(length(s), Math.max(0, v - s.video_from)) : v;
}
/** Video time showing match time t: inside a stretch, its moment; before one (the warm-up, half-time),
 *  that stretch's start; null past the end. */
export function videoAtMatch(t: MatchTimeline, time: number): number | null {
  for (const s of t.segments) {
    if (time < s.match_from) return s.video_from;
    if (time < s.match_to) return Math.round((s.video_from + time - s.match_from) * 1000) / 1000;
  }
  return null;
}

/** One app analytic in match time: from the window's library version (the Lab's analytics, teams as
 *  the Lab shows them) or, where none was saved, the window's match moments (teams by the record). */
export type AppTag = { id: string; type: AnalyticsType; team: Team | null; time_s: number; end_s: number; job_id: string; run_time_s: number; evidence: string;
  track_id?: number | null; to_track_id?: number; metres?: number };
export type WindowData = { window: PublishedWindow; version: LibraryVersion | null; file?: MatchMoments | null };

export function appAnalytics(windows: WindowData[], kickOff: number | null): AppTag[] {
  const sorted = [...windows].sort((a, b) => a.window.offset_s - b.window.offset_s);
  const spans = cuts(sorted.map(w => w.window));
  const out: AppTag[] = [];
  sorted.forEach(({ window: w, version, file }, i) => {
    const keep = (t: number) => t >= spans[i].from && t < spans[i].to && (kickOff === null || t >= kickOff);
    const at = (t: number) => Math.round((w.offset_s + t) * 1000) / 1000;
    if (version) {
      for (const tag of version.tags) {
        const t = at(tag.time_s);
        if (!keep(t)) continue;
        out.push({ id: `${w.job_id.slice(0, 8)}-${tag.id}`, type: tag.type, team: tag.team ?? null, time_s: t, end_s: Math.max(t, at(tag.end_s)), job_id: w.job_id,
          run_time_s: tag.time_s, evidence: tag.evidence ?? "", track_id: tag.track_id ?? null,
          ...(tag.to_track_id !== undefined ? { to_track_id: tag.to_track_id } : {}), ...(tag.metres !== undefined ? { metres: tag.metres } : {}) });
      }
      return;
    }
    file?.moments.forEach((m, j) => {
      const type = KINDS[m.type], t = at(m.time_s);
      if (!type || !keep(t)) return;
      const team = w.own_kit_index === null ? null : (m.side === "own") === (w.own_kit_index === 0) ? "own" : "opponent";
      out.push({ id: `${w.job_id.slice(0, 8)}-m${j}`, type, team, time_s: t, end_s: t, job_id: w.job_id, run_time_s: m.time_s,
        evidence: `Match moments model, ${Math.round(m.score * 100)}%: trained on Veo's match events, unconfirmed` });
    });
  });
  return out.sort((a, b) => a.time_s - b.time_s || a.id.localeCompare(b.id));
}

/** The app's analytics with a Veo event kind, as the match moments list them (for Veo's counts). */
export function asVeoMoments(tags: AppTag[]): AppMoment[] {
  const veoKind = new Map(Object.entries(KINDS).map(([veo, type]) => [type, veo]));
  return tags.flatMap(t => {
    const type = t.type === "on_target" ? null : veoKind.get(t.type);
    return type ? [{ id: t.id, type, side: t.team, time_s: t.time_s, job_id: t.job_id, run_time_s: t.run_time_s, score: 0 }] : [];
  });
}

/** Hudl's word for each analytic (the code after the team), as hudlTags.ts reads Hudl's. */
export const HUDL_STEM: Record<AnalyticsType, string> = {
  possession: "POSSESSION", contested_possession: "CONTESTED POSSESSION", ball_out_of_play: "BALL OUT OF PLAY", throw: "THROW IN",
  goal_kick: "GOAL KICK", corner: "CORNER", free_kick: "FREE KICK", defensive_third_entry: "DEFENSIVE THIRD ENTRY",
  midfield_third_entry: "MIDFIELD THIRD ENTRY", attacking_third_entry: "ATTACKING THIRD ENTRY", penalty_area_entry: "PENALTY AREA ENTRY",
  pass: "PASS", cross: "CROSS", chance: "CHANCE", on_target: "ON TARGET", goal: "GOAL", kick_off: "KICK OFF", shot: "SHOT", foul: "FOUL", penalty: "PENALTY",
};

/** The app's analytics as a Hudl match's tags ("<our club> CHANCE", "OPP ON TARGET"), so the
 *  library's Match Profile, recent moments and stats read them exactly as they read Hudl's; each
 *  window's time on the ball becomes one possession tag per team. Tags with no team are left out. */
export function appHudlMoments(tags: AppTag[], windows: Pick<WindowData, "window" | "version">[], club: string): HudlMoment[] {
  const code = (team: Team, stem: string) => `${team === "own" ? club : "OPP"} ${stem}`;
  const out: HudlMoment[] = tags.flatMap(t => t.team ? [{ id: t.id, category: code(t.team, HUDL_STEM[t.type] ?? t.type.toUpperCase()), time_s: t.time_s, duration_s: Math.max(0, t.end_s - t.time_s) }] : []);
  for (const { window: w, version } of windows) {
    const held = version?.possession;
    if (!held) continue;
    (["own", "opponent"] as const).forEach(team => {
      if (held[team] > 0) out.push({ id: `${w.job_id.slice(0, 8)}${POSSESSION_TOTAL}${team}`, category: code(team, "POSSESSION"), time_s: w.offset_s, duration_s: held[team] });
    });
  }
  return out.sort((a, b) => a.time_s - b.time_s);
}

const POSSESSION_TOTAL = "-possession-total-";
/** A window's time on the ball, added for the profile's possession: not a moment to list or count. */
export const isPossessionTotal = (m: { id: string }) => m.id.includes(POSSESSION_TOTAL);
/** The moments a library list shows and counts (a match the app analysed lists its analytics). */
export const listedMoments = <T extends { id: string }>(moments: T[] | undefined | null): T[] => (moments ?? []).filter(m => !isPossessionTotal(m));
