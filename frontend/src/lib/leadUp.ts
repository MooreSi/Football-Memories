import type { AppTag } from "./appMatch";
import { GOAL_AFTER_S, GOAL_BEFORE_S } from "./onTargetEstimate";

/* Spec 1870 (owner, 27 December 2026: "veo matches should also analyse assists and record these ... the same for ball
 * won and crosses and chances"). The pass before a shot is a chance made, and before a goal an assist, whether or not
 * the app knows who the players are: the match has them, and playerCredits.ts says whose they were when it can. */

/** The longest from a pass arriving to the shot it made. */
export const LEAD_UP_S = 6;
const PASSES = new Set<AppTag["type"]>(["pass", "cross"]);
/** What ends a move: the other team's ball, play stopping, or an earlier shot. */
const ENDS = new Set<AppTag["type"]>(["throw", "goal_kick", "corner", "free_kick", "kick_off", "penalty", "ball_out_of_play", "foul", "goal", "shot", "ball_won"]);

/** The shot a goal was: the nearest of these around it. */
export const shotOf = <T extends { time_s: number }>(goal: { time_s: number }, shots: T[]): T | undefined => shots.filter(s => s.time_s >= goal.time_s - GOAL_BEFORE_S && s.time_s <= goal.time_s + GOAL_AFTER_S)
  .sort((a, b) => Math.abs(a.time_s - goal.time_s) - Math.abs(b.time_s - goal.time_s))[0];

/** Spec 2430: who somebody on the video is, when the app is sure (playerCredits.ts); nobody is known without it. */
export type Known = (tag: AppTag, track: number | null | undefined, t: number) => string | null;
/** Two looks at the video that are one player: the same number of the tracker's in one part, the same player the app is sure
 *  of, or the same person of the players run (`person`), which follows somebody through the tracker's breaks, named or not. */
export function onePlayer(sure: Known, person: Known, a: [AppTag, number | null | undefined, number], b: [AppTag, number | null | undefined, number]): boolean {
  if (typeof a[1] !== "number" || typeof b[1] !== "number") return false;
  if (a[0].job_id === b[0].job_id && a[1] === b[1]) return true;
  const [x, y] = [sure(...a), sure(...b)], [p, q] = [person(...a), person(...b)];
  return (x !== null && x === y) || (a[0].job_id === b[0].job_id && p !== null && p === q);
}
/** When a pass arrived, in its run's own time. */
export const taken = (t: AppTag): number => t.run_time_s + t.end_s - t.time_s;
/** The shot and the pass before it are timed by two readers: a pass to whoever shot may start this long after the shot's time,
 *  and a "pass" by whoever shot this close to it is the shot itself. */
export const SAME_KICK_S = 1.5;
/** The longest from a corner or throw-in to a shot that came straight from it, with no pass seen between. */
export const RESTART_S = 5;
const DELIVERIES = new Set<AppTag["type"]>(["corner", "throw"]);
/** Spec 2590: how long before a corner or throw-in the ball was seen to go out for it. On film, restarts read with no ball going
 *  out before them were open play (5 of 5 judged), and every real one had it within 30 s. */
export const OUT_BEFORE_S = 35;
const RESTARTS = new Set<AppTag["type"]>(["throw", "goal_kick", "corner", "free_kick", "kick_off", "penalty"]);

/** A shot, what led to it (a pass, or the corner or throw-in it came straight from), and whether it was a goal. */
export type LeadUp = { pass: AppTag; shot: AppTag; goal: boolean };

/** What led to a shot: the last pass of its team before it that was not whoever shot keeping the ball, with nobody else's
 *  touch and no stop between (spec 1870). Spec 2430: that pass may be timed just after the shot if it went to whoever shot. */
function before(play: AppTag[], shot: AppTag, sure: Known, person: Known, readsOut: Set<string>): AppTag | null {
  const him = (t: AppTag, track: number | null | undefined, at: number) => onePlayer(sure, person, [t, track, at], [shot, shot.track_id, shot.run_time_s]);
  for (let i = play.length - 1; i >= 0; i--) {
    const t = play[i], ours = PASSES.has(t.type) && t.team === shot.team;
    if (t === shot || t.time_s > shot.time_s + SAME_KICK_S) continue;
    if (t.time_s >= shot.time_s) { if (ours && !him(t, t.track_id, t.run_time_s) && him(t, t.to_track_id, taken(t))) return t; if (RESTARTS.has(t.type)) return null; continue; } // a restart timed with the shot: the shot was it
    if (ours) {
      if (him(t, t.track_id, t.run_time_s)) {
        // Whoever shot, taken for two people as he ran with it; or the shot itself, read as a pass to somebody it ran on to.
        if (him(t, t.to_track_id, taken(t)) || t.end_s > shot.time_s || shot.time_s - t.time_s <= SAME_KICK_S) continue;
        return null; // he passed it on, and nobody is seen to give it back
      }
      if (t.track_id !== t.to_track_id && onePlayer(sure, person, [t, t.track_id, t.run_time_s], [t, t.to_track_id, taken(t)])) continue; // somebody else, taken for two people
      return shot.time_s - t.end_s <= LEAD_UP_S ? t : null;
    }
    if (DELIVERIES.has(t.type) && t.team === shot.team) return shot.time_s - t.time_s <= RESTART_S && wentOut(play, i, readsOut) && placed(t) ? t : null;
    if (PASSES.has(t.type) || ENDS.has(t.type)) return null;
  }
  return null;
}

/** Spec 2590: a corner or throw-in is one only when the ball went out for it, in a part that reads the ball going out at all:
 *  the last stop or restart of its part before it is the ball going out, not long before. A part with no such readings (a club's
 *  Hudl tags) keeps every restart. */
