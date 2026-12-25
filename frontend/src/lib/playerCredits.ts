import { KEEPER } from "../components/videoLab/squadNumbers";
import type { AppTag } from "./appMatch";
import { GOAL_AFTER_S, GOAL_BEFORE_S, savedShots } from "./onTargetEstimate";

/* Spec 1540: who did what in a match the app analysed. The analytics name follow-cam tracks; the numbered
 * players (specs 1470 to 1500) say who a track is at a moment. Only a player the app is sure of is credited:
 * on Leamington, read by eye from the shirts, 51 of 51 such credits that could be read were right. Our side
 * only, by shirt number: nobody is named here (owner decision 033, provisional). */

/** Who a run's follow-cam track is at a moment of that run. */
export type Who = (job: string, follow: number, t: number) => { player: string; sure: boolean } | null;
export const CREDIT_KEYS = ["passes", "received", "crosses", "finalThird"] as const;
/** Spec 1630: shots by who took them, a goal by who took our last shot before it, what led to them, and the ball won. */
export const GOAL_KEYS = ["goals", "shots", "onTarget", "assists", "chances", "won", "saves"] as const;
export type CreditKey = typeof CREDIT_KEYS[number] | typeof GOAL_KEYS[number];
export type PlayerLine = { player: string } & Record<CreditKey, AppTag[]>;
export type Coverage = { credited: number; all: number };
export type Credits = { lines: PlayerLine[] } & Record<CreditKey, Coverage>;
const KEYS: readonly CreditKey[] = [...CREDIT_KEYS, ...GOAL_KEYS];
/** The longest from a pass arriving to the shot it made, and from theirs to our pass that won the ball. */
const CHANCE_S = 6, WON_S = 8;
const TOUCHES = new Set<AppTag["type"]>(["pass", "cross"]);
const STOPS = new Set<AppTag["type"]>(["throw", "goal_kick", "corner", "free_kick", "kick_off", "penalty", "ball_out_of_play", "foul", "goal", "shot"]);

const rank = (player: string) => player === "gk" ? 0 : Number(player) || 1000;

export function creditPlayers(tags: AppTag[], who: Who): Credits {
  const lines = new Map<string, PlayerLine>(), each = <T>(make: () => T) => Object.fromEntries(KEYS.map(k => [k, make()])) as Record<CreditKey, T>;
  const cover = each<Coverage>(() => ({ credited: 0, all: 0 }));
  const sure = (tag: AppTag, track: number | null | undefined, t: number) => { const got = typeof track === "number" ? who(tag.job_id, track, t) : null; return got?.sure ? got.player : null; };
  const credit = (key: CreditKey, player: string | null, tag: AppTag) => {
    cover[key].all++;
    if (player === null) return;
    cover[key].credited++;
    const line = lines.get(player) ?? { player, ...each<AppTag[]>(() => []) };
    line[key].push(tag);
    lines.set(player, line);
  };
  for (const tag of tags) {
    if (tag.team !== "own") continue;
    const by = sure(tag, tag.track_id, tag.run_time_s);
    if (tag.type === "pass") {
      const to = sure(tag, tag.to_track_id, tag.run_time_s + tag.end_s - tag.time_s);
      if (by !== null && by === to) continue; // one player, his track broken: he kept the ball
      credit("passes", by, tag);
      credit("received", to, tag);
    } else if (tag.type === "cross") credit("crosses", by, tag);
    else if (tag.type === "attacking_third_entry") credit("finalThird", by, tag);
    else if (tag.type === "save") credit("saves", KEEPER, tag);
  }
  inFront(tags.filter(t => t.team !== null || STOPS.has(t.type)), sure, credit);
  return { lines: [...lines.values()].sort((a, b) => rank(a.player) - rank(b.player) || a.player.localeCompare(b.player)), ...cover };
}

/** The shot a goal was: the nearest of these around it. */
export const shotOf = (goal: AppTag, shots: AppTag[]): AppTag | undefined => shots.filter(s => s.time_s >= goal.time_s - GOAL_BEFORE_S && s.time_s <= goal.time_s + GOAL_AFTER_S)
  .sort((a, b) => Math.abs(a.time_s - goal.time_s) - Math.abs(b.time_s - goal.time_s))[0];

type Give = (key: CreditKey, player: string | null, tag: AppTag) => void;
function inFront(tags: AppTag[], sure: (tag: AppTag, track: number | null | undefined, t: number) => string | null, credit: Give) {
  const play = [...tags].sort((a, b) => a.time_s - b.time_s), shots = play.filter(t => t.type === "shot" && t.team === "own");
  const goalOf = new Map<AppTag, AppTag>(), saved = new Set(savedShots(tags, "own"));
  for (const goal of play) if (goal.type === "goal" && goal.team === "own") {
    const shot = shotOf(goal, shots.filter(s => !goalOf.has(s)));
    if (shot) goalOf.set(shot, goal); else for (const key of ["goals", "shots", "onTarget"] as const) credit(key, null, goal);
  }
  for (const shot of shots) {
    const by = sure(shot, shot.track_id, shot.run_time_s), goal = goalOf.get(shot);
    credit("shots", by, shot);
    if (goal) credit("goals", by, goal);
    if (goal || saved.has(shot)) credit("onTarget", by, shot);
    // The pass that found the shooter, with nobody else's touch between.
    const pass = play.filter(t => t.time_s < shot.time_s && (TOUCHES.has(t.type) || STOPS.has(t.type))).at(-1);
    const made = by !== null && pass?.type === "pass" && pass.team === "own" && shot.time_s - pass.end_s <= CHANCE_S
      && sure(pass, pass.to_track_id, pass.run_time_s + pass.end_s - pass.time_s) === by ? sure(pass, pass.track_id, pass.run_time_s) : null;
    if (made !== null && made !== by) { credit("chances", made, pass!); if (goal) credit("assists", made, pass!); }
  }
  // Our first pass after one of theirs, with the ball never dead between: whoever made it won it.
  play.filter(t => TOUCHES.has(t.type) || STOPS.has(t.type)).forEach((tag, i, all) => {
    const before = all[i - 1];
    if (tag.type === "pass" && tag.team === "own" && before && TOUCHES.has(before.type) && before.team === "opponent" && tag.time_s - before.end_s <= WON_S) credit("won", sure(tag, tag.track_id, tag.run_time_s), tag);
  });
}
