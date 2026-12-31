import type { Assignment, Team } from "./labTypes";
import { pointAt, type PitchPoint } from "./livePitch";
import type { PitchSize } from "./metres";
import { cap, edge, feet, FOOT_FAR, life, SOURCES, speedAt, type Picture, type Touch } from "./passJudge";
import { judge, type Net } from "./refereeModel";

/* App spec 2530: what is measured of a possible cross and of a possible ball won, for trained weights to judge them.
 *
 * Both were rules: a cross is the ball from the wing into the box, a ball won the first touch of one team after the
 * other's spell. Read on film for passes (spec 2520), the pitch places people a metre or two out and the ball is often
 * not seen at all, so the rule credits touches nobody made. What tells them apart is the picture: whether the ball is at
 * somebody's feet, and who is nearest it. */

export type TouchContext = {
  paths: Map<number, PitchPoint[]>; ball: PitchPoint[]; size: PitchSize;
  teamAt: (track: number, time: number) => Assignment | undefined;
  kinds?: Map<number, number>; picture?: Picture;
};

/** What is measured of one person at a moment. */
const PERSON = ["conf", ...SOURCES, "turned", "keeper", "edge", "life", "speed", "rival", "mates_near", "rivals_near"] as const;
function person(c: TouchContext, track: number, t: number, team: Team): number[] {
  const path = c.paths.get(track) ?? [], at = pointAt(path, t), who = c.teamAt(track, t);
  const other: Team = team === "own" ? "opponent" : "own";
  let rival = 40, mates = 0, rivals = 0;
  if (at) for (const [k, p] of c.paths) {
    if (k === track) continue;
    const a = c.teamAt(k, t), q = a?.team && (a.role === "player" || a.role === "goalkeeper") ? pointAt(p, t) : null;
    if (!q) continue;
    const d = Math.hypot(q.x - at.x, q.y - at.y);
    if (a!.team === other) { rival = Math.min(rival, d); if (d <= 3) rivals++; } else if (d <= 5) mates++;
  }
  return [who?.confidence ?? 0, ...SOURCES.map(s => (who?.source ?? "none") === s ? 1 : 0), who?.turned ? 1 : 0, who?.role === "goalkeeper" ? 1 : 0,
    edge(at, c.size), Math.log1p(life(path)), speedAt(path, t), rival, mates, rivals];
}
const named = (who: string) => PERSON.map(f => `${who}_${f}`);

/** Share of ball points in a window placed each way (0 seen, 1 held, 2 carried, 3 whole-pitch view only), and how fast. */
function ballWindow(c: TouchContext, t0: number, t1: number): number[] {
  const pts = c.ball.filter(q => q.time_s >= t0 - 1e-9 && q.time_s <= t1 + 1e-9);
  const share = (k: number) => pts.length ? pts.filter(q => (c.kinds?.get(q.time_s) ?? 0) === k).length / pts.length : 0;
  let fastest = 0;
  for (let i = 1; i < pts.length; i++) { const dt = pts[i].time_s - pts[i - 1].time_s; if (dt > 0) fastest = Math.max(fastest, Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y) / dt); }
  return [Math.min(pts.length, 40), share(0), share(1), share(2), cap(fastest, 40)];
}
const BALL = ["points", "seen", "held", "carried", "fastest"] as const;
function picture(c: TouchContext, t0: number, t1: number, track: number, skip: number[]): number[] {
  return c.picture ? [...feet(c.picture, c.kinds, t0, t1, track, new Set(skip)), 1] : [FOOT_FAR, 0, FOOT_FAR, 0];
}
const PICTURE = ["foot", "first", "other_foot", "has_picture"] as const;

export const CROSS_FEATURES = [
  "metres", "seconds", "met", "own", "wing", "from_depth", "to_depth",
  ...BALL.map(f => `flight_${f}`), ...BALL.map(f => `around_${f}`),
  ...PICTURE.map(f => `crosser_${f}`), ...PICTURE.map(f => `arrive_${f}`), ...named("crosser"), "crosser_held",
] as const;

