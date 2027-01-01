import type { VeoHighlight } from "../api/veo";
import type { MatchMoments } from "../components/videoLab/matchMoments";
import type { VeoSide, VeoTeamData, VeoTeamEvent } from "./veoTeamSplit";
import type { HudlMoment } from "../api/hudl";
import type { AnalyticsTag, AnalyticsType, WonHow } from "../components/videoLab/analyticsTags";
import type { Team } from "../components/videoLab/labTypes";
import { KINDS, trustedMoment, withoutReaderAttempts } from "../components/videoLab/matchMoments";
import type { LibraryVersion } from "../components/analysed/libraryVersion";
import { estimatesOnTarget, isOnTargetEstimate, readOnFilm, savedShots, withEstimatedOnTarget } from "./onTargetEstimate";
import { afterGoals, type ClubRestarts } from "../components/videoLab/goalRestart";
import { addMissedGoals, confirmedGoals, settledGoals } from "../components/videoLab/goalSettled";
import { type JoinedGoal, oneGoalEach } from "../components/videoLab/oneGoal";
import { afterThrowIns, type ClubThrowIns } from "../components/videoLab/throwRestart";
import { afterSetPieces, type ClubSetPieces } from "../components/videoLab/setPieceRestart";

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
      if (!APP_KINDS.has(m.type) || !trustedMoment(m)) return;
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
  track_id?: number | null; to_track_id?: number; metres?: number;
  /** Spec 2610: a ball won's how, and whose touch it took the ball from. */
  how?: WonHow; from_track_id?: number;
  /** Shots read on film: the chance the keeper saved it (spec 1460). */
  saved?: number;
  /** Corners and throw-ins: how long the ball was still before it, where the worker timed it (spec 2590). */
  ball_still_s?: number;
  /** Spec 2640: at a shot, the picture's spells with the ball before it, [track, from, to, sightings] in its run's time. */
  holders?: [number, number, number, number][] };
export type WindowData = { window: PublishedWindow; version: LibraryVersion | null; file?: MatchMoments | null };

/** What the film said of a shot, or how long the ball was still before a corner or throw-in (spec 2590), in
 *  the part's library version, which keeps no word of either: the version names each moment by its place in
 *  the part's file, and the time must agree too. */
type Reading = { saved?: number; ball_still_s?: number; holders?: [number, number, number, number][] };
const MOMENT_OF: Record<string, string> = { shot: "SHOT", goal: "GOAL", corner: "CORNER KICK", throw: "THROW IN" };
function filmReading(file: MatchMoments | null | undefined, tag: { id: string; time_s: number }): Reading {
  const [, kind, i] = /^moment-(shot|goal|corner|throw)-(\d+)-/.exec(tag.id) ?? [], m = i === undefined ? undefined : file?.moments[Number(i)];
  if (!m || Math.abs(m.time_s - tag.time_s) >= 0.01) return {};
  return momentReading(m, MOMENT_OF[kind]);
}

/** Spec 2640: a shot's or goal's spells with the ball, where the worker wrote them whole. */
const spells = (h: unknown): Reading => Array.isArray(h) && h.every(s => Array.isArray(s) && s.length === 4 && s.every(v => typeof v === "number")) ? { holders: h as [number, number, number, number][] } : {};

function momentReading(m: MatchMoments["moments"][number], type: string): Reading {
  if (m.type !== type) return {};
  if (type === "SHOT") return { ...(typeof m.saved === "number" ? { saved: m.saved } : {}), ...spells(m.holders) };
  if (type === "GOAL") return spells(m.holders);
  return (type === "CORNER KICK" || type === "THROW IN") && typeof m.ball_still_s === "number" ? { ball_still_s: m.ball_still_s } : {};
}

/** Spec 1460 (owner, 23 December 2026: "build the watchable list of saves"): the match's analytics with a
 *  save for each shot the count takes as saved, given to the keeper's team. None where no shot was read
 *  on film: what followed a shot is good enough to count saves, not to say which they were. */
