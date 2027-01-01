import type { BallPoint } from "./ball";
import type { Assignment, Observation, Team } from "./labTypes";
import { pointAt, type PitchPoint } from "./livePitch";
import type { PitchSize } from "./metres";
import type { BoxShare } from "./penaltyBox";
import { inQuad, type Quads, type Side } from "./boxShapes";
import { judgedPass, passFeatures, passProbe, type PassModel, type Picture } from "./passJudge";
import { atRestart, linkCandidates, linkedPasses, type LinkModel } from "./passLinker";
import { CROSS_FEATURES, crossFeatures, judgedTouch, touchProbe, WON_FEATURES, wonFeatures, type TouchContext, type TouchModel } from "./touchJudge";

/* Pitch analytics tags: Hudl-style match tags read from the live 2D pitch (the ball's and every
 * placed player's ground position over time). They sit beside Hudl's, Veo's and your tags and are
 * always labelled as analytics, never as Hudl tags: estimates from tracked positions, not a person's
 * tagging. Pitch coordinates follow livePitch: x along the near touchline (0..length), y across.
 *
 * Possession goes to the team with a player within reach of the ball and stays with it until the
 * other team takes control (spec 1270, possession.ts: a statistic, never a moment); everything else (passes,
 * entries into thirds and the box, the ball going out and how play restarts, chances) is read from
 * how possession and the ball move. Scored against Hudl's tags on the same footage with
 * scripts/score-analytics-tags.mjs; the parameters below were tuned there (see the domain notes). */
export const ANALYTICS_TYPES = [
  "possession", "contested_possession", "ball_out_of_play", "throw", "goal_kick", "corner", "free_kick",
  "defensive_third_entry", "midfield_third_entry", "attacking_third_entry", "penalty_area_entry",
  "pass", "cross", "chance", "on_target", "goal",
  // App spec 900: kinds only the match moments model gives (matchMoments.ts).
  "kick_off", "shot", "foul", "penalty",
  // App spec 1460: a shot the worker read on film as saved. Only the library adds it, from the match's shots.
  "save",
  // App spec 1870: whose touch took the ball from the other team; and, added by the library from the match's shots
  // (lib/leadUp.ts), the pass that led to a shot and to a goal.
  "ball_won", "chance_made", "assist",
] as const;
export type AnalyticsType = (typeof ANALYTICS_TYPES)[number];
/** Spec 980: what a tag knows beyond its team, for drawing it on the video. All optional: a tag has
 *  only what its kind can say (a pass its receiver and length, a possession who is on the ball as it
 *  moves between team-mates, a chance the ball's speed, an entry its zone in pitch metres and the way
 *  the team attacks along x). */
export type Zone = { x0: number; x1: number; y0: number; y1: number };
export type Carrier = { time_s: number; track_id: number };
/** Spec 2610: how a ball won was won: off the loser's feet (a tackle) or from a ball they played away (an interception). */
export type WonHow = "tackle" | "interception";
export type TagDetail = { to_track_id?: number; metres?: number; speed_ms?: number; carriers?: Carrier[]; zone?: Zone; attack?: 1 | -1; how?: WonHow; from_track_id?: number };
export type AnalyticsTag = { id: string; type: AnalyticsType; team: Team | null; time_s: number; end_s: number; track_id: number | null; evidence: string } & TagDetail;
export type TeamAt = (track: number, time: number) => Assignment | undefined;

export const DEFAULT_PARAMS = {
  /** Seconds between possession checks. */
  step_s: 0.2,
  /** How long the ball position is held after its last sighting. */
  ball_hold_s: 0.5,
  /** A player this close to the ball (metres) has it. */
  reach_m: 1.5,
  /** Both teams this close, within this margin of each other: contested. */
  contest_margin_m: 0.4,
  /** Checks in a row a team must have the ball before possession changes. */
  confirm_checks: 4,
  /** Shortest possession whose thirds entries are read, seconds (every spell counts for possession %). */
  min_possession_s: 1,
  /** Shortest contested spell tagged, seconds. */
  min_contested_s: 2,
  /** Metres beyond a line before the ball counts as out (positions are approximate). */
  out_margin_m: 0,
  /** Ball sightings in a row beyond the line before it is out. */
  out_samples: 3,
  /** A pass: the ball travels at least this far between two players of one team... */
  pass_min_m: 5,
  /** ...within this long. */
  pass_max_s: 4,
  /** Not a pass (spec 1530): the receiver was not tracked as the ball left, the passer is not seen elsewhere as
   *  it arrives, and could have run there no faster than this (m/s): one player, his track broken. */
  same_player_ms: 7,
  /** Not a pass: the two are this close (metres) as the ball arrives, a tackle. */
  tackle_m: 2,
  /** A cross nobody of ours met (spec 1870): the ball gets from the wing into the box within this long... */
  cross_s: 2,
  /** ...having gone at least this far, while whoever hit it is at least this far from it. */
  cross_m: 10, cross_left_m: 4,
  /** A chance: ball speed towards goal at least this (m/s)... */
  shot_speed_ms: 5,
  /** ...ending within this share of the length from the goal line. */
  shot_reach: 0.12,
  /** Seconds a forward third must hold before its entry is tagged. */
  entry_hold_s: 1.5,
  /** A stoppage: the median player runs slower than this (m/s)... */
  slow_ms: 1,
  /** ...for at least this long (0 turns it off)... */
  slow_s: 6,
  /** ...counting only moments with at least this many players placed... */
  slow_players: 4,
  /** ...and allowing gaps this long; it began about this much before they slowed. */
  slow_gap_s: 0.5, slow_lead_s: 1,
  /** A ball moving faster than this (m/s) is in play, however slowly people move. */
  ball_play_ms: 3,
  /** Restart: the ball's last sighting within this long before play restarts... */
  restart_look_s: 3,
  /** ...and the player within this many metres takes it. */
  restart_reach_m: 4,
  /** A ball held up this soon after the restart still belongs to it... */
  restart_after_s: 1.5,
  /** ...by a player standing within this many metres of a touchline: a throw. */
  held_touch_m: 6,
  /** A quick throw needs the ball seen held up this many times in a row (0 turns quick throws off). */
  quick_throw_holds: 3,
  /** Throws closer together than this are one throw. */
  throw_gap_s: 8,
  /** A restart this close (metres) to the centre spot is a kick-off after a goal. */
  centre_m: 5,
  /** Restart zones: metres from both lines for a corner, from a touchline for a throw... */
  corner_m: 5, touch_m: 3,
  /** ...and share of the length from the goal line, of the width from the middle, for a goal kick. */
  goal_area: 0.12, goal_width: 0.3,
};
export type AnalyticsParams = typeof DEFAULT_PARAMS;