/** A possible cross: `crosser` hits it at `a`, it arrives at `end` (met by `receiver` or nobody). `depth` gives how far
 *  up the pitch a point is for the crossing team, 0 at its own goal line and 1 at the one it attacks. */
export function crossFeatures(c: TouchContext, team: Team, a: Touch, end: number, from: PitchPoint, to: PitchPoint, receiver: number | null, held: number, depth: (x: number) => number): number[] {
  const w = c.size.width_m;
  return [
    cap(Math.hypot(to.x - from.x, to.y - from.y), 80), end - a.time, receiver === null ? 0 : 1, team === "own" ? 1 : 0, Math.abs(from.y - w / 2) / w, depth(from.x), depth(to.x),
    ...ballWindow(c, a.time, end), ...ballWindow(c, a.time - 1, end + 1),
    ...picture(c, a.time - 0.6, a.time + 0.2, a.track, [a.track]), ...picture(c, end - 0.3, end + 0.6, receiver ?? -1, [a.track]),
    ...person(c, a.track, a.time, team), Math.min(held, 30),
  ];
}

export const WON_FEATURES = [
  "gap", "apart", "own", "lost_s", "won_s", "rule_ok",
  ...BALL.map(f => `change_${f}`), ...PICTURE.map(f => `winner_${f}`), ...PICTURE.map(f => `loser_${f}`),
  ...named("winner"), ...named("loser"), "winner_held", "loser_held",
  "activity", "since_stop", "until_stop", "won_carriers", "lost_carriers",
] as const;

/** A possible ball won: `winner` of `team` touches it at `at` after `loser` of the other team last had it at `lost`. */
/** `play`: how fast the median player runs around the change (-1 unknown), seconds since play last restarted and until it next
 *  stops (10 at most), and how many players of each team had the ball in the spells either side. Read on film, most balls
 *  "won" were no change at all: a stoppage, a goal kick, the ball staying with one team. */
export function wonFeatures(c: TouchContext, team: Team, winner: Touch, loser: Touch | null, lostSpell: number, wonSpell: number, ruleOk: boolean, held: [number, number], play: number[]): number[] {
  const other: Team = team === "own" ? "opponent" : "own";
  const wp = pointAt(c.paths.get(winner.track) ?? [], winner.time), lp = loser ? pointAt(c.paths.get(loser.track) ?? [], winner.time) : null;
  return [
    loser ? cap(winner.time - loser.time, 10) : 10, wp && lp ? cap(Math.hypot(wp.x - lp.x, wp.y - lp.y)) : 40, team === "own" ? 1 : 0, cap(lostSpell, 60), cap(wonSpell, 60), ruleOk ? 1 : 0,
    ...ballWindow(c, winner.time - 0.6, winner.time + 0.6),
    ...picture(c, winner.time - 0.4, winner.time + 0.6, winner.track, [winner.track]),
    ...(loser ? picture(c, loser.time - 0.6, loser.time + 0.2, loser.track, [loser.track]) : [FOOT_FAR, 0, FOOT_FAR, 0]),
    ...person(c, winner.track, winner.time, team), ...(loser ? person(c, loser.track, loser.time, other) : PERSON.map(() => 0)), Math.min(held[0], 30), Math.min(held[1], 30), ...play,
  ];
}

/** Trained weights for one kind: `features` must equal that kind's list, `cut` the score it needs. */
export type TouchModel = { nets: Net[]; features: readonly string[]; cut: number };
export function judgedTouch(model: TouchModel, names: readonly string[], x: number[]): boolean {
  if (model.features.length !== names.length || model.features.some((f, i) => f !== names[i]) || x.length !== names.length)
    throw new Error("weights were trained on other measures");
  return judge(model.nets, x) > model.cut;
}

/** For measuring only: when set, analyticsTags hands it every possible cross and ball won. Never set by the app. */
export const touchProbe: { take?: (row: { kind: "cross" | "ball_won"; team: Team; time_s: number; end_s: number; track_id: number; other_track_id: number | null; kept: boolean; why: string; x: number[] }) => void } = {};