export function withFilmSaves(tags: AppTag[]): AppTag[] {
  if (!readOnFilm(tags)) return tags;
  const saves = (["own", "opponent"] as const).flatMap(shooter => savedShots(tags, shooter).map((t): AppTag => ({ id: `${t.id}-save`, type: "save", team: shooter === "own" ? "opponent" : "own",
    time_s: t.time_s, end_s: t.time_s, job_id: t.job_id, run_time_s: t.run_time_s, evidence: "The shot before it read on film as saved, unconfirmed" })));
  return [...tags, ...saves].sort((a, b) => a.time_s - b.time_s);
}

export function appAnalytics(windows: WindowData[], kickOff: number | null, club: ClubRestarts | null = null, throwIns: ClubThrowIns | null = null,
  setPieces: ClubSetPieces | null = null, joined?: (goal: JoinedGoal) => void, crossCheck: ClubRestarts | null = null): AppTag[] {
  const sorted = [...windows].sort((a, b) => a.window.offset_s - b.window.offset_s);
  const spans = cuts(sorted.map(w => w.window));
  // Every part's analytics in match time, within the part and from kick-off.
  const parts: AppTag[][] = sorted.map(({ window: w, version, file }) => {
    const inPart = (t: number) => t >= w.offset_s && t < w.offset_s + w.duration_s && (kickOff === null || t >= kickOff);
    const at = (t: number) => Math.round((w.offset_s + t) * 1000) / 1000;
    if (version) return withoutReaderAttempts(version.tags).flatMap(tag => {
      const t = at(tag.time_s);
      return inPart(t) ? [{ id: `${w.job_id.slice(0, 8)}-${tag.id}`, type: tag.type, team: tag.team ?? null, time_s: t, end_s: Math.max(t, at(tag.end_s)), job_id: w.job_id,
        run_time_s: tag.time_s, evidence: tag.evidence ?? "", track_id: tag.track_id ?? null,
        ...(tag.to_track_id !== undefined ? { to_track_id: tag.to_track_id } : {}), ...(tag.metres !== undefined ? { metres: tag.metres } : {}),
        ...(tag.how !== undefined ? { how: tag.how } : {}), ...(tag.from_track_id !== undefined ? { from_track_id: tag.from_track_id } : {}), ...filmReading(file, tag) }] : [];
    });
    return (file?.moments ?? []).flatMap((m, j) => {
      const type = KINDS[m.type], t = at(m.time_s);
      if (!type || !trustedMoment(m) || !inPart(t)) return [];
      const team = w.own_kit_index === null ? null : (m.side === "own") === (w.own_kit_index === 0) ? "own" : "opponent";
      return [{ id: `${w.job_id.slice(0, 8)}-m${j}`, type, team, time_s: t, end_s: t, job_id: w.job_id, run_time_s: m.time_s,
        evidence: `Match moments model, ${Math.round(m.score * 100)}%: trained on Veo's match events, unconfirmed`, ...momentReading(m, m.type) }];
    });
  });
  // An overlap is cut at its middle: each side is counted from the part that owns it. A moment the
  // other part saw on that side is kept too when the owning part has nothing like it near (same kind
  // and team within OVERLAP_MATCH_S): Easington, 14 Dec 2026, Veo's goal at 49:27 was seen only by
  // the part starting there, on the earlier part's side of the cut.
  // Two parts time one moment a little differently, so either side of the cut each can own it: it is the
  // earlier part's (Sutton United, 30 Dec 2026: a goal at 19:08.65 and 19:09.01, 4-2 for a 3-2). Two moments
  // stay two when either part saw both. A shot or a restart is one even when the parts give it to different teams.
  // Goals are not cut here at all: every part's go to oneGoalEach, which knows how close two can be (spec 2280).
  const like = (a: AppTag, b: AppTag) => a.type === b.type && (a.team === b.team || ONE_BALL.has(a.type)) && Math.abs(a.time_s - b.time_s) <= SAME_MOMENT_S;
  const onBothSides = (tag: AppTag, i: number) => i > 0 && parts[i - 1].some(a => a.time_s >= spans[i - 1].from && a.time_s < spans[i - 1].to && like(a, tag)
    && !parts[i - 1].some(o => o !== a && like(o, tag)) && !parts[i].some(o => o !== tag && like(o, a)));
  const out: AppTag[] = [];
  parts.forEach((tags, i) => {
    for (const tag of tags) {
      if (tag.type === "goal") { out.push(tag); continue; }
      if (tag.time_s >= spans[i].from && tag.time_s < spans[i].to) { if (!onBothSides(tag, i)) out.push(tag); continue; }
      const owner = spans.findIndex(s => tag.time_s >= s.from && tag.time_s < s.to);
      if (owner < 0 || owner === i) continue;
      const seen = parts[owner].some(o => o.type === tag.type && o.team === tag.team && Math.abs(o.time_s - tag.time_s) <= OVERLAP_MATCH_S || like(o, tag));
      if (!seen) out.push(tag);
    }
  });
  // Rule 90 (owner, 14 Dec 2026): after a goal the next call is the kick-off. Applied here over the
  // whole match with the club's (Veo's) goals and kick-offs, not only in the Lab, so a part's library
  // version saved before the rule or by a stale Lab tab lists nothing from a goal to its kick-off.
  // The same from the ball going out to a throw-in (owner, 14 Dec 2026).
  const sortedOut = out.sort((a, b) => a.time_s - b.time_s || a.id.localeCompare(b.id));
  const place = (added: AnalyticsTag): AppTag => {
    const w = windowAt(sorted.map(s => s.window), added.time_s);
    return { ...added, id: `${(w?.job_id ?? "match").slice(0, 8)}-${added.id}`, job_id: w?.job_id ?? "", run_time_s: Math.round((added.time_s - (w?.offset_s ?? 0)) * 1000) / 1000 };
  };
  // Owner, 25 Dec 2026: a goal is only a goal when the next restart is a kick-off. Judged over the whole
  // match, since a part may end before the restart that settles it.
  // Spec 2540: with `crossCheck` the app's own reading decides, and Veo only confirms (`club` is then null).
  const twice = club ?? crossCheck;
  const once = oneGoalEach(sortedOut, twice, joined);
  const goals = oneGoalEach(confirmedGoals(addMissedGoals(settledGoals(once, club, setPieces), club, setPieces, place), crossCheck, place), twice, joined);
  const held = afterSetPieces(afterThrowIns(afterGoals(goals, club, place), throwIns, place), setPieces, place);
  // A pass at the very moment of a kick-off or throw is that restart's own: the restart is listed first.
  const kickFirst = (t: AppTag) => t.type === "kick_off" || t.type === "throw" || t.type === "goal_kick" || t.type === "corner" ? 0 : 1;
  return held === sortedOut ? sortedOut : held.sort((a, b) => a.time_s - b.time_s || kickFirst(a) - kickFirst(b) || a.id.localeCompare(b.id));
}