/** A player counts as seen at a moment when tracked this near to it (seconds). */
const SEEN_S = 0.3;
const DEFAULT_BOX_DEPTH = 0.157, DEFAULT_BOX_WIDTH = 0.593, GOAL_WIDTH = 0.11, WING = 0.3;
type Control = { time: number; team: Team | null; track: number | null; contested: boolean };
const playing = (a: Assignment | undefined): a is Assignment & { team: Team } => !!a?.team && (a.role === "player" || a.role === "goalkeeper");
const other = (team: Team): Team => team === "own" ? "opponent" : "own";
const round = (t: number) => Math.round(t * 100) / 100;

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  return s[s.length >> 1];
}

export type Held = { time_s: number; track_id: number };

/** Moments a person holds the ball up, read from the picture: the ball at or just above the top of
 * their box (a throw-in, a keeper's catch). A raised ball projects metres off its true ground spot,
 * so the holder's feet place a throw where the ball cannot. */
export function ballsHeld(rows: Observation[], ball: BallPoint[]): Held[] {
  const byTime = new Map<number, Observation[]>();
  for (const o of rows) if (o.image_box?.length === 4) (byTime.get(o.time_s) ?? byTime.set(o.time_s, []).get(o.time_s)!).push(o);
  const out: Held[] = [];
  for (const b of ball) {
    let best: { track: number; d: number } | null = null;
    for (const o of byTime.get(b.time_s) ?? []) {
      const [x0, y0, x1, y1] = o.image_box!, h = y1 - y0, w = x1 - x0;
      if (h <= 0 || b.x < x0 - 0.25 * w || b.x > x1 + 0.25 * w || b.y < y0 - 0.5 * h || b.y > y0 + 0.3 * h) continue;
      const d = Math.abs(b.x - (x0 + x1) / 2) / w + Math.abs(b.y - y0) / h;
      if (!best || d < best.d) best = { track: o.track_id, d };
    }
    if (best) out.push({ time_s: b.time_s, track_id: best.track });
  }
  return out;
}

/** +1 when our team attacks towards x = length, -1 towards x = 0, null when nothing shows it.
 * Keepers decide it when both teams have one; otherwise, second by second, the team whose deepest
 * player is nearer an end defends that end. One analysis window never spans half time. */
export function attackDirection(paths: Map<number, PitchPoint[]>, teamAt: TeamAt, { length_m: l }: PitchSize): 1 | -1 | null {
  const keeper: Record<Team, number[]> = { own: [], opponent: [] };
  for (const [track, path] of paths) for (const p of path) {
    const a = teamAt(track, p.time_s);
    if (playing(a) && a.role === "goalkeeper") keeper[a.team].push(p.x);
  }
  if (keeper.own.length && keeper.opponent.length) return median(keeper.own) < median(keeper.opponent) ? 1 : -1;
  if (keeper.own.length) return median(keeper.own) < l / 2 ? 1 : -1;
  if (keeper.opponent.length) return median(keeper.opponent) > l / 2 ? 1 : -1;
  const seconds = new Map<number, Record<Team, number[]>>();
  for (const [track, path] of paths) for (const p of path) {
    const a = teamAt(track, p.time_s);
    if (!playing(a)) continue;
    const s = Math.floor(p.time_s), bucket = seconds.get(s) ?? { own: [], opponent: [] };
    bucket[a.team].push(p.x); seconds.set(s, bucket);
  }
  let votes = 0;
  for (const { own, opponent } of seconds.values()) {
    if (!own.length || !opponent.length) continue;
    const ownLow = Math.min(...own), oppLow = Math.min(...opponent), ownHigh = Math.max(...own), oppHigh = Math.max(...opponent);
    votes += Math.sign(oppLow - ownLow) + Math.sign(oppHigh - ownHigh);
  }
  return votes > 0 ? 1 : votes < 0 ? -1 : null;
}

