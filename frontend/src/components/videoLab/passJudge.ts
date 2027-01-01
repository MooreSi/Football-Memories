import type { BallPoint } from "./ball";
import type { Assignment, Observation, Team } from "./labTypes";
import { pointAt, type PitchPoint } from "./livePitch";
import type { PitchSize } from "./metres";
import { judge, type Net } from "./refereeModel";

/* App spec 2520: what is measured of a possible pass, for trained weights to judge whether it was one.
 *
 * The rule in analyticsTags finds the ball going from one of a team's players to another inside one spell. Read on film
 * (spec 2450), most of the passes it adds are wrong in three ways: one of the two is somebody not playing (a substitute,
 * an adult by the bags), the receiver is an opponent under our ring, or one player's track broke and his dribble reads as
 * a pass. Each of those leaves marks in what is measured here: how long and where somebody is tracked, how sure his ring
 * is, who stands near him, and whether the receiver appears where the passer vanishes. */

export type Touch = { time: number; track: number };
export type PassContext = {
  paths: Map<number, PitchPoint[]>; ball: PitchPoint[]; size: PitchSize; team: Team;
  teamAt: (track: number, time: number) => Assignment | undefined;
  /** The spell's touches, one each check, in time order. */
  touches: Touch[]; step_s: number;
  /** How each ball point was placed, by its time: 0 seen, 1 held in one spot, 2 carried at a player's feet, 3 seen only by
   *  the whole-pitch view. Most wrong passes on film were made of balls never seen moving between the two. */
  kinds?: Map<number, number>;
  /** The picture: the ball where the video shows it and everybody's box at a moment (nearest sample). On film a pass leaves
   *  the passer's feet and reaches the receiver's; the pitch places people a metre or two out, the picture does not. */
  picture?: Picture;
};
export type Picture = { ball: BallPoint[]; boxesAt: (t: number) => Observation[] | null;
  /** Spec 2630: everybody's box at a moment, moved in a straight line between the samples either side (people are
   *  sampled three times a second, the ball seven and a half). */
  boxesNear?: (t: number) => Pick<Observation, "track_id" | "image_box">[] };

export const FOOT_FAR = 10;
/** How near the ball is to each person's feet in the picture, in heights of their box, over a window of ball sightings:
 *  the nearest it came to `track`, the share of sightings where `track` was the nearest person, and the nearest it came to
 *  anybody but `skip`. */
export function feet(pic: Picture, kinds: Map<number, number> | undefined, t0: number, t1: number, track: number, skip: Set<number>): [number, number, number] {
  let mine = FOOT_FAR, firsts = 0, seen = 0, others = FOOT_FAR;
  for (const b of pic.ball) {
    if (b.time_s < t0 - 1e-9 || b.time_s > t1 + 1e-9 || b.held || b.carried || (kinds?.get(b.time_s) ?? 0) !== 0) continue;
    const boxes = pic.boxesAt(b.time_s);
    if (!boxes?.length) continue;
    let best = Infinity, bestTrack = -1;
    for (const o of boxes) {
      if (o.image_box?.length !== 4) continue;
      const [x0, y0, x1, y1] = o.image_box, h = Math.max(1e-6, y1 - y0);
      const d = Math.hypot(b.x - (x0 + x1) / 2, b.y - y1) / h;
      if (d < best) { best = d; bestTrack = o.track_id; }
      if (o.track_id === track) mine = Math.min(mine, d);
      else if (!skip.has(o.track_id)) others = Math.min(others, d);
    }
    seen++;
    if (bestTrack === track) firsts++;
  }
  return [Math.min(mine, FOOT_FAR), seen ? firsts / seen : 0, Math.min(others, FOOT_FAR)];
}

export const SOURCES = ["you", "kit", "group", "similar", "model", "none"] as const;
const SEEN_S = 0.3, FAR = 40;
export const cap = (v: number, most = FAR) => Math.min(most, Math.max(-most, v));
const apart = (a: PitchPoint | null, b: PitchPoint | null) => a && b ? Math.hypot(a.x - b.x, a.y - b.y) : null;

