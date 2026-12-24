/**
 * App spec 1250: the ball from both Veo views.
 *
 * A whole-pitch Veo run finds balls twice: the follow-cam's ball chains (spec 940) and the
 * whole-pitch view's ball sightings (pitch_tracks.json, kind "ball", in Veo's pitch metres, about
 * three a second). Veo's calibration puts both views on the same pitch with nothing fitted, so a
 * follow-cam sighting can be checked against the whole pitch at the same moment:
 *
 * - seen in both views: the two views' false balls are different things (a head or a badge in the
 *   close-up, a cone or a far speck in the wide view), so a ball both see at one spot is the ball.
 *   Measured on 24 whole-pitch windows (spec 1250 step 0): the chains the Lab chose had a
 *   whole-pitch ball within 3 m at 59% of their sightings, the others at 11%; of the chains it left
 *   out that both views saw, 22 or more of 24 looked at were the match ball (short or slow stretches
 *   the movement rules could not prove).
 * - a spare: the whole pitch sees every spot for the whole window, so a ball lying at one spot for
 *   most of a minute is known as a spare even while the follow-cam looks elsewhere.
 * - a gap: where the follow-cam has no ball, a whole-pitch ball that one ball could reach from the
 *   last sighting before and the next one after is the ball (held-out stretches: right within 3 m
 *   at 92%, against 67% for a straight line between the ends).
 *
 * What the two views cannot give is height: the follow-cam is a crop of the same camera, so a ball
 * in the air is "beyond where it is" in both.
 */
import { ballAt, type BallPoint } from "./ball";
import type { PitchTracks, VeoGeometry } from "./veoPitch";

/** A whole-pitch ball sighting: pitch metres, view pixels, whether it lies on a spare's spot, and
 * whether it is on a painted mark (see MARK_M): a mark proves nothing either way. */
export type WholeBall = { t: number; x: number; y: number; vx: number; vy: number; spare: boolean; mark: boolean;
  /** Its whole-pitch track travels MOVE_M or more within MOVE_S either side: a ball in play. */ moving: boolean };
/** The whole pitch's balls by sample step (`steps[i]` is at i / sfps seconds). */
export type WholeBalls = { sfps: number; steps: WholeBall[][] };
/** For a follow-cam sighting (time, picture fractions of its ground point): seen in both views,
 * on a spare's spot, neither, or null where the whole pitch has no sample then. */
export type WholeCheck = (time_s: number, x: number, y: number) => "both" | "spare" | "none" | null;
/** A whole-pitch ball the path takes in a follow-cam gap: pitch metres, view pixels, and where it
 * is in the follow-cam picture then (fractions; outside 0..1 when the follow-cam is looking away). */
export type WholeSighting = { time_s: number; x_m: number; y_m: number; view_x: number; view_y: number; u: number; v: number; inFrame: boolean };

/** Same ball in both views: within this many metres (step 0: median 1.3 m apart, 75% within 2.5 m). */
export const AGREE_M = 3.0;
/** One ball between two sightings: no faster than this (m/s), plus SLACK_M for where each was placed. */
const VMAX = 20, SLACK_M = 3.0;
/** No follow-cam ball within this long of a moment: a gap, not a short miss between sightings. */
const GAP_S = 0.5;
/** A ball this far off the pitch is not taken into a gap (a ball out of play has no path to keep). */
const ON_PITCH_M = 1.0;
/** A painted mark read as a ball now and then: the same spot (within MARK_M) at MARK_VISITS or more
 * separate moments (MARK_GAP_S apart). Cropredy 012b0233: a centre-circle mark at 10 moments; the
 * match ball's spots there were each seen once. The kick-off spot reads the same (the ball waits on
 * it again and again), so a mark only keeps a sighting out of gaps and out of agreement; it never
 * makes a follow-cam ball a spare. */
const MARK_M = 0.3, MARK_VISITS = 3, MARK_GAP_S = 5;
/** A gap takes only a ball in play: its own whole-pitch track goes this far within this long either
 * side (1.5 m/s). Cropredy a7e69fa6: a third of the gap balls were one ball in a coach's hands by the
 * near touchline, or lying on the far end of the halfway line; a rolling ball travels 3-15 m a second. */
const MOVE_M = 3.0, MOVE_S = 1.0;

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** match_moments.static_mask (worker): true for a sighting on a spot that holds a ball in more
 * than `share` of the steps within +-halfS seconds, in `cell` metre cells with their neighbours:
 * spare balls, cones and marks, not a ball resting for a set piece. */
