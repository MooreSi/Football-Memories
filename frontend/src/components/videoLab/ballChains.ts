/**
 * The match ball from ball chains (spec 940).
 *
 * The worker looks for the ball many times a second at a low bar and links the sightings that
 * follow one another, taking the camera's own movement out: a chain is one ball seen along one
 * path (`ball_chains.json`). A single faint sighting proves nothing, but a faint sighting on the
 * path of a ball that was seen clearly is that ball, so chains find the ball where one frame alone
 * cannot.
 *
 * Which chain is the match ball is decided here, because the lab knows who is who and where the
 * pitch is: the match ball moves, players are beside it, and it is on the pitch. A ball that never
 * moves is a spare or a cone; one kicked about among sideline people, or staying beyond the far
 * touchline, is a spare however it moves. The path is the best run of chains, one ball at a time.
 */
import type { BallPoint } from "./ball";
import { apart, gapSightings, type GapContext } from "./ballGaps";
import type { WholeCheck } from "./ballWhole";

/** A point is [time_s, centre x, centre y, width, height, score, steady x, steady y]: fractions of
 * the picture; the steady place has the camera's movement since the start of the shot taken out,
 * so it is in the scale of the shot's first frame. `zoom` (one number a point; older files have
 * none) is how many times larger the picture was at that sighting than when the shot began: a
 * distance between steady places times the zoom is that distance in the picture then. */
export type BallChain = { id: number; shot: number; points: number[][]; zoom?: number[] };
export type BallChains = { version: 1; step_s: number; chains: BallChain[] };
/** Someone in the picture at a sampled moment: feet (fractions of the picture), height (fraction
 * of its height), and whether the lab has them as a sideline person. */
export type BallPerson = { x: number; y: number; h: number; sideline: boolean };
export type ChainContext = {
  width: number; height: number;
  /** The people at a moment, or null when no sample of people is that close in time. */
  peopleAt?: (time_s: number) => BallPerson[] | null;
  /** A picture point on the pitch in metres (the far touchline at y = width_m), or null. */
  ground?: (time_s: number, x: number, y: number) => [number, number] | null;
  size?: { length_m: number; width_m: number };
  /** Is a picture point outside the pitch outline at that moment (null: no outline then)? The
   * caller allows for a ball on the line. */
  offPitch?: (time_s: number, x: number, y: number) => boolean | null;
  /** Spec 1250, a whole-pitch Veo run: is a sighting (its ground point) seen on the whole pitch too? */
  whole?: WholeCheck;
  /** Spec 1300: treat a still object far from a hidden played ball as not the ball (`hideAmongPlayers`).
   * Off until judged on the owner's truth labels. */
  hide?: boolean;
  /** Spec 1300 step 4: Veo's restarts (run time, kind); see `pinRestarts`. Off until judged. */
  restarts?: { time_s: number; kind: string }[];
  /** Where the pins are measured when it is not `ground` (a whole-pitch Veo run: Veo's own geometry,
   * which the other chain rules do not use). */
  restartGround?: (time_s: number, x: number, y: number) => [number, number] | null;
  restartSize?: { length_m: number; width_m: number };
  /** Spec 1300: real sightings fill the path's gaps (ballGaps.ts). The Lab turns it on; without it, the path alone. */
  gaps?: GapContext;
};

