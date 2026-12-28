import { shotOf } from "../../lib/leadUp";
import type { AnalyticsTag } from "./analyticsTags";
import { lastAtBall, type Picture } from "./ballInPicture";
import type { PitchPoint } from "./livePitch";
import type { Assignment } from "./labTypes";
import { theirKeeper } from "./theirKeeper";

/* Spec 1630 (owner, 25 December 2026: "also add in shots, shots on target, goals"): the match moments model
 * says a team shot, never who. The shooter is the last of ours on the ball in the second and a half before.
 * On 37 shots of the six matches read by eye first, it named the right player 30 times, somebody else 4
 * times and nobody 3 times; of rules that also looked after the shot, or for the kick itself, none did better. */
const BEFORE_S = 1.5, REACH_M = 2.5;
/** One of theirs this much nearer has the ball instead. */
const NEARER_M = 0.7;
const HOLD_S = 0.4, GAP_S = 1.5;

type Play = { paths: Map<number, PitchPoint[]>; ball: PitchPoint[]; teamAt: (track: number, t: number) => Pick<Assignment, "team" | "role"> | undefined };

/** The first place in a time-ordered list at or after a time. */
function from(list: PitchPoint[], t: number): number {
  let lo = 0, hi = list.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (list[mid].time_s < t) lo = mid + 1; else hi = mid; }
  return lo;
}
function placeAt(path: PitchPoint[], t: number): [number, number] | null {
  const i = from(path, t), a = path[i - 1], b = path[i];
  if (a && b && b.time_s - a.time_s <= GAP_S) { const f = (t - a.time_s) / (b.time_s - a.time_s); return [a.x + f * (b.x - a.x), a.y + f * (b.y - a.y)]; }
  const near = a && t - a.time_s <= HOLD_S ? a : b && b.time_s - t <= HOLD_S ? b : null;
  return near && [near.x, near.y];
}

/** Whoever of ours is on the ball at one of its places. */
function onBall(b: PitchPoint, { paths, teamAt }: Play): number | null {
  let ours = Infinity, theirs = Infinity, who: number | null = null;
  for (const [track, path] of paths) {
    const at = placeAt(path, b.time_s), d = at ? Math.hypot(at[0] - b.x, at[1] - b.y) : Infinity;
    if (d > REACH_M + NEARER_M) continue;
    const now = teamAt(track, b.time_s)?.team, team = now === "own" && theirKeeper(track, b.time_s, teamAt, at => placeAt(path, at) !== null) ? "opponent" : now;
    if (team === "own" && d < ours) { ours = d; who = track; } else if (team === "opponent") theirs = Math.min(theirs, d);
  }
  return ours <= REACH_M && ours <= theirs + NEARER_M ? who : null;
}

/* Spec 1960 (28 December 2026): at a free kick the tracker's next place for the ball can be beside a team-mate standing
 * in front of it, and he got the goal. A ball that lay still until just before was struck by whoever stood at it: nobody
 * else had time to. Of 198 shots in seven matches this changes one, the wrong one, at nearly every setting tried. */
const STILL_M = 1, STILL_S = 1, JUST_LEFT_S = 0.5, UNSEEN_S = 0.7;
/** The ball's place in the list when it last lay still, if it left there no more than a moment before place `i`. */
function lastStill(ball: PitchPoint[], i: number): number | null {
  for (let k = i - 1; k >= 0 && ball[i].time_s - ball[k].time_s <= JUST_LEFT_S; k--) {
    let j = k;
    while (j > 0 && Math.hypot(ball[j - 1].x - ball[k].x, ball[j - 1].y - ball[k].y) <= STILL_M && ball[j].time_s - ball[j - 1].time_s <= UNSEEN_S) j--;
    if (ball[k].time_s - ball[j].time_s >= STILL_S) return k;
  }
  return null;
}

function shooter(t: number, play: Play): number | null {
  const { ball } = play;
  for (let i = from(ball, t) - 1; i >= 0 && ball[i].time_s >= t - BEFORE_S; i--) {
    const who = onBall(ball[i], play);
    if (who === null) continue;
    const still = lastStill(ball, i);
    return (still === null ? null : onBall(ball[still], play)) ?? who;
  }
  return null;
}

/* Spec 1970 (owner, 28 December 2026: "fix the rebound goal credits"): the model has one shot and one goal when a shot is
 * blocked, or is really a ball across goal, and somebody else puts it in. The shot that went in belongs to the last of ours
 * to HAVE the ball by the goal: near it for a moment rather than passed by it, and no further from
 * whoever of ours had it before him than a kick could have sent it (the tracker's ball can jump to a bystander). On 47 goals read by eye the credit was right on 30 and
 * wrong on 12 without this, 36 and 6 with it, and none that was right was lost; every setting near these beat no rule. */
const HAD_S = 0.2, HAD_GAP_S = 0.5, KICK_MS = 20, AFTER_GOAL_S = 3;
type Spell = { track: number; from: number; to: number; at: PitchPoint; byGoal: number };