/** Names in order, so a trained file says what each number of its input is. */
export const PASS_FEATURES = [
  "metres", "seconds", "ball_metres", "ball_fastest", "ball_seen", "receiver_seen_before", "passer_seen_after", "apart_after", "apart_unknown",
  "passer_life", "receiver_life", "passer_conf", "receiver_conf", ...SOURCES.map(s => `passer_${s}`), ...SOURCES.map(s => `receiver_${s}`),
  "passer_turned", "receiver_turned", "passer_keeper", "receiver_keeper", "passer_edge", "receiver_edge",
  "receiver_rival", "passer_rival", "receiver_mates", "receiver_rivals_near", "passer_speed", "receiver_speed",
  "passer_held", "receiver_held", "receiver_new", "receiver_from_passer", "passer_gone", "own", "touch_m", "receive_m",
  "seen_leaving", "seen_arriving", "seen_between", "carried_between", "held_between", "whole_between", "seen_around",
  "passer_foot", "passer_first", "receiver_foot", "receiver_first", "third_foot", "has_picture",
] as const;

/** How long a track is seen around a moment, seconds (both sides of it, at most 60). */
export function life(path: PitchPoint[]): number {
  return path.length ? Math.min(600, path[path.length - 1].time_s - path[0].time_s) : 0;
}
export function speedAt(path: PitchPoint[], t: number): number {
  const a = pointAt(path, t - 0.5), b = pointAt(path, t + 0.5);
  return a && b ? cap(Math.hypot(b.x - a.x, b.y - a.y), 15) : -1;
}
/** Distance to the nearest line of the pitch: below 0 off it. */
export function edge(q: PitchPoint | null, { length_m: l, width_m: w }: PitchSize): number {
  return q ? cap(Math.min(q.x, l - q.x, q.y, w - q.y), 30) : -5;
}

/** The measures of the pass from touch i - 1 to touch i of the spell, in PASS_FEATURES order. */
export function passFeatures(c: PassContext, i: number): number[] {
  const a = c.touches[i - 1], b = c.touches[i];
  const pp = c.paths.get(a.track) ?? [], rp = c.paths.get(b.track) ?? [];
  const passer = pointAt(pp, a.time), receiver = pointAt(rp, b.time);
  const from = pointAt(c.ball, a.time, 0.5), to = pointAt(c.ball, b.time, 0.5);
  const metres = apart(passer, receiver) ?? apart(from, to) ?? 0;
  const between = c.ball.filter(q => q.time_s >= a.time - 1e-9 && q.time_s <= b.time + 1e-9);
  let fastest = 0;
  for (let k = 1; k < between.length; k++) {
    const dt = between[k].time_s - between[k - 1].time_s;
    if (dt > 0) fastest = Math.max(fastest, Math.hypot(between[k].x - between[k - 1].x, between[k].y - between[k - 1].y) / dt);
  }
  const left = pointAt(pp, b.time, SEEN_S), after = apart(left, receiver);
  const pa = c.teamAt(a.track, a.time), ra = c.teamAt(b.track, b.time);
  const other: Team = c.team === "own" ? "opponent" : "own";
  /** Nearest player of a team to a point at a moment, leaving out one track. */
  const nearest = (q: PitchPoint | null, t: number, team: Team, skip: number) => {
    if (!q) return FAR;
    let best = FAR;
    for (const [track, path] of c.paths) {
      if (track === skip) continue;
      const who = c.teamAt(track, t);
      if (!who?.team || who.team !== team || (who.role !== "player" && who.role !== "goalkeeper")) continue;
      const p = pointAt(path, t);
      if (p) best = Math.min(best, Math.hypot(p.x - q.x, p.y - q.y));
    }
    return best;
  };
  const near = (q: PitchPoint | null, t: number, team: Team, skip: number, within: number) => {
    if (!q) return 0;
    let n = 0;
    for (const [track, path] of c.paths) {
      if (track === skip) continue;
      const who = c.teamAt(track, t), p = who?.team === team ? pointAt(path, t) : null;
      if (p && Math.hypot(p.x - q.x, p.y - q.y) <= within) n++;
    }
    return n;
  };
  /** Checks in a row one track keeps the ball, from touch k going one way. */
  const held = (k: number, way: 1 | -1) => {
    let n = 0;
    for (let j = k; j >= 0 && j < c.touches.length && c.touches[j].track === c.touches[k].track; j += way) {
      if (j !== k && Math.abs(c.touches[j].time - c.touches[j - way].time) > c.step_s * 1.5) break;
      n++;
    }
    return Math.min(n, 30);
  };
  const firstSeen = rp.length ? rp[0].time_s : b.time, lastSeen = pp.length ? pp[pp.length - 1].time_s : a.time;
  const fromPasser = apart(pointAt(pp, a.time, 2), rp[0] ?? null);
  /** Share of the ball points in a window placed each way. */
  const share = (t0: number, t1: number, kind: number) => {
    const pts = c.ball.filter(q => q.time_s >= t0 - 1e-9 && q.time_s <= t1 + 1e-9);
    return pts.length ? pts.filter(q => (c.kinds?.get(q.time_s) ?? 0) === kind).length / pts.length : 0;
  };
  const seenNear = (t: number) => c.ball.some(q => Math.abs(q.time_s - t) <= 0.15 && (c.kinds?.get(q.time_s) ?? 0) === 0) ? 1 : 0;
  const one = (s: Assignment | undefined) => SOURCES.map(v => (s?.source ?? "none") === v ? 1 : 0);
  return [
    cap(metres, 80), b.time - a.time, cap(apart(from, to) ?? 0, 80), cap(fastest, 40), Math.min(between.length, 40),
    pointAt(rp, a.time, SEEN_S) ? 1 : 0, left ? 1 : 0, after === null ? 0 : cap(after), after === null ? 1 : 0,
    Math.log1p(life(pp)), Math.log1p(life(rp)), pa?.confidence ?? 0, ra?.confidence ?? 0, ...one(pa), ...one(ra),
    pa?.turned ? 1 : 0, ra?.turned ? 1 : 0, pa?.role === "goalkeeper" ? 1 : 0, ra?.role === "goalkeeper" ? 1 : 0,
    edge(passer, c.size), edge(receiver, c.size),
    nearest(receiver, b.time, other, b.track), nearest(passer, a.time, other, a.track),
    near(receiver, b.time, c.team, b.track, 5), near(receiver, b.time, other, b.track, 3),
    speedAt(pp, a.time), speedAt(rp, b.time), held(i - 1, -1), held(i, 1),
    cap(b.time - firstSeen, 10), fromPasser === null ? FAR : cap(fromPasser), cap(lastSeen - a.time, 10),
    c.team === "own" ? 1 : 0, apart(passer, from) ?? 5, apart(receiver, to) ?? 5,
    seenNear(a.time), seenNear(b.time), share(a.time, b.time, 0), share(a.time, b.time, 2), share(a.time, b.time, 1), share(a.time, b.time, 3),
    share(a.time - 1, b.time + 1, 0),
    ...pictureFeatures(c, a, b),
  ];
}