export function isBallChains(value: unknown): value is BallChains {
  const doc = value as BallChains | null;
  return !!doc && doc.version === 1 && typeof doc.step_s === "number" && Array.isArray(doc.chains) && doc.chains.every(c =>
    typeof c?.id === "number" && typeof c.shot === "number" && Array.isArray(c.points) && c.points.every(p => Array.isArray(p) && p.length === 8 && p.every(Number.isFinite))
    && (c.zoom === undefined || (Array.isArray(c.zoom) && c.zoom.length === c.points.length && c.zoom.every(z => Number.isFinite(z) && z > 0))));
}
const MIN_POINTS = 3;
const SURE = 0.4;        // one sighting this clear makes a chain a ball
const MOVE_W = 40 / 1920, MOVE_S = 0.8; // travelled this far over the ground within this long
const REACH = 0.7;       // beside a person: within this many of their heights from their feet
const REST_S = 8;        // a match ball waits this long for a set piece; longer is a spare
// Beyond the far touchline by this much (Veo's metres) at half its sightings: a spare. The drawn
// outline is rougher (RCW vs CG: at half, it dropped 7 labelled match-ball frames), so it needs four in five.
const FAR_M = 1.5, FAR_SHARE = 0.5, OUTLINE_SHARE = 0.8;
const LINK_S = 1.5, LINK_SPEED_W = 1.3; // the same ball again after a gap: reachable at this many picture widths a second
const BODY_W = 0.25, KNEE = 0.3, BODY_S = 1.0; // on a body: within a quarter height of their middle, above the knees, for under a second
const SIDELINE_POINTS = 2;  // sightings beside sideline people, and none beside a player
const EDGE = 0.7;        // how much less a ball at the very side of the picture counts
const MIDDLE = 0.6, SIDE = 0.8, SIDE_S = 3; // a long wait counts in the middle; at the very side a rest over 3 s is a spare
const REST = 0.3, LONE = 0.5, TRAVEL = 0.6, FAR_W = 0.1; // weights: resting, nobody near, and how far it travelled
const BODY_SHARE = 0.6;  // of a chain's sightings on a body, however long it lasts
const FLAT = 1.3;        // wider for tall than this, and never moving: a disc cone
const ON_IT = 2;         // sightings beside a player that show players are on a ball
const SWITCH = 3.0;      // cost of taking up a different ball
const RESUME = 0.75;     // ...when the path had no ball for longer than LINK_S: the ball was out of sight, not swapped
const LONE_S = 4;        // nobody near a ball for longer than this: it is not this match's ball
const TOUCH_S = 0.5;     // a rest shorter than this between moves is a touch, not a rest
const HEAD = 3;          // sightings at the start of a chain that a path may join it at
const LINK = 0.3;        // cost of carrying on along the next chain of the same ball
const SHAPE = [0.55, 1.7], SIZE_W = [4 / 1920, 70 / 1920];
// Spec 1250: seen in both Veo views at half a chain's sightings or more, it is the match ball though
// it barely moves or nobody is beside it (step 0: 22+ of 24 such left-out chains were the match ball);
// resting on a whole-pitch spare's spot at half or more (and more often than seen as play), it is a spare.
const BOTH_SHARE = 0.5, BOTH = 0.5;
// Spec 1300: between two sightings of a ball being played (moving, a player by it) at most HIDE_S
// apart, the ball is hidden among players. A still object further than HIDE_FAR picture widths from
// where play was last seen and where it is seen again is not the ball there (a cone with a defender
// by it); a ball resting where play stopped (a free kick) is near one end and stays.
const HIDE_S = 6, HIDE_FAR = 0.15;
// Spec 1300 step 4: from PIN_BEFORE_S before a restart to PIN_AFTER_S after it the ball is where the
// restart is taken. A sighting that fits is worth at least PINNED (even resting with nobody by it);
// one that cannot fit is worth nothing. Metres, wide enough for Veo's geometry and youth pitches (the
// three whole matches: the waiting ball read a median 3.5 m from the centre spot and 10 m from the
// goal line at goal kicks): the centre spot within 7 m, a corner within 6 m, a goal kick within 15 m
// of a goal line and 14 m of the middle, a throw-in within 5 m of a touchline or past it (a ball held
// overhead projects beyond the line).
const PIN_BEFORE_S = 2, PIN_AFTER_S = 0.3, PINNED = 0.6;

type Node = { chain: BallChain; p: number[]; k: number; i: number; gain: number; prev: number; best: number; back: number };
/** Why a chain is or is not the match ball (for scoring runs and for tests). */
export type ChainReading = { id: number; start_s: number; end_s: number; points: number; moved: number; players: number; sideline: number; beyond: number; placed: number; onBody: number; outside: number; outlined: number; value: number | null; chosen: boolean;
  /** Spec 1250, whole-pitch runs only: sightings the whole pitch saw too, and on a spare's spot. */ both?: number; spare?: number };

const middle = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[s.length >> 1]; };

type Read = { reading: Omit<ChainReading, "chosen">; gains: number[]; /** When the ball is on the move with a player's chain: see `choose`. */ played: number[];
  /** Spec 1300: the indices of those sightings. */ playedAt?: number[];
  /** Spec 1250: seen in both Veo views (see BOTH_SHARE). */ seenBoth?: boolean };