/** `box`: the penalty boxes you set in the line editor, as shares of the pitch (spec 1040). */
type Input = { paths: Map<number, PitchPoint[]>; ball: PitchPoint[]; size: PitchSize; teamAt: TeamAt; params?: Partial<AnalyticsParams>; held?: Held[]; box?: BoxShare | null;
  /** Spec 1480: the ends you shaped on the video, at a moment; a point is in that box when it is in the shape. */
  shapedAt?: (time: number) => Partial<Quads>;
  /** Spec 2470: which touchline the camera stands by, y = 0 ("low") or y = width ("high"), when known. People on the far
   *  wing are a few pixels tall there and the picture places them badly: of 18 crosses from the far wing judged on film,
   *  15 were not crosses (a ball in midfield placed on the far touchline), against 9 of 50 from the near wing. */
  nearSide?: "low" | "high";
  /** Spec 2520: how each ball point was placed, by time (passJudge `kinds`). */
  ballKinds?: Map<number, number>;
  /** Spec 2520: the ball and people in the picture (passJudge `Picture`). */
  picture?: Picture;
  /** Spec 2520: trained weights that judge each pass the rule finds; without them the rule alone decides. */
  passModel?: PassModel | null;
  /** Spec 2630: weights for passes found in the picture, added where the pitch map has none (passLinker). */
  linkModel?: LinkModel | null;
  /** Spec 2530: trained weights that judge each cross and each ball won the rules find. */
  crossModel?: TouchModel | null; wonModel?: TouchModel | null };