function scorer(shotAt: number, goalAt: number, by: number, play: Play): number {
  const spells = new Map<number, Spell[]>();
  const touches: { track: number; at: PitchPoint }[] = [];
  for (let i = from(play.ball, shotAt - BEFORE_S); i < play.ball.length && play.ball[i].time_s <= goalAt + AFTER_GOAL_S; i++) {
    const b = play.ball[i], track = onBall(b, play);
    if (track === null) continue;
    touches.push({ track, at: b });
    const list = spells.get(track) ?? [], last = list[list.length - 1], byGoal = b.time_s <= goalAt ? b.time_s : -Infinity;
    if (last && b.time_s - last.to <= HAD_GAP_S) { last.to = b.time_s; last.byGoal = Math.max(last.byGoal, byGoal); }
    else list.push({ track, from: b.time_s, to: b.time_s, at: b, byGoal });
    spells.set(track, list);
  }
  const between = [...spells.values()].flat().filter(s => s.from <= goalAt && s.to >= shotAt).sort((a, b) => b.byGoal - a.byGoal);
  for (const s of between) {
    if (s.track === by) return by;
    if (s.byGoal - s.from < HAD_S) continue;
    const left = touches.filter(p => p.track !== s.track && p.at.time_s < s.from).pop()?.at;
    if (left && Math.hypot(left.x - s.at.x, left.y - s.at.y) > KICK_MS * (s.from - left.time_s)) continue;
    return s.track;
  }
  return by;
}

/* Spec 1980: a goal headed or volleyed in. The ball in the picture decides where it was at one of ours later than `by` had it
 * on the ground, or where nobody did. On the same 47 goals: 36 right and 6 wrong without it, 40 and 4 with it, none lost.
 * Not trusting the ground's ball where the picture shows none there was tried too: it lost a goal that was right. */
const LATER_S = 0.15;

function inPicture(goalAt: number, by: number | null, play: Play, picture: Picture | undefined): number | null {
  const seen = picture && lastAtBall(goalAt, picture, play.teamAt);
  if (!seen || by === null) return seen?.track ?? by;
  for (let i = from(play.ball, goalAt + 1e-6) - 1; i >= 0 && play.ball[i].time_s >= seen.time_s - LATER_S; i--) if (onBall(play.ball[i], play) === by) return by;
  return seen.track;
}

/* Spec 2070 (owner, 28 December 2026: "fix the 4 wrong goal scorers and ensure this is built into the model weights"): the
 * worker's network reads the film round each shot and scores everybody near it (log odds, `matchMoments.ts` strikers). The
 * rules above count as `rule` more for whoever they name, a weight learnt with it, so it overrules them only when sure. */
export type Strikers = { rule: number; shots: ReadonlyMap<string, readonly (readonly [track: number, score: number])[]>;
  /** Shots whose striker somebody checked on film: that is who it was. */
  checked?: ReadonlyMap<string, number> };
/** Which moments round the shot say whose side somebody is on. */
const SIDE_FROM_S = -2, SIDE_TO_S = 1.5, SIDE_STEP_S = 0.5;

function ofOurs(track: number, t: number, { paths, teamAt }: Play): boolean {
  const path = paths.get(track) ?? [];
  if (theirKeeper(track, t, teamAt, at => placeAt(path, at) !== null)) return false;
  let ours = 0, seen = 0;
  for (let dt = SIDE_FROM_S; dt <= SIDE_TO_S; dt += SIDE_STEP_S) {
    const is = teamAt(track, t + dt);
    if (is) { seen++; if (is.team === "own") ours++; }
  }
  return ours * 2 > seen;
}

function onFilm(t: AnalyticsTag, by: number | null, play: Play, strikers: Strikers | undefined): number | null {
  const checked = strikers?.checked?.get(t.id);
  if (checked !== undefined) return checked;
  let who = by, best = -Infinity;
  for (const [track, score] of strikers?.shots.get(t.id) ?? []) {
    const sum = score + (track === by ? strikers!.rule : 0);
    if (sum > best && (track === by || ofOurs(track, t.time_s, play))) { best = sum; who = track; }
  }
  return who;
}

/** The tags with our shots' shooters filled in, as follow-cam tracks: for a shot that was a goal, whoever put it in. */
export function withShooters(tags: AnalyticsTag[], play: Play | null, picture?: Picture, strikers?: Strikers): AnalyticsTag[] {
  if (!play) return tags;
  const shots = tags.filter(t => t.type === "shot" && t.team === "own"), goalOf = new Map<AnalyticsTag, AnalyticsTag>();
  // The same shot for each goal as playerCredits.ts finds.
  for (const goal of tags.filter(t => t.type === "goal" && t.team === "own").sort((a, b) => a.time_s - b.time_s)) {
    const shot = shotOf(goal, shots.filter(s => !goalOf.has(s)));
    if (shot) goalOf.set(shot, goal);
  }
  return tags.map(t => {
    if (t.type !== "shot" || t.team !== "own" || typeof t.track_id === "number") return t;
    const by = shooter(t.time_s, play), goal = goalOf.get(t);
    const named = goal ? inPicture(goal.time_s, by === null ? null : scorer(t.time_s, goal.time_s, by, play), play, picture) : by;
    return { ...t, track_id: onFilm(t, named, play, strikers) };
  });
}