/** Who is by the ball at a chain's sightings (`byPlayer`: at which of them a player is). */
function company(chain: BallChain, ctx: ChainContext) {
  const aspect = ctx.height / ctx.width, byPlayer = chain.points.map(() => false);
  let players = 0, sideline = 0, onBody = 0, sampled = 0;
  for (const [at, p] of chain.points.entries()) {
    const people = ctx.peopleAt?.(p[0]);
    if (people) {
      sampled++;
      let best: { d: number; sideline: boolean } | null = null;
      // On a body: inside someone's box above the knees (a badge, a head, a glove, or a ball in the hands).
      if (people.some(q => Math.abs(p[1] - q.x) <= BODY_W * q.h * aspect && p[2] < q.y - KNEE * q.h && p[2] > q.y - q.h)) onBody++;
      for (const person of people) {
        const d = Math.hypot((p[1] - person.x) / aspect, p[2] - person.y) / Math.max(person.h, 1e-9);
        if (!best || d < best.d) best = { d, sideline: person.sideline };
      }
      if (best && best.d <= REACH) { if (best.sideline) sideline++; else { players++; byPlayer[at] = true; } }
    }
  }
  return { players, sideline, onBody, sampled, byPlayer };
}

/** One chain's reading, and what each of its sightings is worth on a path (0: not the match ball there). */
function read(chain: BallChain, ctx: ChainContext): Read {
  const pts = chain.points, aspect = ctx.height / ctx.width, n = pts.length;
  const out = { id: chain.id, start_s: pts[0]?.[0] ?? 0, end_s: pts[n - 1]?.[0] ?? 0, points: n, moved: 0, players: 0, sideline: 0, beyond: 0, placed: 0, onBody: 0, outside: 0, outlined: 0, value: null as number | null };
  const none: Read = { reading: out, gains: pts.map(() => 0), played: [] };
  if (n < MIN_POINTS || Math.max(...pts.map(p => p[5])) < SURE) return none;
  // Spec 1250: what the whole pitch saw at each sighting (whole-pitch runs only).
  const whole = ctx.whole ? pts.map(p => ctx.whole!(p[0], p[1], p[2] + p[4] / 2)) : null;
  const w = middle(pts.map(p => p[3])), h = middle(pts.map(p => p[4])) * aspect;
  if (w < SIZE_W[0] || w > SIZE_W[1] || w / Math.max(h, 1e-9) < SHAPE[0] || w / Math.max(h, 1e-9) > SHAPE[1]) return none;
  // How far the ball travels around each sighting, over the ground, within MOVE_S: the distance between
  // two sightings less the largest single step between them, so one jump (a chain that hops from one
  // resting ball to another, a mislinked sighting) is not travel.
  const local = pts.map(() => 0);
  const step = pts.map((_, i) => i ? apart(chain, i, chain, i - 1, aspect) : 0);
  for (let i = 0, j = 0; i < n; i++) {
    while (pts[i][0] - pts[j][0] > MOVE_S) j++;
    let largest = 0;
    for (let k = i - 1; k >= j; k--) {
      largest = Math.max(largest, step[k + 1]);
      if (i - k < 2) continue; // one step alone cannot tell travel from a jump
      const d = apart(chain, i, chain, k, aspect) - largest;
      if (d > local[i]) local[i] = d;
      if (d > local[k]) local[k] = d;
    }
  }
  const moved = Math.max(...local);
  const { players, sideline, onBody, sampled, byPlayer } = company(chain, ctx);
  let beyond = 0, placed = 0, outside = 0, outlined = 0;
  for (const p of pts) {
    if (ctx.ground && ctx.size) {
      const g = ctx.ground(p[0], p[1], p[2] + p[4] / 2);
      if (g) { placed++; if (g[1] > ctx.size.width_m + FAR_M) beyond++; }
    }
    const off = ctx.offPitch?.(p[0], p[1], p[2] + p[4] / 2);
    if (off !== null && off !== undefined) { outlined++; if (off) outside++; }
  }
  const duration = pts[n - 1][0] - pts[0][0];
  Object.assign(out, { moved, players, sideline, beyond, placed, onBody, outside, outlined });
  const checked = whole ? whole.filter(v => v !== null).length : 0;
  const both = whole ? whole.filter(v => v === "both").length : 0, spare = whole ? whole.filter(v => v === "spare").length : 0;
  if (whole) Object.assign(out, { both, spare });
  const seenBoth = checked >= MIN_POINTS && both >= BOTH_SHARE * checked;
  out.value = -n;
  // Beyond the far touchline: a spare, unless players (and no sideline people) are on it there; the
  // far side of the pitch measure is the least exact (NL vs Boldmere 3:43, a dribble read 2 m past the line).
  if (placed >= MIN_POINTS && beyond >= FAR_SHARE * placed && !(players >= ON_IT && !sideline)) return none;
  // Outside the pitch outline and lying still: a spare. Not one that moves: a high ball is drawn beyond
  // where it is (spec 1300, 40 Hudl runs by eye: 466 sightings right, 81 wrong, no right one lost).
  if (moved < MOVE_W && outlined >= MIN_POINTS && outside >= OUTLINE_SHARE * outlined) return none;
  // Where the whole pitch sees a spare lie, a ball that never moves is that spare. Not one that moves: the
  // resting map also fills where play stays for most of a minute (step 0: chains moving among players
  // in goalmouth scrambles were lost, 850 sightings on one window).
  if (moved < MOVE_W && checked >= MIN_POINTS && spare >= BOTH_SHARE * checked && spare > both) return none;
  // Seen in both views, it is a real ball, not a badge, a head or a far speck; not yet the match ball.
  if (!seenBoth) {
    if (!players && sideline >= SIDELINE_POINTS) return none;                    // among sideline people only
    if (duration < BODY_S && onBody && onBody >= players + sideline) return none; // a moment on someone's body
    if (sampled >= MIN_POINTS && onBody >= BODY_SHARE * sampled) return none;      // rides on someone's body: a head, a badge
  }
  if (sampled && !players && (!sideline || seenBoth) && duration > LONE_S) return none; // no player near it for seconds: not this match's ball
  // Stretches: where the ball moves and where it rests. A rest shorter than a touch is part of the move.
  const moving = local.map(d => d >= MOVE_W);
  for (let i = 0; i < n;) {
    let j = i;
    while (j < n && moving[j] === moving[i]) j++;
    if (!moving[i] && i > 0 && j < n && pts[j - 1][0] - pts[i][0] < TOUCH_S) for (let k = i; k < j; k++) moving[k] = true;
    i = j;
  }
  const gains = pts.map(() => 0);
  // A ball that rests still looks round; a disc cone is flat (NL vs Boldmere: cones 1.36-1.52 wide for tall, resting balls 0.86-1.25).
  const round = w / Math.max(h, 1e-9) < FLAT || moved >= MOVE_W;
  const travel = TRAVEL + (1 - TRAVEL) * Math.min(1, moved / FAR_W), near = players || sideline ? 1 : LONE;
  for (let i = 0; i < n;) {
    let j = i;
    while (j < n && moving[j] === moving[i]) j++;
    // The camera follows play, so the match ball is rarely at the side of the picture for long.
    const off = Math.min(1, Math.abs(middle(pts.slice(i, j).map(p => p[1])) - 0.5) / 0.5), central = 1 - EDGE * off;
    const lasted = pts[j - 1][0] - pts[i][0];
    // A rest counts where a player is by the ball during it, or at the sighting either side: a
    // chain can carry on from the played ball onto a spare lying still (the sightings hop while
    // the ball is hidden), and nobody is by that.
    const attended = byPlayer.slice(Math.max(0, i - 1), j + 1).some(Boolean);
    const rate = moving[i] ? central * near * travel
      : attended && round && (lasted <= REST_S || off < MIDDLE) && !(off > SIDE && lasted > SIDE_S) ? REST * central : 0;
    for (let k = i; k < j; k++) gains[k] = Math.max(rate, seenBoth && whole![k] === "both" ? BOTH * central : 0) * (0.3 + pts[k][5]);
    i = j;
  }
  if (ctx.restarts?.length) pinRestarts(chain, ctx, gains);
  const total = gains.reduce((a, b) => a + b, 0);
  out.value = total > 0 ? total : -0.5 * n;
  const playedAt = players ? pts.map((_, k) => k).filter(k => moving[k] && gains[k] > 0) : [];
  return { reading: out, gains, played: playedAt.map(k => pts[k][0]), playedAt, seenBoth };
}