function pictureFeatures(c: PassContext, a: Touch, b: Touch): number[] {
  if (!c.picture) return [FOOT_FAR, 0, FOOT_FAR, 0, FOOT_FAR, 0];
  const both = new Set([a.track, b.track]);
  const [pf, p1] = feet(c.picture, c.kinds, a.time - 0.6, a.time + 0.2, a.track, both);
  const [rf, r1] = feet(c.picture, c.kinds, b.time - 0.2, b.time + 0.6, b.track, both);
  const [, , third] = b.time - a.time > 0.5 ? feet(c.picture, c.kinds, a.time + 0.2, b.time - 0.2, -1, both) : [0, 0, FOOT_FAR];
  return [pf, p1, rf, r1, third, 1];
}

/** Trained pass weights: `features` names each input (it must equal PASS_FEATURES), `cut` the score a pass needs. */
export type PassModel = { nets: Net[]; features: readonly string[]; cut: number };

/** Whether trained weights call this possible pass a pass. A file trained on other measures is refused. */
export function judgedPass(model: PassModel, x: number[]): boolean {
  if (model.features.length !== PASS_FEATURES.length || model.features.some((f, i) => f !== PASS_FEATURES[i]) || x.length !== PASS_FEATURES.length)
    throw new Error("pass weights were trained on other measures");
  return judge(model.nets, x) > model.cut;
}

/** For measuring only: when set, analyticsTags hands it every possible pass it looked at. Never set by the app. */
export const passProbe: { start?: () => void; take?: (row: { team: Team; time_s: number; end_s: number; track_id: number; to_track_id: number; kept: boolean; why: string; x: number[] }) => void } = {};