export function spareMask(steps: [number, number][][], sfps: number, halfS = 30, share = 0.45, cell = 1.5): boolean[][] {
  const occ = new Map<string, number[]>();
  const key = (x: number, y: number) => `${Math.round(x / cell)},${Math.round(y / cell)}`;
  steps.forEach((balls, i) => { for (const [x, y] of balls) { const k = key(x, y), list = occ.get(k) ?? []; if (list[list.length - 1] !== i) list.push(i); occ.set(k, list); } });
  const half = Math.round(halfS * sfps), need = share * (2 * half + 1);
  const lower = (a: number[], v: number) => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < v) lo = m + 1; else hi = m; } return lo; };
  return steps.map((balls, i) => balls.map(([x, y]) => {
    const kx = Math.round(x / cell), ky = Math.round(y / cell), seen = new Set<number>();
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const a = occ.get(`${kx + dx},${ky + dy}`);
      if (!a) continue;
      for (let j = lower(a, i - half); j < a.length && a[j] <= i + half; j++) seen.add(a[j]);
    }
    return seen.size > need;
  }));
}

/** A run's whole-pitch balls by step, spares marked; null when the pitch tracks hold no ball kind
 * (nothing to check against: the Lab reads the run as it always has). */
export function readWhole(p: PitchTracks): WholeBalls | null {
  const at = (name: string) => p.fields.indexOf(name);
  const [t, x, y, vx, vy] = ["t", "x_m", "y_m", "view_x", "view_y"].map(at);
  const sfps = p.sample_fps;
  if (!(sfps > 0) || !p.tracks.some(tr => tr.kind === "ball")) return null;
  let last = 0;
  for (const tr of p.tracks) for (const s of tr.samples) if (num(s[t])) last = Math.max(last, s[t] as number);
  const steps: WholeBall[][] = Array.from({ length: Math.round(last * sfps) + 1 }, () => []);
  for (const tr of p.tracks) {
    if (tr.kind !== "ball") continue;
    const own: WholeBall[] = [];
    for (const s of tr.samples) {
      if (!num(s[t]) || !num(s[x]) || !num(s[y])) continue;
      const i = Math.round((s[t] as number) * sfps);
      if (i < 0 || i >= steps.length) continue;
      const ball = { t: s[t] as number, x: s[x] as number, y: s[y] as number, vx: num(s[vx]) ? s[vx] as number : NaN, vy: num(s[vy]) ? s[vy] as number : NaN, spare: false, mark: false, moving: false };
      steps[i].push(ball);
      own.push(ball);
    }
    // How far the track spreads within MOVE_S either side of each sighting (samples are in time order).
    own.sort((a, b) => a.t - b.t);
    for (let k = 0, lo = 0, hi = 0; k < own.length; k++) {
      while (own[k].t - own[lo].t > MOVE_S + 1e-6) lo++;
      while (hi + 1 < own.length && own[hi + 1].t - own[k].t <= MOVE_S + 1e-6) hi++;
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let j = lo; j <= hi; j++) { x0 = Math.min(x0, own[j].x); x1 = Math.max(x1, own[j].x); y0 = Math.min(y0, own[j].y); y1 = Math.max(y1, own[j].y); }
      own[k].moving = Math.hypot(x1 - x0, y1 - y0) >= MOVE_M;
    }
  }
  const mask = spareMask(steps.map(b => b.map(s => [s.x, s.y] as [number, number])), sfps);
  const marks = markMap(steps);
  steps.forEach((b, i) => b.forEach((s, k) => { s.mark = marks.has(s); s.spare = mask[i][k] && !s.mark; }));
  return { sfps, steps };
}

/** Every sighting on a painted mark (see MARK_M), found through a grid of MARK_M cells. */
function markMap(steps: WholeBall[][]): Set<WholeBall> {
  const cells = new Map<string, WholeBall[]>(), key = (x: number, y: number) => `${x},${y}`;
  const all = steps.flat();
  for (const s of all) { const k = key(Math.floor(s.x / MARK_M), Math.floor(s.y / MARK_M)); cells.set(k, [...(cells.get(k) ?? []), s]); }
  const out = new Set<WholeBall>();
  for (const s of all) {
    const cx = Math.floor(s.x / MARK_M), cy = Math.floor(s.y / MARK_M), times: number[] = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const o of cells.get(key(cx + dx, cy + dy)) ?? []) if (Math.hypot(o.x - s.x, o.y - s.y) <= MARK_M) times.push(o.t);
    times.sort((p, q) => p - q);
    let visits = 0;
    times.forEach((t, i) => { if (i === 0 || t - times[i - 1] > MARK_GAP_S) visits++; });
    if (visits >= MARK_VISITS) out.add(s);
  }
  return out;
}