/** Does a ball at pitch point g fit a restart of this kind (null: the kind says nothing)? */
function fitsRestart(kind: string, g: [number, number], size: { length_m: number; width_m: number }): boolean | null {
  const [x, y] = g, L = size.length_m, Wm = size.width_m;
  if (kind === "kick_off") return Math.hypot(x - L / 2, y - Wm / 2) <= 7;
  if (kind === "corner") return [[0, 0], [0, Wm], [L, 0], [L, Wm]].some(([cx, cy]) => Math.hypot(x - cx, y - cy) <= 6);
  if (kind === "goal_kick") return (x <= 15 || x >= L - 15) && Math.abs(y - Wm / 2) <= 14;
  if (kind === "throw_in") return y <= 5 || y >= Wm - 5;
  return null;
}

/** Spec 1300 step 4: around each restart, a sighting where the restart is taken is the ball. */
function pinRestarts(chain: BallChain, ctx: ChainContext, gains: number[]) {
  const ground = ctx.restartGround ?? ctx.ground, size = ctx.restartGround ? ctx.restartSize : ctx.size;
  if (!ground || !size) return;
  chain.points.forEach((p, k) => {
    for (const r of ctx.restarts!) {
      if (p[0] < r.time_s - PIN_BEFORE_S || p[0] > r.time_s + PIN_AFTER_S) continue;
      const g = ground(p[0], p[1], p[2] + p[4] / 2);
      const fits = g ? fitsRestart(r.kind, g, size) : null;
      if (fits === true) gains[k] = Math.max(gains[k], PINNED * (0.3 + p[5]));
      else if (fits === false) gains[k] = 0;
    }
  });
}