const OVERLAP_MATCH_S = 8;
/** Two parts' times for one moment differ by less than this. */
const SAME_MOMENT_S = 2;
/** Kinds that happen once at a moment, whichever team each part gave them to. */
const ONE_BALL = new Set<AppTag["type"]>(["shot", "kick_off", "corner", "goal_kick", "throw", "free_kick", "penalty"]);
const GOAL_ON_TARGET = "-goal-on-target";
/** An effort on target this long before a goal (or just after it) is the goal's own. */
const ON_TARGET_BEFORE_S = 15, ON_TARGET_AFTER_S = 3;

/** Every goal is a shot on target. The pitch reader only calls an effort on target when it sees the
 *  ball cross the line between the posts, which it rarely does (Easington, 14 Dec 2026: 10 goals,
 *  1 effort on target), so for the match's figures a goal with no effort on target of its team just
 *  before it adds one. Not listed: it is not a moment the app saw. */
export function withGoalsOnTarget<T extends { id: string; type: AnalyticsType | null; team: Team | null; time_s: number; end_s: number; evidence: string }>(tags: T[]): T[] {
  const added: T[] = [];
  for (const goal of tags) {
    if (goal.type !== "goal" || !goal.team) continue;
    const has = tags.some(t => t.type === "on_target" && t.team === goal.team && t.time_s >= goal.time_s - ON_TARGET_BEFORE_S && t.time_s <= goal.time_s + ON_TARGET_AFTER_S);
    if (!has) added.push({ ...goal, id: `${goal.id}${GOAL_ON_TARGET}`, type: "on_target", end_s: goal.time_s, evidence: "A goal: the shot was on target" });
  }
  return [...tags, ...added];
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
  pass: "PASS", cross: "CROSS", chance: "CHANCE", on_target: "ON TARGET", goal: "GOAL", kick_off: "KICK OFF", shot: "SHOT", foul: "FOUL", penalty: "PENALTY", save: "SAVE", ball_won: "BALL WON", chance_made: "KEY PASS", assist: "ASSIST",
};