function homography(g: VeoGeometry, t: number): number[] {
  return g.follow.ground[Math.min(g.follow.ground.length - 1, Math.max(0, Math.round(t * g.fps)))];
}
export function invert(h: number[]): number[] | null {
  const [a, b, c, d, e, f, g, i, k] = h;
  const A = e * k - f * i, B = -(d * k - f * g), C = d * i - e * g, det = a * A + b * B + c * C;
  if (!Number.isFinite(det) || Math.abs(det) < 1e-15) return null;
  return [A / det, -(b * k - c * i) / det, (b * f - c * e) / det, B / det, (a * k - c * g) / det, -(a * f - c * d) / det, C / det, -(a * i - b * g) / det, (a * e - b * d) / det];
}
/** Follow-cam picture fractions to Veo's pitch metres at a moment, by that frame's homography. */
export function toPitch(g: VeoGeometry): (t: number, u: number, v: number) => [number, number] | null {
  const cache = new Map<number, number[] | null>();
  return (t, u, v) => {
    const frame = Math.min(g.follow.ground.length - 1, Math.max(0, Math.round(t * g.fps)));
    if (!cache.has(frame)) cache.set(frame, invert(g.follow.ground[frame]));
    const m = cache.get(frame);
    if (!m) return null;
    const w = m[6] * u + m[7] * v + m[8];
    if (!(Math.abs(w) > 1e-12)) return null;
    const p: [number, number] = [(m[0] * u + m[1] * v + m[2]) / w, (m[3] * u + m[4] * v + m[5]) / w];
    return p.every(Number.isFinite) ? p : null;
  };
}
/** Veo's pitch metres to follow-cam picture fractions at a moment; `front` false behind the camera. */
function toFollow(g: VeoGeometry, t: number, x: number, y: number): { u: number; v: number; front: boolean } {
  const h = homography(g, t), w = h[6] * x + h[7] * y + h[8];
  return { u: (h[0] * x + h[1] * y + h[2]) / w, v: (h[3] * x + h[4] * y + h[5]) / w, front: w > 0 };
}

/** The whole-pitch step a moment falls in, or null outside the run's samples. */
function stepAt(whole: WholeBalls, t: number): number | null {
  const i = Math.round(t * whole.sfps);
  return i >= 0 && i < whole.steps.length && Math.abs(i / whole.sfps - t) <= 0.5 / whole.sfps + 1e-6 ? i : null;
}

/** The check the chain reader uses on a whole-pitch run (see `WholeCheck`). */
export function wholeCheck(g: VeoGeometry, whole: WholeBalls): WholeCheck {
  const place = toPitch(g);
  return (t, u, v) => {
    const i = stepAt(whole, t);
    if (i === null) return null;
    const p = place(t, u, v);
    if (!p) return "none";
    let spare = false;
    for (const b of whole.steps[i]) {
      if (b.mark || Math.hypot(b.x - p[0], b.y - p[1]) > AGREE_M) continue;
      if (!b.spare) return "both";
      spare = true;
    }
    return spare ? "spare" : "none";
  };
}

/** Whole-pitch balls the path takes where the follow-cam has no ball: in each gap between two
 * follow-cam sightings, at each whole-pitch step, the ball one ball could reach from the sighting
 * before (the gap's start or the last one taken) and from the gap's end that lies nearest the
 * straight way between the ends. Spares and balls off the pitch are left out;
 * before the first sighting and after the last there is no end to judge by, so nothing is added. */