/** The best run of sightings, one ball at a time. Each sighting is worth its chain's value shared
 * over the chain; staying on a chain is free, taking up the same ball again on the next chain is
 * cheap, and changing to a different ball is dear. Worked sighting by sighting, so the path can
 * leave a long chain where a better one starts instead of taking or losing chains whole. */
function choose(doc: BallChains, ctx: ChainContext): Node[] {
  const aspect = ctx.height / ctx.width;
  const nodes: Node[] = [];
  const reads = doc.chains.map(chain => read(chain, ctx));
  const played = reads.map(r => r.played).filter(times => times.length >= MIN_POINTS);
  if (ctx.hide) hideAmongPlayers(doc, reads, aspect);
  for (const [c, chain] of doc.chains.entries()) {
    const { gains, reading, seenBoth } = reads[c];
    // One ball is in play at a time. A ball that never moves while another is being played by
    // players is a spare, for as long as it lies there: spare balls beside a goal with the keeper
    // by them read like a ball waiting for a goal kick (U11 v Sheffield Wednesday 1:14 to 1:30).
    if (!seenBoth && reading.moved < MOVE_W && played.some(times => times.filter(t => t >= reading.start_s && t <= reading.end_s).length >= MIN_POINTS)) continue;
    // A stretch that is not the match ball (gain 0) breaks the chain: the next stretch starts afresh.
    let prev = -1, head = 0;
    chain.points.forEach((p, k) => {
      if (gains[k] <= 0) { prev = -1; head = 0; return; }
      nodes.push({ chain, p, k, i: head++, gain: gains[k], prev, best: 0, back: -1 });
      prev = nodes.length - 1;
    });
  }
  const order = nodes.map((_, i) => i).sort((a, b) => nodes[a].p[0] - nodes[b].p[0]);
  // The best path that ended strictly before the current moment (a change of ball), and the best
  // that ended more than LINK_S before it (the ball was out of sight and is seen again).
  let ended = 0, endedAt = -1, scan = 0, from = 0, gone = 0, goneAt = -1, scanGone = 0;
  for (let o = 0; o < order.length; o++) {
    const node = nodes[order[o]], t = node.p[0];
    while (scan < o && nodes[order[scan]].p[0] < t) { if (nodes[order[scan]].best > ended) { ended = nodes[order[scan]].best; endedAt = order[scan]; } scan++; }
    while (scanGone < o && t - nodes[order[scanGone]].p[0] > LINK_S) { if (nodes[order[scanGone]].best > gone) { gone = nodes[order[scanGone]].best; goneAt = order[scanGone]; } scanGone++; }
    while (t - nodes[order[from]].p[0] > LINK_S) from++;
    node.best = node.gain; node.back = -1;
    if (endedAt >= 0 && ended - SWITCH + node.gain > node.best) { node.best = ended - SWITCH + node.gain; node.back = endedAt; }
    if (goneAt >= 0 && node.i === 0 && gone - RESUME + node.gain > node.best) { node.best = gone - RESUME + node.gain; node.back = goneAt; }
    if (node.prev >= 0 && nodes[node.prev].best + node.gain > node.best) { node.best = nodes[node.prev].best + node.gain; node.back = node.prev; }
    // The same ball again: only onto a chain that is just starting. A chain already under way
    // while the path was elsewhere is another ball, and reaching it is a change of ball.
    if (node.i < HEAD) for (let q = from; q < o; q++) {
      const other = nodes[order[q]], gap = t - other.p[0];
      if (gap <= 0 || order[q] === node.prev || other.chain.shot !== node.chain.shot) continue;
      const d = apart(node.chain, node.k, other.chain, other.k, aspect);
      if (d > MOVE_W * 1.5 && d / gap > LINK_SPEED_W) continue;
      const total = other.best - (LINK + d) + node.gain;
      if (total > node.best) { node.best = total; node.back = order[q]; }
    }
  }
  let end = -1;
  nodes.forEach((node, i) => { if (end < 0 || node.best > nodes[end].best) end = i; });
  const path: Node[] = [];
  for (let i = end; i >= 0; i = nodes[i].back) path.push(nodes[i]);
  return path.reverse();
}

