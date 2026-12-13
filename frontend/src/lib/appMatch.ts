import type { VeoHighlight } from "../api/veo";
import type { MatchMoments } from "../components/videoLab/matchMoments";
import type { VeoSide, VeoTeamData, VeoTeamEvent } from "./veoTeamSplit";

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
