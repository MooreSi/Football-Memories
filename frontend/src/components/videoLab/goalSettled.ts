import type { AnalyticsTag } from "./analyticsTags";
import type { ClubRestarts, Restart } from "./goalRestart";
import type { ClubSetPieces } from "./setPieceRestart";

/* Owner, 25 December 2026, on a Studley goal at 41:58 that was a save: "its clear it wasn't a goal based on it
 * not going in the goal and not resetting the game and starting off with a kick-off". The next restart after a
 * goal is a kick-off by the side that conceded. When another restart comes first it was no goal: the shot stays,
 * the goal goes. On the seven published matches all 47 real goals had their kick-off within 67 s or the half ended,
 * and the one false goal had a goal kick. Rule: docs/system/rules/90-kick-off.md.
 *
 * Owner, 27 December 2026, on the same match at 42:53: "a goal is determined by both a ball going into the goal and
 * then the next moment will be a kick-off". A player had kicked a dead ball into the goal; Veo logged a kick-off 58 s
 * later, and the app had read a goal kick between the two. A goal is one when the kick-off is the very next restart:
 * a goal the app called and the club has not is dropped, and one only the club has is not added, when another restart
 * was read between the two (decision 042). None of the 47 real goals had any restart read before its kick-off. */

/** Longest a kick-off is waited for (the worker's goal judge waits as long). */
const KICK_OFF_S = 75;
/** Another restart this soon after settles it; later than this a half may have ended between. */
const OTHER_S = 180;
/** A restart this close behind the goal is the one before it, tagged late. */
const AFTER_S = 3;
/** A restart this close before the kick-off is the kick-off itself, read early or as another kind. */
const SAME_KICK_S = 4;
/** An app goal this close to the club's is the same goal. */
const SAME_GOAL_S = 30;
const RESTARTS = new Set<AnalyticsTag["type"]>(["goal_kick", "corner", "throw", "free_kick", "penalty"]);

type Called = Pick<AnalyticsTag, "id" | "type" | "team" | "time_s" | "end_s" | "evidence">;
type Verdict = "goal" | "not" | "unknown";

/** The restarts other than kick-offs the club tagged. */
function clubOthers(club: ClubRestarts | null, setPieces: ClubSetPieces | null): number[] {
  if (!setPieces) return [];
  const not = new Set([...club?.kickOffs ?? [], ...club?.goals ?? []].map(r => r.time_s));
  return [...setPieces.goal_kick.takes.map(t => t.time_s), ...setPieces.goal_kick.restarts].filter(t => !not.has(t));
}

/** The kick-off that answers a goal: the conceding side's, soon enough, before the next goal. */
function kickAfter(goal: Restart, kicks: Restart[], goals: Restart[]): number | null {
  const nextGoal = Math.min(Infinity, ...goals.map(g => g.time_s).filter(t => t > goal.time_s + SAME_GOAL_S / 2));
  const at = kicks.filter(k => k.time_s > goal.time_s && k.time_s <= Math.min(goal.time_s + KICK_OFF_S, nextGoal) && (k.team === null || goal.team === null || k.team !== goal.team)).map(k => k.time_s);
  return at.length ? Math.min(...at) : null;
}

/** A goal when the kick-off is the very next restart: nothing in `between` restarted play from the goal to it. With no
 *  kick-off, another restart in `others` says play went on; neither says nothing (the half ended). */
function verdict(goal: Restart, kicks: Restart[], others: number[], goals: Restart[], between: number[] = others): Verdict {
  const kick = kickAfter(goal, kicks, goals);
  if (kick !== null) return between.some(t => t > goal.time_s + AFTER_S && t < kick - SAME_KICK_S) ? "not" : "goal";
  // A restart after the next goal answers that one, not this (Easington 19:56, whose kick-off was not read).
  const next = Math.min(Infinity, ...goals.map(g => g.time_s).filter(t => t > goal.time_s + SAME_GOAL_S / 2));
  return others.some(t => t > goal.time_s + AFTER_S && t <= goal.time_s + OTHER_S && t < next) ? "not" : "unknown";
}

/** Which of the club's goals each app goal is, nearest first and one to one (spec 2280): a second app goal beside one the
 *  club has once is not that goal, and the second of two quick goals (Bournville: 25 s) is not the first. */