/** Spec 1300: the ball hidden among players. Every played sighting (on chains with at least
 * MIN_POINTS of them) in time order; between two that are under HIDE_S apart, a still chain's
 * sightings far from both ends are worth nothing. Ends on another shot are not compared. */
function hideAmongPlayers(doc: BallChains, reads: Read[], aspect: number) {
  const seen: { t: number; c: number; k: number }[] = [];
  reads.forEach((r, c) => { if ((r.playedAt?.length ?? 0) >= MIN_POINTS) for (const k of r.playedAt!) seen.push({ t: doc.chains[c].points[k][0], c, k }); });
  seen.sort((a, b) => a.t - b.t);
  const spans: [typeof seen[number], typeof seen[number]][] = [];
  for (let i = 1; i < seen.length; i++) if (seen[i].t - seen[i - 1].t <= HIDE_S && seen[i].t - seen[i - 1].t > doc.step_s * 2) spans.push([seen[i - 1], seen[i]]);
  if (!spans.length) return;
  reads.forEach((r, c) => {
    const chain = doc.chains[c];
    if (r.seenBoth || r.reading.moved >= MOVE_W || !r.gains.some(g => g > 0)) return;
    chain.points.forEach((p, k) => {
      if (r.gains[k] <= 0) return;
      for (const [a, b] of spans) {
        if (p[0] <= a.t || p[0] >= b.t) continue;
        const ca = doc.chains[a.c], cb = doc.chains[b.c];
        if (ca.shot !== chain.shot || cb.shot !== chain.shot) continue;
        if (apart(chain, k, ca, a.k, aspect) > HIDE_FAR && apart(chain, k, cb, b.k, aspect) > HIDE_FAR) r.gains[k] = 0;
      }
    });
  });
}

/** The match ball's path through the chains: every sighting on it, in time order. */
export function chainBall(doc: BallChains, ctx: ChainContext): BallPoint[] {
  const path: { chain: BallChain; k: number }[] = choose(doc, ctx);
  if (ctx.gaps && path.length > 1) {
    path.push(...gapSightings(doc, path, c => ({ ...company(c, ctx), moved: read(c, ctx).reading.moved }), ctx.gaps, ctx.height / ctx.width));
    path.sort((a, b) => a.chain.points[a.k][0] - b.chain.points[b.k][0]);
  }
  return path.map(({ chain, k }) => chain.points[k]).map(p => ({ time_s: p[0], x: p[1], y: p[2], r: p[3] / 2 }));
}

/** Every chain's reading and whether the path took any of it. */
export function readChains(doc: BallChains, ctx: ChainContext): ChainReading[] {
  const chosen = new Set(choose(doc, ctx).map(n => n.chain.id));
  return doc.chains.map(c => ({ ...read(c, ctx).reading, chosen: chosen.has(c.id) }));
}