/** Spec 2590: a corner or throw-in whose ball never stayed still for STILL_S in the seconds before it was
 *  open play on film (blind, 24 unseen restarts: 2 of 12 such were plainly real, 9 of 12 with a stop). A part
 *  whose ball the worker did not time keeps its restarts. */
export const STILL_S = 1;
function placed(r: AppTag): boolean {
  return r.ball_still_s === undefined || r.ball_still_s >= STILL_S;
}

function wentOut(play: AppTag[], i: number, readsOut: Set<string>): boolean {
  const r = play[i];
  if (!readsOut.has(r.job_id)) return true;
  for (let j = i - 1; j >= 0; j--) {
    const t = play[j];
    if (t.job_id !== r.job_id || !(t.type === "ball_out_of_play" || RESTARTS.has(t.type))) continue;
    return t.type === "ball_out_of_play" && r.time_s - t.time_s <= OUT_BEFORE_S;
  }
  return false;
}

/** Spec 2640: the pass to whoever shot that the passes missed. Where the last pass known went to a team-mate and not to
 *  whoever shot, the picture's spells with the ball before the shot (`holders`, the worker's) may show that team-mate with
 *  it after the pass and then whoever shot holding it for more than a glimpse, with nobody else holding it a while
 *  between: he played it on. On film, of 10 such, 7 were that pass, none was not, 3 were too small to tell; with whoever
 *  shot seen only once, as many were him missing it, or the shot misnamed, as were a pass. */
export const HELD = 2, BETWEEN = 3;
const SPELLS_FROM_S = 0.5, SPELLS_TO_S = 0.7;
function playedOn(pass: AppTag, shot: AppTag, sure: Known, person: Known): AppTag | null {
  const spells = shot.holders, to = pass.to_track_id;
  if (!spells?.length || typeof to !== "number" || typeof shot.track_id !== "number" || pass.job_id !== shot.job_id) return null;
  const arrived = taken(pass), is = (track: number, t: number, who: [AppTag, number, number]) => onePlayer(sure, person, [shot, track, t], who);
  if (is(shot.track_id, shot.run_time_s, [pass, to, arrived])) return null; // it went to whoever shot
  let had: [number, number, number, number] | null = null;
  for (const spell of spells) {
    const [track, from, until, seen] = spell;
    if (until < arrived - SPELLS_FROM_S || from > shot.run_time_s + SPELLS_TO_S) continue;
    if (is(track, from, [pass, to, arrived])) { had = spell; continue; }
    if (is(track, from, [shot, shot.track_id, shot.run_time_s])) {
      if (!had) continue;
      if (seen < HELD) return null;
      const off = pass.time_s - pass.run_time_s;
      // It keeps the known pass's id: the page lists lead-ups before it knows who anybody is, and names them from the credits.
      return { ...pass, type: "pass", track_id: had[0], to_track_id: shot.track_id, run_time_s: had[2], time_s: off + had[2], end_s: off + from,
        evidence: "Played on to whoever shot, seen in the picture" };
    }
    if (seen >= BETWEEN) had = null;
  }
  return null;
}

/** Every shot with what led to it, one for each pass (the goal it led to first). */
export function leadUps(tags: AppTag[], sure: Known = () => null, person: Known = () => null): LeadUp[] {
  const play = tags.filter(t => PASSES.has(t.type) || ENDS.has(t.type)).sort((a, b) => a.time_s - b.time_s);
  const goalOf = new Set<AppTag>(), attempts = play.filter(t => t.type === "shot" && t.team);
  for (const goal of play) if (goal.type === "goal" && goal.team) {
    const shot = shotOf(goal, attempts.filter(s => s.team === goal.team && !goalOf.has(s)));
    if (!shot) attempts.push(goal);
    goalOf.add(shot ?? goal);
  }
  const readsOut = new Set(play.filter(t => t.type === "ball_out_of_play").map(t => t.job_id));
  const found = new Map<AppTag, LeadUp>();
  for (const shot of attempts) {
    const last = before(play, shot, sure, person, readsOut);
    if (!last) continue;
    // A cross met by a team-mate is listed as a pass as well: one ball, and the one that knows who met it.
    const known = play.find(t => PASSES.has(t.type) && t.team === last.team && t.time_s === last.time_s && typeof t.to_track_id === "number") ?? last;
    const pass = PASSES.has(known.type) ? playedOn(known, shot, sure, person) ?? known : known;
    if (!found.has(pass) || (goalOf.has(shot) && !found.get(pass)!.goal)) found.set(pass, { pass, shot, goal: goalOf.has(shot) });
  }
  return [...found.values()];
}

/** The ids the moments of a lead-up are listed under. */
export const chanceId = (pass: AppTag): string => `${pass.id}-chance-made`;
export const assistId = (pass: AppTag): string => `${pass.id}-assist`;

const ball = (t: AppTag) => t.type === "corner" ? "corner" : t.type === "throw" ? "throw-in" : "pass";
/** The match's analytics with its chances made and assists beside them, in time order. */
export function withLeadUp(tags: AppTag[]): AppTag[] {
  const added = leadUps(tags).flatMap(({ pass, goal }): AppTag[] => [
    ...(goal ? [{ ...pass, id: assistId(pass), type: "assist" as const, evidence: `The ${ball(pass)} before a goal, unconfirmed` }] : []),
    { ...pass, id: chanceId(pass), type: "chance_made", evidence: `The ${ball(pass)} before a shot, unconfirmed` }]);
  return added.length ? [...tags, ...added].sort((a, b) => a.time_s - b.time_s) : tags;
}