/** The app's analytics as a Hudl match's tags ("<our club> CHANCE", "OPP ON TARGET"), so the
 *  library's Match Profile, recent moments and stats read them exactly as they read Hudl's; each
 *  window's time on the ball becomes one possession tag per team. Tags with no team are left out. */
export function appHudlMoments(tags: AppTag[], windows: Pick<WindowData, "window" | "version">[], club: string): HudlMoment[] {
  const code = (team: Team, stem: string) => `${team === "own" ? club : "OPP"} ${stem}`;
  // Spec 1420: the model's shots are the match's chances, and how many were on target is estimated.
  const shots = tags.some(t => t.type === "shot");
  const out: HudlMoment[] = (shots ? withEstimatedOnTarget(tags) : withGoalsOnTarget(tags)).flatMap(t => t.team ? [{ id: t.id, category: code(t.team, t.type === "shot" ? HUDL_STEM.chance : HUDL_STEM[t.type] ?? t.type.toUpperCase()), time_s: t.time_s, duration_s: Math.max(0, t.end_s - t.time_s) }] : []);
  // Each part's time on the ball, scaled to the share of the part the match keeps (an overlap is
  // counted once, as the moments are).
  const sorted = [...windows].sort((a, b) => a.window.offset_s - b.window.offset_s);
  const spans = cuts(sorted.map(x => x.window));
  sorted.forEach(({ window: w, version }, i) => {
    const held = version?.possession;
    if (!held || !(w.duration_s > 0)) return;
    const share = Math.max(0, Math.min(1, (spans[i].to - spans[i].from) / w.duration_s));
    (["own", "opponent"] as const).forEach(team => {
      if (held[team] > 0) out.push({ id: `${w.job_id.slice(0, 8)}${POSSESSION_TOTAL}${team}`, category: code(team, "POSSESSION"), time_s: w.offset_s, duration_s: held[team] * share });
    });
  });
  return out.sort((a, b) => a.time_s - b.time_s);
}

const POSSESSION_TOTAL = "-possession-total-";
/** A window's time on the ball, added for the profile's possession: not a moment to list or count. */
export const isPossessionTotal = (m: { id: string }) => m.id.includes(POSSESSION_TOTAL);
/** The moments a library list shows and counts (a match the app analysed lists its analytics). */
export const listedMoments = <T extends { id: string }>(moments: T[] | undefined | null): T[] => (moments ?? []).filter(m => !isPossessionTotal(m) && !m.id.endsWith(GOAL_ON_TARGET) && !isOnTargetEstimate(m));
export { estimatesOnTarget, withEstimatedOnTarget };
