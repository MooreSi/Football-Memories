import type { AnalyticsTag } from "./analyticsTags";
import type { ClubRestarts, Restart } from "./goalRestart";
import type { ClubSetPieces } from "./setPieceRestart";

/* Owner, 25 December 2026, on a Studley goal at 41:58 that was a save: "its clear it wasn't a goal based on it
 * not going in the goal and not resetting the game and starting off with a kick-off". The next restart after a
 * goal is a kick-off by the side that conceded. When another restart comes first it was no goal: the shot stays,
 * the goal goes. On the seven published matches all 47 real goals had their kick-off within 67 s or the half ended,
 * and the one false goal had a goal kick. Rule: docs/system/rules/90-kick-off.md. */

/** Longest a kick-off is waited for (the worker's goal judge waits as long). */
const KICK_OFF_S = 75;
/** Another restart this soon after settles it; later than this a half may have ended between. */
const OTHER_S = 180;
/** A restart this close behind the goal is the one before it, tagged late. */
const AFTER_S = 3;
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

function verdict(goal: Restart, kicks: Restart[], others: number[], goals: Restart[]): Verdict {
  const nextGoal = Math.min(Infinity, ...goals.map(g => g.time_s).filter(t => t > goal.time_s + SAME_GOAL_S / 2));
  const kick = kicks.some(k => k.time_s > goal.time_s && k.time_s <= Math.min(goal.time_s + KICK_OFF_S, nextGoal) && (k.team === null || goal.team === null || k.team !== goal.team));
  if (kick) return "goal";
  return others.some(t => t > goal.time_s + AFTER_S && t <= goal.time_s + OTHER_S) ? "not" : "unknown";
}

/** The tags without the goals that play went on from. A goal the club has too stands. */
export function settledGoals<T extends Called>(tags: T[], club: ClubRestarts | null, setPieces: ClubSetPieces | null): T[] {
  const goals = tags.filter(t => t.type === "goal");
  const kicks = [...tags.filter(t => t.type === "kick_off"), ...club?.kickOffs ?? []];
  // Where no kick-off was read at all, a missing one says nothing about a goal.
  if (!goals.length || !kicks.length) return tags;
  const others = club ? clubOthers(club, setPieces) : tags.filter(t => RESTARTS.has(t.type)).map(t => t.time_s);
  const out = new Set(goals.filter(g => !club?.goals.some(c => Math.abs(c.time_s - g.time_s) <= SAME_GOAL_S)
    && verdict(g, kicks, others, goals) === "not"));
  return out.size ? tags.filter(t => !out.has(t)) : tags;
}

/** The club's goals the app has none of, where a kick-off followed: `place` makes each the caller's kind of tag. */
export function addMissedGoals<T extends Called>(tags: T[], club: ClubRestarts | null, setPieces: ClubSetPieces | null, place: (goal: AnalyticsTag) => T): T[] {
  if (!club) return tags;
  const seen = tags.filter(t => t.type === "goal"), others = clubOthers(club, setPieces);
  const missed = club.goals.filter(g => !seen.some(t => Math.abs(t.time_s - g.time_s) <= SAME_GOAL_S) && verdict(g, club.kickOffs, others, club.goals) === "goal");
  if (!missed.length) return tags;
  return [...tags, ...missed.map(g => place({ id: `goal-club-${Math.round(g.time_s * 100)}`, type: "goal", team: g.team, time_s: g.time_s, end_s: g.time_s, track_id: null,
    evidence: "The club's goal, which the app missed; a kick-off followed it" }))].sort((a, b) => a.time_s - b.time_s || a.id.localeCompare(b.id));
}
