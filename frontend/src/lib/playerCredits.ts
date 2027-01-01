import { KEEPER } from "../components/videoLab/squadNumbers";
import type { AppTag } from "./appMatch";
import { leadUps, onePlayer, shotOf, taken, type Known } from "./leadUp";
import { savedShots } from "./onTargetEstimate";

/* Spec 1540: who did what in a match the app analysed. The analytics name follow-cam tracks; the numbered
 * players (specs 1470 to 1500) say who a track is at a moment. Only a player the app is sure of is credited:
 * on Leamington, read by eye from the shirts, 51 of 51 such credits that could be read were right. Our side
 * only, by shirt number: nobody is named here (owner decision 033, provisional). */

/** Who a run's follow-cam track is at a moment of that run. */
export type Who = (job: string, follow: number, t: number) => { player: string; sure: boolean } | null;
export const CREDIT_KEYS = ["passes", "received", "crosses", "finalThird"] as const;
/** Spec 1630: shots by who took them, a goal by who took our last shot before it, what led to them, and the ball won. */
export const GOAL_KEYS = ["goals", "shots", "onTarget", "assists", "chances", "won", "saves"] as const;
/** Spec 2610: balls won split by how. Passes of ours the other team intercepted are not counted: on the four matches
 *  KickStats also logged, the app found 2 to 9 a match for the whole team, far too few to give a pass accuracy. */
export const DEFEND_KEYS = ["tackles", "interceptions"] as const;
export type CreditKey = typeof CREDIT_KEYS[number] | typeof GOAL_KEYS[number] | typeof DEFEND_KEYS[number];
export type PlayerLine = { player: string } & Record<CreditKey, AppTag[]>;
export type Coverage = { credited: number; all: number };
export type Credits = { lines: PlayerLine[] } & Record<CreditKey, Coverage>;
const KEYS: readonly CreditKey[] = [...CREDIT_KEYS, ...GOAL_KEYS, ...DEFEND_KEYS];
/** The longest from theirs to our pass that won the ball. */
const WON_S = 8;
const TOUCHES = new Set<AppTag["type"]>(["pass", "cross"]);
const STOPS = new Set<AppTag["type"]>(["throw", "goal_kick", "corner", "free_kick", "kick_off", "penalty", "ball_out_of_play", "foul", "goal", "shot"]);

/** Spec 2050: from taking a pass to playing the next. Across the seven matches the two ends agreed in 554 of 555 where both were
 *  known; between two different people on the video they agreed in 44 of 103, so nothing is said there. */
const SAME_BOY_S = 8;

const rank = (player: string) => player === "gk" ? 0 : Number(player) || 1000;

/** Spec 2430: the person of the players run a follow-cam track is at a moment, named or not; null when it does not say. */
export type Person = (job: string, follow: number, t: number) => string | null;

export function creditPlayers(tags: AppTag[], who: Who, person: Person = () => null): Credits {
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
  const won = tags.some(t => t.type === "ball_won"), ends = passEnds(tags, sure);
  for (const tag of tags) {
    if (tag.team !== "own") continue;
    const by = tag.type === "pass" ? ends.get(tag)!.by : sure(tag, tag.track_id, tag.run_time_s);
    if (tag.type === "pass") {
      const { to } = ends.get(tag)!;
      if (by !== null && by === to) continue; // one player, his track broken: he kept the ball
      credit("passes", by, tag);
      credit("received", to, tag);
    } else if (tag.type === "cross") credit("crosses", by, tag);
    else if (tag.type === "attacking_third_entry") credit("finalThird", by, tag);
    else if (tag.type === "ball_won") { credit("won", by, tag); if (tag.how) credit(tag.how === "tackle" ? "tackles" : "interceptions", by, tag); }
    else if (tag.type === "save") credit("saves", KEEPER, tag);
  }
  const same: Known = (tag, track, t) => typeof track === "number" ? person(tag.job_id, track, t) : null;
  for (const { pass, shot, goal } of leadUps(tags, sure, same)) {
    if (pass.team !== "own") continue;
    const by = sure(pass, pass.track_id, pass.run_time_s), shooter = sure(shot, shot.track_id, shot.run_time_s);
    if (by !== null && by === shooter) continue; // he kept the ball himself
    // The pass must have found whoever shot: one person on the video, or two the app knows to be one player (spec 2430: or
    // one person of the players run, whose shirt need not have been read).
    const met = onePlayer(sure, same, [pass, pass.to_track_id, taken(pass)], [shot, shot.track_id, shot.run_time_s]);
    credit("chances", met ? by : null, pass);
    if (goal) credit("assists", met ? by : null, pass);
  }
  inFront(tags.filter(t => t.team !== null || STOPS.has(t.type)), sure, credit, !won);
  return { lines: [...lines.values()].sort((a, b) => rank(a.player) - rank(b.player) || a.player.localeCompare(b.player)), ...cover };
}

type Sure = (tag: AppTag, track: number | null | undefined, t: number) => string | null;
/** Who played and who took each of our passes; one end names the other where the same person on the video took a pass and played the next. */
function passEnds(tags: AppTag[], sure: Sure): Map<AppTag, { by: string | null; to: string | null }> {
  const ends = new Map(tags.filter(t => t.type === "pass" && t.team === "own").map(t => [t, { by: sure(t, t.track_id, t.run_time_s), to: sure(t, t.to_track_id, t.run_time_s + t.end_s - t.time_s) }]));
  const play = tags.filter(t => (t.team !== null && TOUCHES.has(t.type)) || STOPS.has(t.type) || t.type === "ball_won" || t.type === "save").sort((a, b) => a.time_s - b.time_s);
  play.forEach((pass, i) => {
    const next = play[i + 1], a = ends.get(pass), b = next && ends.get(next);
    if (!a || !b || next.job_id !== pass.job_id || typeof next.track_id !== "number" || next.track_id !== pass.to_track_id || next.time_s - pass.end_s >= SAME_BOY_S) return;
    if (a.to === null) a.to = b.by; else if (b.by === null) b.by = a.to;
  });
  return ends;
}

type Give = (key: CreditKey, player: string | null, tag: AppTag) => void;
function inFront(tags: AppTag[], sure: Sure, credit: Give, guessWon: boolean) {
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
  }
  if (!guessWon) return;
  // Analytics from before spec 1870 have no ball won of their own. Our first pass after one of theirs, with the ball never dead between: whoever made it won it.
  play.filter(t => TOUCHES.has(t.type) || STOPS.has(t.type)).forEach((tag, i, all) => {
    const before = all[i - 1];
    if (tag.type === "pass" && tag.team === "own" && before && TOUCHES.has(before.type) && before.team === "opponent" && tag.time_s - before.end_s <= WON_S) credit("won", sure(tag, tag.track_id, tag.run_time_s), tag);
  });
}