export function wholeSightings(path: BallPoint[], g: VeoGeometry, whole: WholeBalls): WholeSighting[] {
  const place = toPitch(g), L = g.pitch.length_m, W = g.pitch.width_m;
  // Placed on the follow-cam by the run's steady disagreement between the two views (viewBias).
  const [bx, by] = viewBias(path, g, whole);
  // A ball the Lab only carries at a player's feet or holds over (spec 1080) is a guess: still a gap.
  const ends = path.filter(b => !b.carried && !b.held).map(b => ({ t: b.time_s, p: place(b.time_s, b.x, b.y + b.r) })).filter((e): e is { t: number; p: [number, number] } => !!e.p);
  const out: WholeSighting[] = [];
  for (let k = 1; k < ends.length; k++) {
    const a = ends[k - 1], b = ends[k];
    if (b.t - a.t <= 2 * GAP_S) continue;
    const first = Math.ceil((a.t + GAP_S) * whole.sfps - 1e-9), last = Math.floor((b.t - GAP_S) * whole.sfps + 1e-9);
    // One ball through the gap: each sighting reachable from the last one taken, not only from the ends.
    let prev = a;
    for (let i = Math.max(0, first); i <= Math.min(last, whole.steps.length - 1); i++) {
      const t = i / whole.sfps, f = (t - a.t) / (b.t - a.t);
      const lx = a.p[0] + f * (b.p[0] - a.p[0]), ly = a.p[1] + f * (b.p[1] - a.p[1]);
      let best: WholeBall | null = null, bd = Infinity;
      for (const c of whole.steps[i]) {
        if (c.spare || c.mark || !c.moving || c.x < -ON_PITCH_M || c.x > L + ON_PITCH_M || c.y < -ON_PITCH_M || c.y > W + ON_PITCH_M) continue;
        if (Math.hypot(c.x - prev.p[0], c.y - prev.p[1]) > VMAX * (c.t - prev.t) + SLACK_M) continue;
        if (Math.hypot(b.p[0] - c.x, b.p[1] - c.y) > VMAX * (b.t - t) + SLACK_M) continue;
        const d = Math.hypot(c.x - lx, c.y - ly);
        if (d < bd) { best = c; bd = d; }
      }
      if (!best) continue;
      prev = { t: best.t, p: [best.x, best.y] };
      const { u, v, front } = toFollow(g, best.t, best.x + bx, best.y + by);
      out.push({ time_s: best.t, x_m: best.x, y_m: best.y, view_x: best.vx, view_y: best.vy, u, v, inFrame: front && u >= 0 && u <= 1 && v >= 0 && v <= 1 });
    }
  }
  return out;
}

/** The whole-pitch sighting at a moment: the nearest within one sample step, else null. */
export function wholeAt(sightings: WholeSighting[], now: number, sfps: number): WholeSighting | null {
  let best: WholeSighting | null = null;
  for (const s of sightings) if (Math.abs(s.time_s - now) <= 1 / sfps && (!best || Math.abs(s.time_s - now) < Math.abs(best.time_s - now))) best = s;
  return best;
}

/** Veo's pitch metres to whole-pitch view pixels (veo_view.world_to_view: equal steps of direction
 * round Veo's camera and of angle below level); null without Veo's camera in the geometry. */
export function viewPoint(g: VeoGeometry): ((x: number, y: number) => [number, number] | null) | null {
  const c = g.view.camera_m, { theta0, phi0, focal } = g.view;
  if (g.view.projection !== "equirectangular" || !Array.isArray(c) || c.length !== 3 || !c.every(num) || !num(theta0) || !num(phi0) || !num(focal) || !(focal > 0)) return null;
  const L = g.pitch.length_m, W = g.pitch.width_m, span = g.view.width / focal;
  return (x, y) => {
    const dx = x - L / 2 - c[0], dy = -c[1], dz = y - W / 2 - c[2];
    let theta = Math.atan2(dx, dz);
    theta += Math.round((theta0 + span / 2 - theta) / (2 * Math.PI)) * 2 * Math.PI;
    const phi = Math.atan2(dy, Math.hypot(dx, dz));
    const p: [number, number] = [(theta - theta0) * focal, (phi - phi0) * focal];
    return p.every(Number.isFinite) ? p : null;
  };
}

/** Veo's follow-cam ground and its whole-pitch camera disagree by a steady amount on a run (Cropredy
 * a7e69fa6, 42d55088, 012b0233: 0.9-1.0 m across the pitch, none along it, best at no time shift).
 * The median follow-cam minus whole-pitch ball, in metres, over the moments both see the ball
 * (within AGREE_M), from BIAS_MIN such moments; else none. */