function sameGoals<A extends { time_s: number }, B extends { time_s: number }>(app: A[], club: B[]): Map<A, B> {
  const pairs = app.flatMap(a => club.map(b => ({ a, b, apart: Math.abs(a.time_s - b.time_s) }))).filter(p => p.apart <= SAME_GOAL_S).sort((x, y) => x.apart - y.apart);
  const out = new Map<A, B>(), taken = new Set<B>();
  for (const { a, b } of pairs) if (!out.has(a) && !taken.has(b)) { out.set(a, b); taken.add(b); }
  return out;
}

/** The tags without the goals that play went on from, or that are one of the club's goals seen again: beside it with no
 *  kick-off between. A goal the club has too stands. */
export function settledGoals<T extends Called>(tags: T[], club: ClubRestarts | null, setPieces: ClubSetPieces | null): T[] {
  const goals = tags.filter(t => t.type === "goal");
  const kicks = [...tags.filter(t => t.type === "kick_off"), ...club?.kickOffs ?? []];
  // Where no kick-off was read at all, a missing one says nothing about a goal.
  if (!goals.length || !kicks.length) return tags;
  // With no kick-off the club's restarts decide where it tagged the match; before a kick-off the app's own count too.
  const app = tags.filter(t => RESTARTS.has(t.type)).map(t => t.time_s), others = club ? clubOthers(club, setPieces) : app;
  const theirs = sameGoals(goals, club?.goals ?? []);
  const again = (g: T) => [...theirs.keys()].some(o => Math.abs(o.time_s - g.time_s) <= SAME_GOAL_S
    && !kicks.some(k => k.time_s > Math.min(o.time_s, g.time_s) && k.time_s < Math.max(o.time_s, g.time_s)));
  const out = new Set(goals.filter(g => !theirs.has(g) && (again(g)
    || verdict(g, kicks, others, goals, club ? [...others, ...app] : app) === "not")));
  return out.size ? tags.filter(t => !out.has(t)) : tags;
}

/** The club's goals the app has none of, where a kick-off followed: `place` makes each the caller's kind of tag. */
export function addMissedGoals<T extends Called>(tags: T[], club: ClubRestarts | null, setPieces: ClubSetPieces | null, place: (goal: AnalyticsTag) => T): T[] {
  if (!club) return tags;
  // The app saw no goal here, so the club's word needs the whole rule: the kick-off is the very next restart, by the
  // club's tags and by the app's own reading.
  const seen = tags.filter(t => t.type === "goal"), others = clubOthers(club, setPieces), between = [...others, ...tags.filter(t => RESTARTS.has(t.type)).map(t => t.time_s)];
  const has = new Set(sameGoals(seen, club.goals).values());
  const missed = club.goals.filter(g => !has.has(g) && verdict(g, club.kickOffs, others, club.goals, between) === "goal");
  if (!missed.length) return tags;
  return [...tags, ...missed.map(g => place({ id: `goal-club-${Math.round(g.time_s * 100)}`, type: "goal", team: g.team, time_s: g.time_s, end_s: g.time_s, track_id: null,
    evidence: "The club's goal, which the app missed; a kick-off followed it" }))].sort((a, b) => a.time_s - b.time_s || a.id.localeCompare(b.id));
}

/** The shot that was the goal is this close to it. */
const ITS_SHOT_S = 3;

/** Spec 2540 (owner, 31 December 2026: "rely on your own stats"): where the app's own model read the match, Veo decides
 *  nothing. A goal of Veo's the app has not is added only when the app itself read that side's shot there and the other
 *  side's kick-off as the very next restart: both halves of the goal are the app's own, and Veo confirms them. */
export function confirmedGoals<T extends Called>(tags: T[], veo: ClubRestarts | null, place: (goal: AnalyticsTag) => T): T[] {
  if (!veo?.goals.length) return tags;
  const seen = tags.filter(t => t.type === "goal"), has = new Set(sameGoals(seen, veo.goals).values());
  const kicks = tags.filter(t => t.type === "kick_off"), others = tags.filter(t => RESTARTS.has(t.type)).map(t => t.time_s);
  const own = veo.goals.filter(g => g.team && !has.has(g) && tags.some(t => t.type === "shot" && t.team === g.team && Math.abs(t.time_s - g.time_s) <= ITS_SHOT_S)
    && verdict(g, kicks, others, [...seen, ...veo.goals]) === "goal");
  if (!own.length) return tags;
  return [...tags, ...own.map(g => place({ id: `goal-confirmed-${Math.round(g.time_s * 100)}`, type: "goal", team: g.team, time_s: g.time_s, end_s: g.time_s, track_id: null,
    evidence: "The app read the shot and the kick-off after it, and Veo has the goal" }))].sort((a, b) => a.time_s - b.time_s || a.id.localeCompare(b.id));
}