export function analyticsTags({ paths, ball, size, teamAt, params, held = [], box, shapedAt, nearSide, ballKinds, picture, passModel, linkModel, crossModel, wonModel }: Input): AnalyticsTag[] {
  const BOX_DEPTH = box?.depth ?? DEFAULT_BOX_DEPTH, BOX_WIDTH = box?.width ?? DEFAULT_BOX_WIDTH;
  const p = { ...DEFAULT_PARAMS, ...params };
  if (!ball.length) return [];
  passProbe.start?.();
  const { length_m: l, width_m: w } = size;
  const dir = attackDirection(paths, teamAt, size) ?? 1;
  /** How far up the pitch a point is for a team: 0 at its own goal line, 1 at the one it attacks. */
  const progress = (team: Team, x: number) => { const f = x / l; return (team === "own") === (dir > 0) ? f : 1 - f; };
  const third = (team: Team, x: number) => { const f = progress(team, x); return f < 1 / 3 ? 0 : f < 2 / 3 ? 1 : 2; };
  /** The end a team attacks, and the box you shaped there, if you did. */
  const goalEnd = (team: Team): Side => ((team === "own") === (dir > 0) ? "Right" : "Left");
  const inBox = (team: Team, q: PitchPoint) => {
    const quad = shapedAt?.(q.time_s)[goalEnd(team)];
    return quad ? inQuad(goalEnd(team), quad, [q.x / l, q.y / w]) : progress(team, q.x) >= 1 - BOX_DEPTH && Math.abs(q.y - w / 2) <= (BOX_WIDTH * w) / 2;
  };
  /** Spec 2470: on the half of the pitch away from the camera. */
  const farWing = (q: PitchPoint) => (nearSide === "low" ? q.y > w / 2 : nearSide === "high" ? q.y < w / 2 : false);
  /** The team defending the goal at the x = 0 end. */
  const defendsLow: Team = dir > 0 ? "own" : "opponent";
  const tags: AnalyticsTag[] = [];
  const add = (type: AnalyticsType, team: Team | null, time: number, end: number, track: number | null, evidence: string, detail?: TagDetail) => {
    const tag: AnalyticsTag = { id: `analytics-${type}-${team ?? "none"}-${Math.round(time * 100)}`, type, team, time_s: round(time), end_s: round(Math.max(time, end)), track_id: track, evidence, ...detail };
    tags.push(tag);
    return tag;
  };
  /** Spec 980: where a team's thirds and the box it attacks lie on the pitch, and which way it attacks. */
  const attacks = (team: Team): 1 | -1 => ((team === "own") === (dir > 0) ? 1 : -1);
  const mm = (v: number) => Math.round(v * 1000) / 1000;
  const band = (team: Team, f0: number, f1: number, y0 = 0, y1 = w): TagDetail =>
    ({ zone: attacks(team) > 0 ? { x0: mm(f0 * l), x1: mm(f1 * l), y0: mm(y0), y1: mm(y1) } : { x0: mm((1 - f1) * l), x1: mm((1 - f0) * l), y0: mm(y0), y1: mm(y1) }, attack: attacks(team) });
  const thirdZone = (team: Team, k: number) => band(team, k / 3, (k + 1) / 3);
  const boxZone = (team: Team, t: number): TagDetail => {
    const quad = shapedAt?.(t)[goalEnd(team)];
    if (!quad) return plainBox(team);
    const [xs, ys] = [quad.map(p => p[0] * l), quad.map(p => p[1] * w)], within = (v: number, most: number) => mm(Math.min(most, Math.max(0, v)));
    return { zone: { x0: within(Math.min(...xs), l), x1: within(Math.max(...xs), l), y0: within(Math.min(...ys), w), y1: within(Math.max(...ys), w) }, attack: attacks(team) };
  };
  const plainBox = (team: Team) => band(team, 1 - BOX_DEPTH, 1, w / 2 - (BOX_WIDTH * w) / 2, w / 2 + (BOX_WIDTH * w) / 2);

  // 1. Who has the ball at each check.
  const sorted = [...ball].sort((a, b) => a.time_s - b.time_s);
  const t0 = sorted[0].time_s, t1 = sorted[sorted.length - 1].time_s;
  const controls: Control[] = [];
  const ballAt = new Map<number, PitchPoint | null>();
  for (let i = 0; t0 + i * p.step_s <= t1 + 1e-9; i++) {
    const t = round(t0 + i * p.step_s), b = pointAt(sorted, t, p.ball_hold_s);
    ballAt.set(t, b);
    if (!b) { controls.push({ time: t, team: null, track: null, contested: false }); continue; }
    const near: Record<Team, { d: number; track: number } | null> = { own: null, opponent: null };
    for (const [track, path] of paths) {
      const a = teamAt(track, t);
      if (!playing(a)) continue;
      const q = pointAt(path, t);
      if (!q) continue;
      const d = Math.hypot(q.x - b.x, q.y - b.y);
      if (d <= p.reach_m && (!near[a.team] || d < near[a.team]!.d)) near[a.team] = { d, track };
    }
    const o = near.own, x = near.opponent;
    if (o && x && Math.abs(o.d - x.d) < p.contest_margin_m) controls.push({ time: t, team: null, track: null, contested: true });
    else if (o || x) { const team: Team = !x || (o && o.d < x.d) ? "own" : "opponent"; controls.push({ time: t, team, track: near[team]!.track, contested: false }); }
    else controls.push({ time: t, team: null, track: null, contested: false });
  }

  // 2. Ball out of play. Seen leaving over a line, or (far more often on a panning camera, which
  // rarely shows the ball go out) a stoppage: the players stand and the ball is not being played.
  // On Stoke the median player ran 2.1 m/s in play and 0.9 m/s while Hudl had the ball out of play.
  const outside = (q: PitchPoint) => q.x < -p.out_margin_m || q.x > l + p.out_margin_m || q.y < -p.out_margin_m || q.y > w + p.out_margin_m;
  type Stoppage = { start: number; end: number; exit: PitchPoint | null };
  const found: Stoppage[] = [];
  for (let i = 0; i < sorted.length; i++) {
    if (!outside(sorted[i])) continue;
    let j = i;
    while (j + 1 < sorted.length && outside(sorted[j + 1])) j++;
    if (j - i + 1 >= p.out_samples) {
      const back = sorted.findIndex((q, k) => k > j && !outside(q));
      found.push({ start: i > 0 ? sorted[i - 1].time_s : sorted[i].time_s, end: back < 0 ? t1 : sorted[back].time_s, exit: sorted[j] });
    }
    i = j;
  }
  // How fast the players are moving: the median speed of placed outfield players, half-second bins.
  const bins = new Map<number, number[]>();
  for (const [track, path] of paths) for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], dt = b.time_s - a.time_s;
    const who = teamAt(track, b.time_s);
    // Keepers stand most of the time; outfield players show whether play is on.
    if (dt <= 0 || dt > 1 || !playing(who) || who.role === "goalkeeper") continue;
    const k = Math.floor(b.time_s / 0.5);
    (bins.get(k) ?? bins.set(k, []).get(k)!).push(Math.hypot(b.x - a.x, b.y - a.y) / dt);
  }
  const activity = (t: number) => {
    const k = Math.floor(t / 0.5), v = [...(bins.get(k - 1) ?? []), ...(bins.get(k) ?? []), ...(bins.get(k + 1) ?? [])];
    return v.length >= p.slow_players ? median(v) : null;
  };
  const ballSpeed = new Map<number, number>();
  for (let i = 1; i < sorted.length; i++) {
    const a = sorted[i - 1], b = sorted[i], dt = b.time_s - a.time_s;
    if (dt > 0 && dt <= 1) for (let t = Math.ceil(a.time_s / p.step_s) * p.step_s; t <= b.time_s + 1e-9; t += p.step_s) ballSpeed.set(round(t), Math.hypot(b.x - a.x, b.y - a.y) / dt);
  }
  if (p.slow_s > 0) {
    let from: number | null = null, lastSlow = -Infinity;
    const flush = () => { if (from !== null && lastSlow - from >= p.slow_s) found.push({ start: Math.max(t0, from - p.slow_lead_s), end: lastSlow, exit: null }); from = null; };
    for (let t = t0; t <= t1 + 1e-9; t = round(t + p.step_s)) {
      const v = activity(t), fast = (ballSpeed.get(round(t)) ?? 0) > p.ball_play_ms;
      if (v !== null && v < p.slow_ms && !fast) { if (from === null || t - lastSlow > p.slow_gap_s) { flush(); from = t; } lastSlow = t; }
      else if (fast || (v !== null && t - lastSlow > p.slow_gap_s)) flush();
    }
    flush();
  }
  found.sort((x, y) => x.start - y.start);
  const stoppages: Stoppage[] = [];
  for (const f of found) {
    const last = stoppages[stoppages.length - 1];
    if (last && f.start <= last.end + p.slow_gap_s) { last.end = Math.max(last.end, f.end); last.exit ??= f.exit; }
    else stoppages.push({ ...f });
  }
  const stopped = (t: number) => stoppages.some(s => t >= s.start && t < s.end);

  // 3. Possession spells from confirmed control, cut by stoppages.
  type Spell = { team: Team; start: number; end: number; touches: Control[] };
  const spells: Spell[] = [];
  let current = null as Spell | null, pending: Control[] = [];
  let contestedFrom: number | null = null;
  const contested: [number, number][] = [];
  const close = (time: number) => { if (current) { current.end = time; spells.push(current); current = null; } };
  for (const c of controls) {
    if (stopped(c.time)) {
      close(stoppages.find(s => c.time >= s.start && c.time < s.end)!.start); pending = [];
      if (contestedFrom !== null) { contested.push([contestedFrom, c.time]); contestedFrom = null; }
      continue;
    }
    if (c.contested) { contestedFrom ??= c.time; continue; }
    if (contestedFrom !== null && c.team) { contested.push([contestedFrom, c.time]); contestedFrom = null; }
    if (!c.team) continue;
    if (current?.team === c.team) { current.touches.push(c); pending = []; continue; }
    pending = pending.length && pending[0].team === c.team ? [...pending, c] : [c];
    if (pending.length >= p.confirm_checks || (!current && !spells.length)) {
      close(pending[0].time);
      current = { team: c.team, start: pending[0].time, end: pending[0].time, touches: pending };
      pending = [];
    }
  }
  close(t1);
  for (const [a, b] of contested) if (b - a >= p.min_contested_s) add("contested_possession", null, a, b, null, `Both teams within ${p.reach_m} m of the ball`);

  /** The last of the team on the ball at a moment of its spell: who carried or sent it there (spec 1870). */
  const lastOn = (s: Spell, t: number) => { let on: number | null = null; for (const c of s.touches) { if (c.time > t + 1e-9) break; on = c.track ?? on; } return on; };
  const where = (q: PitchPoint) => `${Math.round(q.x)} m along, ${Math.round(q.y)} m in`;
  const touchCtx: TouchContext = { paths, ball: sorted, size, teamAt, kinds: ballKinds, picture };
  /** Checks in a row the same track has the ball, from the first (way 1) or last (way -1) touch of a spell. */
  const run = (touches: Control[], way: 1 | -1) => { const k = way > 0 ? 0 : touches.length - 1, track = touches[k]?.track; let n = 0; for (let j = k; j >= 0 && j < touches.length && touches[j].track === track; j += way) n++; return n; };
  const carriersOf = (touches: Control[]) => new Set(touches.map(c => c.track).filter(t => t !== null)).size;
  const wonPlay = (t: number, won: Control[], lostTouches: Control[]) => {
    const since = stoppages.filter(x => x.end <= t + 1e-9).pop(), until = stoppages.find(x => x.start >= t - 1e-9);
    return [activity(t) ?? -1, since ? Math.min(10, t - since.end) : 10, until ? Math.min(10, until.start - t) : 10, Math.min(carriersOf(won), 10), Math.min(carriersOf(lostTouches), 10)];
  };
  /** Spec 2610: a tackle when the ball went from one to the other at close quarters; an interception when the loser played it
   *  at least a pass away (pass_min_m) and stood at least tackle_m from whoever took it. */
  const wonHow = (lost: Control | null, won: Control | null): TagDetail => {
    if (lost?.track == null || won?.track == null) return {};
    const from = ballAt.get(round(lost.time)), to = ballAt.get(round(won.time));
    const loser = pointAt(paths.get(lost.track) ?? [], won.time, SEEN_S), winner = pointAt(paths.get(won.track) ?? [], won.time, SEEN_S);
    const travelled = from && to ? Math.hypot(to.x - from.x, to.y - from.y) : 0, apart = loser && winner ? Math.hypot(winner.x - loser.x, winner.y - loser.y) : 0;
    return { how: travelled >= p.pass_min_m && apart >= p.tackle_m ? "interception" : "tackle", from_track_id: lost.track };
  };
  for (const [n, s] of spells.entries()) {
    // Spec 1870: the ball won, when one team's touch ended the other's spell and both had it properly (no restart between).
    const lost = spells[n - 1];
    if (lost && lost.team !== s.team && s.start - lost.end < p.step_s) {
      const ruleOk = lost.end - lost.start >= p.min_possession_s && s.end - s.start >= p.min_possession_s, first = s.touches[0];
      const loserTouch = [...lost.touches].reverse().find(c => c.track !== null);
      const x = first?.track != null && (wonModel || touchProbe.take)
        ? wonFeatures(touchCtx, s.team, { time: s.start, track: first.track }, loserTouch ? { time: loserTouch.time, track: loserTouch.track! } : null, lost.end - lost.start, s.end - s.start, ruleOk, [run(s.touches, 1), run(lost.touches, -1)], wonPlay(s.start, s.touches, lost.touches)) : [];
      if (touchProbe.take && x.length) touchProbe.take({ kind: "ball_won", team: s.team, time_s: round(s.start), end_s: round(s.start), track_id: first!.track!, other_track_id: loserTouch?.track ?? null, kept: ruleOk, why: ruleOk ? "kept" : "short", x });
      if (ruleOk && (!wonModel || (x.length && judgedTouch(wonModel, WON_FEATURES, x))))
        add("ball_won", s.team, s.start, s.start, first?.track ?? null, "First touch that took the ball from the other team", wonHow(loserTouch ?? null, first ?? null));
    }
    // Spec 1270: a spell runs until the other team takes control or the ball goes dead (a stoppage
    // closes it at its start), and every one counts towards possession %, however short.
    const end = s.end;
    // Who is on the ball as it moves between team-mates: one entry each time that changes.
    const carriers: Carrier[] = [];
    for (const c of s.touches) if (c.track !== null && carriers[carriers.length - 1]?.track_id !== c.track) carriers.push({ time_s: round(c.time), track_id: c.track });
    add("possession", s.team, s.start, end, s.touches[0]?.track ?? null, `Player within ${p.reach_m} m of the ball until the other team takes it`, carriers.length ? { carriers } : undefined);
    if (s.end - s.start < p.min_possession_s) continue;
    // Entries: the third it starts in, then each third further forward the ball holds.
    const first = ballAt.get(s.start);
    if (!first) continue;
    let reached = third(s.team, first.x), boxed = inBox(s.team, first);
    add((["defensive_third_entry", "midfield_third_entry", "attacking_third_entry"] as const)[reached], s.team, s.start, s.start, s.touches[0]?.track ?? null, `Possession starts ${where(first)}`, thirdZone(s.team, reached));
    let since: number | null = null, candidate = reached;
    for (let t = s.start; t <= end + 1e-9; t = round(t + p.step_s)) {
      const q = ballAt.get(round(t));
      if (!q) continue;
      if (!boxed && inBox(s.team, q)) { boxed = true; add("penalty_area_entry", s.team, t, t, lastOn(s, t), `Ball into the box at ${where(q)}`, boxZone(s.team, t)); }
      const now = third(s.team, q.x);
      if (now > reached) {
        if (since === null || now !== candidate) { since = t; candidate = now; }
        if (t - since >= p.entry_hold_s) {
          for (let k = reached + 1; k <= candidate; k++) add((["defensive_third_entry", "midfield_third_entry", "attacking_third_entry"] as const)[k], s.team, since, since, lastOn(s, since), `Ball carried to ${where(q)}`, thirdZone(s.team, k));
          reached = candidate; since = null;
        }
      } else since = null;
    }
  }

  // 4. Passes and crosses: the ball between two players of one team, inside one spell.
  /** Spec 1530: the ball went from one track to another, but nobody passed it. */
  const notAPass = (touches: Control[], i: number, dist: number): boolean => {
    const a = touches[i - 1], b = touches[i], passer = paths.get(a.track!) ?? [], receiver = paths.get(b.track!) ?? [];
    const left = pointAt(passer, b.time, SEEN_S), there = pointAt(receiver, b.time);
    const apart = left && there ? Math.hypot(left.x - there.x, left.y - there.y) : null;
    // A passer still seen a pass away from the receiver is somebody else, however late the receiver was picked up.
    if (!pointAt(receiver, a.time, SEEN_S) && dist / (b.time - a.time) < p.same_player_ms && (apart === null || apart < p.pass_min_m)) return true;
    return apart !== null && apart < p.tackle_m;
  };
  for (const s of spells) for (let i = 1; i < s.touches.length; i++) {
    const a = s.touches[i - 1], b = s.touches[i];
    if (a.track === null || b.track === null || a.track === b.track || b.time - a.time > p.pass_max_s) continue;
    const from = ballAt.get(a.time), to = ballAt.get(b.time);
    if (!from || !to) continue;
    // Pass length is passer to receiver; the ball is only seen near each of them.
    const passer = pointAt(paths.get(a.track) ?? [], a.time), receiver = pointAt(paths.get(b.track) ?? [], b.time);
    const dist = passer && receiver ? Math.hypot(receiver.x - passer.x, receiver.y - passer.y) : Math.hypot(to.x - from.x, to.y - from.y);
    const why = dist < p.pass_min_m ? "short" : notAPass(s.touches, i, dist) ? "not" : "kept";
    const x = passModel || passProbe.take ? passFeatures({ paths, ball: sorted, size, team: s.team, teamAt, touches: s.touches.map(c => ({ time: c.time, track: c.track ?? -1 })), step_s: p.step_s, kinds: ballKinds, picture }, i) : [];
    if (passProbe.take) passProbe.take({ team: s.team, time_s: round(a.time), end_s: round(b.time), track_id: a.track, to_track_id: b.track, kept: why === "kept", why, x });
    if (why !== "kept") continue;
    const wide = Math.abs(from.y - w / 2) > WING * w && third(s.team, from.x) === 2 && !farWing(from);
    const detail: TagDetail = { to_track_id: b.track, metres: Math.round(dist * 10) / 10 };
    // Spec 2530: crosses have their own weights; the pass weights judge only whether the ball went from one to the other.
    if (wide && inBox(s.team, to)) {
      const cx = crossModel || touchProbe.take ? crossFeatures(touchCtx, s.team, { time: a.time, track: a.track }, b.time, from, to, b.track, run(s.touches.slice(0, i), -1), q => progress(s.team, q)) : [];
      if (touchProbe.take) touchProbe.take({ kind: "cross", team: s.team, time_s: round(a.time), end_s: round(b.time), track_id: a.track, other_track_id: b.track, kept: true, why: "met", x: cx });
      if (!crossModel || judgedTouch(crossModel, CROSS_FEATURES, cx)) add("cross", s.team, a.time, b.time, a.track, `Ball from the wing into the box, ${Math.round(dist)} m`, detail);
    }
    if (passModel && !judgedPass(passModel, x)) continue;
    add("pass", s.team, a.time, b.time, a.track, `Ball from one player to a team-mate, ${Math.round(dist)} m`, detail);
  }
  // Spec 2630: passes the picture shows from one player's feet to a team-mate's, where the pitch map has none of that
  // team's within a second and play is not restarting.
  if (linkModel && picture) {
    const live = tags.filter(t => t.type === "pass");
    const teamNow = (track: number, t: number) => { const a = teamAt(track, t); return playing(a) ? a.team : null; };
    for (const k of linkedPasses(linkModel, linkCandidates(picture, teamNow, stopped))) {
      if (atRestart(stoppages, k.time_s) || live.some(q => q.team === k.team && Math.abs(q.time_s - k.time_s) <= 1)) continue;
      const passer = pointAt(paths.get(k.track_id) ?? [], k.time_s), receiver = pointAt(paths.get(k.to_track_id) ?? [], k.end_s);
      const dist = passer && receiver ? Math.hypot(receiver.x - passer.x, receiver.y - passer.y) : null;
      add("pass", k.team, k.time_s, k.end_s, k.track_id, dist === null ? "Ball from one player to a team-mate, seen in the picture" : `Ball from one player to a team-mate, ${Math.round(dist)} m`,
        { to_track_id: k.to_track_id, ...(dist === null ? {} : { metres: Math.round(dist * 10) / 10 }) });
    }
  }

  // Spec 1870: a cross is a cross whoever gets to it. The ball leaves one of ours on the wing in the last third and is
  // seen in the box moments later, well away from whoever hit it, before any of ours is on it again.
  const isWide = (team: Team, q: PitchPoint) => Math.abs(q.y - w / 2) > WING * w && third(team, q.x) === 2 && !farWing(q);
  const crossed = tags.filter(t => t.type === "cross");
  for (const s of spells) for (let i = 0; i < s.touches.length; i++) {
    const a = s.touches[i], next = s.touches[i + 1], from = ballAt.get(a.time);
    if (a.track === null || !from || !isWide(s.team, from) || inBox(s.team, from) || (next && next.time - a.time <= p.step_s * 1.5)) continue;
    const until = Math.min(a.time + p.cross_s, next?.time ?? Infinity), path = paths.get(a.track) ?? [];
    const there = sorted.find(q => q.time_s > a.time && q.time_s <= until && inBox(s.team, q) && Math.hypot(q.x - from.x, q.y - from.y) >= p.cross_m
      && (at => !at || Math.hypot(q.x - at.x, q.y - at.y) >= p.cross_left_m)(pointAt(path, q.time_s)));
    if (!there || stopped(there.time_s) || crossed.some(t => Math.abs(t.time_s - a.time) < p.pass_max_s)) continue;
    const cx = crossModel || touchProbe.take ? crossFeatures(touchCtx, s.team, { time: a.time, track: a.track }, there.time_s, from, there, null, run(s.touches.slice(0, i + 1), -1), q => progress(s.team, q)) : [];
    if (touchProbe.take) touchProbe.take({ kind: "cross", team: s.team, time_s: round(a.time), end_s: round(there.time_s), track_id: a.track, other_track_id: null, kept: true, why: "unmet", x: cx });
    if (crossModel && !judgedTouch(crossModel, CROSS_FEATURES, cx)) continue;
    crossed.push(add("cross", s.team, a.time, there.time_s, a.track, `Ball from the wing into the box, ${Math.round(Math.hypot(there.x - from.x, there.y - from.y))} m, not met by a team-mate`));
  }

  // 5. Chances: a fast ball towards the goal the team on it attacks, ending near that goal.
  const attackedEnd = (team: Team) => (team === defendsLow ? l : 0);
  for (const s of spells) {
    const goalX = attackedEnd(s.team);
    const window = sorted.filter(q => q.time_s >= s.start && q.time_s <= s.end + 1.5);
    for (let i = 1; i < window.length; i++) {
      const a = window[i - 1], b = window[i], dt = b.time_s - a.time_s;
      if (dt <= 0 || dt > 1) continue;
      const towards = (goalX > 0 ? b.x - a.x : a.x - b.x) / dt;
      if (towards < p.shot_speed_ms || Math.abs(b.x - goalX) > p.shot_reach * l) continue;
      const shooter = [...s.touches].reverse().find(c => c.time <= a.time_s + 1e-9)?.track ?? null;
      const speed: TagDetail = { speed_ms: Math.round(towards * 10) / 10 };
      add("chance", s.team, a.time_s, b.time_s, shooter, `Ball towards goal at ${Math.round(towards)} m/s`, speed);
      // Where it crosses the goal line, if it does.
      const after = sorted.find(q => q.time_s > a.time_s && (goalX > 0 ? q.x >= l : q.x <= 0));
      if (after && after.time_s - a.time_s < 2.5) {
        const prev = sorted[sorted.indexOf(after) - 1] ?? a, f = (goalX - prev.x) / ((after.x - prev.x) || 1e-9), y = prev.y + (after.y - prev.y) * f;
        if (Math.abs(y - w / 2) <= (GOAL_WIDTH * w) / 2 + 1) add("on_target", s.team, a.time_s, after.time_s, shooter, "Ball crosses the goal line between the posts", speed);
      }
      break;
    }
  }

  // 6. Restarts: how play resumes, from where the ball rests when it is played again.
  const nearestAt = (q: PitchPoint, t: number) => {
    let best: { track: number; team: Team; d: number } | null = null;
    for (const [track, path] of paths) {
      const a = teamAt(track, t), at = pointAt(path, t);
      if (!playing(a) || !at) continue;
      const d = Math.hypot(at.x - q.x, at.y - q.y);
      if (d <= p.restart_reach_m && (!best || d < best.d)) best = { track, team: a.team, d };
    }
    return best;
  };
  for (const st of stoppages) {
    const lastTeam = spells.filter(s => s.start <= st.start).at(-1)?.team ?? null;
    add("ball_out_of_play", null, st.start, st.end, null, st.exit ? `Ball beyond the line at ${where(st.exit)}` : "Players stopped and the ball was not in play");
    // The ball where play restarts: the last sighting up to the restart, else the first just after.
    const spot = [...sorted].reverse().find(q => q.time_s <= st.end + 1e-9 && q.time_s >= st.end - p.restart_look_s) ?? sorted.find(q => q.time_s >= st.end && q.time_s <= st.end + 1) ?? null;
    const taker = spot ? nearestAt(spot, st.end) : null;
    const endLow = (q: PitchPoint) => q.x < l / 2;
    const toLine = spot ? Math.min(spot.x, l - spot.x) : Infinity, toTouch = spot ? Math.min(spot.y, w - spot.y) : Infinity;
    const exitGoalLine = !!st.exit && (st.exit.x < -p.out_margin_m || st.exit.x > l + p.out_margin_m);
    const atCorner = spot && toLine <= p.corner_m && toTouch <= p.corner_m;
    const byGoal = spot && toLine <= p.goal_area * l && Math.abs(spot.y - w / 2) <= p.goal_width * w;
    const onTouch = spot && toTouch <= p.touch_m;
    const defending = (q: PitchPoint): Team => (endLow(q) ? defendsLow : other(defendsLow));
    const at = (zone: unknown) => (zone ? taker?.track ?? null : null);
    // An outfield player holding the ball up near a touchline as play restarts: a throw from their feet.
    const thrower = exitGoalLine ? undefined : [...held].reverse().map(h => {
      const who = teamAt(h.track_id, h.time_s), feet = pointAt(paths.get(h.track_id) ?? [], h.time_s, 1);
      return h.time_s >= st.start && h.time_s <= st.end + p.restart_after_s && playing(who) && who.role !== "goalkeeper" && feet && Math.min(feet.y, w - feet.y) <= p.held_touch_m ? { ...h, team: who.team, feet } : null;
    }).find(Boolean);
    const next = spells.find(s => s.start >= st.end - 1e-9)?.team ?? null;
    const centre = spot && Math.hypot(spot.x - l / 2, spot.y - w / 2) <= p.centre_m;
    if (centre && !thrower) {
      // Kick-off: the team kicking off conceded, so the stoppage began with the other team's goal.
      const kicker = taker?.team ?? next;
      const scorer = kicker ? other(kicker) : lastTeam;
      if (scorer) add("goal", scorer, st.start, st.end, null, `Play restarts from the centre spot, ${where(spot)}`);
    }
    else if (thrower) add("throw", thrower.team, st.end, st.end, thrower.track_id, `Ball held up on the touchline, ${where(thrower.feet)}`);
    else if (st.exit && !exitGoalLine) {
      // Seen going over a touchline: a throw to the team that did not touch it last.
      add("throw", lastTeam ? other(lastTeam) : taker?.team ?? null, st.end, st.end, null, `Ball out over a touchline at ${where(st.exit)}`);
    } else if (st.exit) {
      // Seen going over a goal line: that end decides, wherever the ball is next seen.
      const d = defending(st.exit), sameEnd = spot && endLow(spot) === endLow(st.exit);
      if (sameEnd && atCorner) add("corner", other(d), st.end, st.end, at(atCorner), `Ball at the corner flag, ${where(spot)}`);
      else if (sameEnd && byGoal) add("goal_kick", d, st.end, st.end, at(byGoal), `Ball by the goal, ${where(spot)}`);
      else if (lastTeam === d) add("corner", other(d), st.end, st.end, null, `Defenders touched it last over their goal line at ${where(st.exit)}`);
      else add("goal_kick", d, st.end, st.end, null, `Attackers touched it last over the goal line at ${where(st.exit)}`);
    }
    else if (atCorner) add("corner", other(defending(spot)), st.end, st.end, taker?.track ?? null, `Ball at the corner flag, ${where(spot)}`);
    else if (byGoal) add("goal_kick", defending(spot), st.end, st.end, taker?.track ?? null, `Ball by the goal, ${where(spot)}`);
    else if (onTouch) add("throw", taker?.team ?? (lastTeam ? other(lastTeam) : null), st.end, st.end, taker?.track ?? null, `Ball on the touchline, ${where(spot)}`);
    else if (spot) add("free_kick", taker?.team ?? next, st.end, st.end, taker?.track ?? null, `Play restarts from ${where(spot)}`);
    else if (next) add("free_kick", next, st.end, st.end, null, "Play restarts out of sight");
  }

  // 7. Quick throws: play barely stops, but a player holds the ball up on a touchline.
  const covered = (t: number) => stoppages.some(st => t >= st.start && t <= st.end + p.restart_after_s);
  let group: (Held & { team: Team; feet: PitchPoint })[] = [];
  const flushThrow = () => {
    const last = group[group.length - 1];
    if (last && p.quick_throw_holds > 0 && group.length >= p.quick_throw_holds && !tags.some(t => t.type === "throw" && Math.abs(t.time_s - last.time_s) < p.throw_gap_s))
      add("throw", last.team, last.time_s, last.time_s, last.track_id, `Ball held up on the touchline, ${where(last.feet)}`);
    group = [];
  };
  for (const h of [...held].sort((a, b) => a.time_s - b.time_s)) {
    if (covered(h.time_s)) continue;
    const who = teamAt(h.track_id, h.time_s), feet = pointAt(paths.get(h.track_id) ?? [], h.time_s, 1);
    if (!playing(who) || who.role === "goalkeeper" || !feet || Math.min(feet.y, w - feet.y) > p.held_touch_m) continue;
    const last = group[group.length - 1];
    if (last && (last.track_id !== h.track_id || h.time_s - last.time_s > 1.5)) flushThrow();
    group.push({ ...h, team: who.team, feet });
  }
  flushThrow();

  const seen = new Set<string>();
  return tags.filter(t => !seen.has(t.id) && (seen.add(t.id), true)).sort((a, b) => a.time_s - b.time_s || a.type.localeCompare(b.type));
}