const BIAS_MIN = 8;
function viewBias(path: BallPoint[], g: VeoGeometry, whole: WholeBalls): [number, number] {
  const place = toPitch(g), dx: number[] = [], dy: number[] = [];
  for (const b of seenOnly(path)) {
    const k = Math.round(b.time_s * whole.sfps);
    if (Math.abs(b.time_s - k / whole.sfps) > 0.5 / g.fps + 1e-6) continue;
    const p = place(b.time_s, b.x, b.y + b.r);
    if (!p) continue;
    let best: WholeBall | null = null, bd = AGREE_M;
    for (const c of whole.steps[k] ?? []) {
      if (c.spare || c.mark) continue;
      const d = Math.hypot(c.x - p[0], c.y - p[1]);
      if (d < bd) { bd = d; best = c; }
    }
    if (best) { dx.push(p[0] - best.x); dy.push(p[1] - best.y); }
  }
  if (dx.length < BIAS_MIN) return [0, 0];
  const mid = (v: number[]) => { const s = [...v].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  return [mid(dx), mid(dy)];
}

/** The ball to draw on the whole-pitch view at a moment (view pixels): the follow-cam ball through
 * Veo's geometry where the follow-cam has it, else the whole-pitch sighting in its gap (`whole`).
 * Null without Veo's camera in the geometry. A ball in the air is drawn where it meets the ground
 * behind it, as on the 2D pitch. */
export function viewBall(path: BallPoint[], whole: { sightings: WholeSighting[]; sfps: number } | null, g: VeoGeometry, balls?: WholeBalls | null): ((now: number) => { x: number; y: number; whole: boolean } | null) | null {
  const toView = viewPoint(g), place = toPitch(g);
  if (!toView) return null;
  const [bx, by] = balls ? viewBias(path, g, balls) : [0, 0];
  const draw = (b: BallPoint | null, now: number) => { const p = b ? place(now, b.x, b.y + b.r) : null; const v = p ? toView(p[0] - bx, p[1] - by) : null; return v ? { x: v[0], y: v[1], whole: false } : null; };
  return now => {
    const s = wholeNow(path, whole, now);
    const v = s ? toView(s.x_m, s.y_m) : null;
    return v ? { x: v[0], y: v[1], whole: true } : draw(ballAt(path, now), now);
  };
}

/** Seen first, then the whole pitch, then a guess: a carried or held-over ball (spec 1080) gives way
 * to a whole-pitch sighting within one sample step of it. */
function seenOnly(path: BallPoint[]): BallPoint[] { return path.filter(b => !b.carried && !b.held); }

/** A follow-cam sighting this close to a moment is the ball then (ball.ts HOLD_S); further from one,
 * the Lab's ball is a glide between sightings or a carry: guesses a whole-pitch sighting beats. */
const SEEN_S = 0.2;
function seenNear(seen: BallPoint[], now: number): boolean {
  let lo = 0, hi = seen.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (seen[m].time_s < now) lo = m + 1; else hi = m; }
  return [seen[lo - 1], seen[lo]].some(b => b && Math.abs(b.time_s - now) <= SEEN_S);
}

/** The whole-pitch sighting to draw at a moment: one within a sample step, where the follow-cam saw
 * no ball within SEEN_S; else null. */
export function wholeNow(path: BallPoint[], whole: { sightings: WholeSighting[]; sfps: number } | null | undefined, now: number): WholeSighting | null {
  if (!whole?.sightings.length) return null;
  const s = wholeAt(whole.sightings, now, whole.sfps);
  return s && !seenNear(seenOnly(path), now) ? s : null;
}

/** The follow-cam path with the whole-pitch sightings in its gaps as ball points (follow-cam picture
 * fractions, `whole` set), in time order, a carried guess giving way to a sighting: what the 2D pitch draws. Never fed to the pitch reader's
 * tags (spec 1250 open question 3: display and gaps only until judged against the tags). */
export function withWhole(path: BallPoint[], sightings: WholeSighting[]): BallPoint[] {
  if (!sightings.length) return path;
  const step = sightings.length > 1 ? Math.min(...sightings.slice(1).map((s, i) => s.time_s - sightings[i].time_s).filter(d => d > 0), 1) : 1 / 3;
  const near = (t: number) => sightings.some(s => Math.abs(s.time_s - t) <= step + 1e-6);
  return [...path.filter(b => !((b.carried || b.held) && near(b.time_s))), ...sightings.map(s => ({ time_s: s.time_s, x: s.u, y: s.v, r: 0, whole: true }))].sort((a, b) => a.time_s - b.time_s);
}
