/**
 * The match ball on the clean video (spec 660). The worker's `detections.jsonl` lists every ball the
 * detector saw at each sample (about three a second), including spare balls by the touchline and
 * balls on other pitches. One ball path is chosen across the clip: confident sightings, smooth
 * movement, and nearer the middle of the picture, because Veo's camera follows the play.
 */
export type BallSample = { time_s: number; balls: { box: number[]; score: number }[] };
export type BallPoint = { time_s: number; x: number; y: number; r: number; /** reached across a few unseen seconds in the same spot */ held?: boolean;
  /** spec 1080: unseen, placed at the feet of the player who has it */ carried?: boolean;
  /** spec 1250: not seen by the follow-cam; the whole-pitch view saw it (x, y may be off the picture) */ whole?: boolean };

export function parseBalls(text: string): BallSample[] {
  const out: BallSample[] = [];
  for (const raw of text.split("\n")) {
    if (!raw.trim()) continue;
    try {
      const row = JSON.parse(raw) as { time_s?: unknown; detections?: unknown };
      if (typeof row.time_s !== "number" || !Array.isArray(row.detections)) continue;
      const balls = (row.detections as { kind?: unknown; box?: unknown; score?: unknown }[])
        .filter(d => d.kind === "ball" && Array.isArray(d.box) && d.box.length === 4 && (d.box as unknown[]).every(n => typeof n === "number" && Number.isFinite(n)) && typeof d.score === "number")
        .map(d => ({ box: d.box as number[], score: d.score as number }));
      out.push({ time_s: row.time_s, balls });
    } catch { /* one damaged line must not hide the ball everywhere */ }
  }
  return out.sort((a, b) => a.time_s - b.time_s);
}

const MAX_GAP_S = 1.5;   // a path may skip unseen samples up to this long
const HELD_S = 4, HELD_W = 0.03; // ...or this long when the ball is in the same spot after (held for a set piece)
const MISS = 1.0;        // cost of a sample without the ball on the path
const BREAK = 3.0;       // cost of losing the ball and picking it up somewhere else
const RESUME = 1.0;      // ...when the ball had been out of sight for longer than MAX_GAP_S (no other ball in between)
const CENTRE = 1.2;      // preference for the middle of the picture (the camera follows play)
const JUMP = 2.0;        // cost per picture width moved between sightings
const FAST = 4.0, CRUISE = 0.6; // extra cost per picture width per second above a fast shot's pace
// The detector's confidence depends on the camera: a run's typical ball sighting scored 0.65-0.89 on
// Veo windows but 0.45 on Hudl indoors (261122 Wolves), where a fixed bar dropped nearly every
// sighting. A run whose typical sighting scores below REF_SCORE has its scores raised to it (at most
// MAX_LIFT times); higher-scoring runs are left exactly as they were.
const REF_SCORE = 0.65, MAX_LIFT = 1.6;

const SPARE_S = 6, SPARE_SEEN = 15, SPARE_PX = 12, SPARE_LOOK_S = 15;

/**
 * Balls resting in one spot for many seconds are spares by the bags or beyond a fence; a match ball
 * waiting for a free kick or goal kick rests only a few seconds. (On the RCW run: spares 10-11 s,
 * 24-34 sightings; a free kick 4-5 s.)
 */
/** Picture point (normalised) at time t to a camera-steadied point: [camera shot, x, y]. */
export type ToPitch = (t: number, x: number, y: number) => [number, number, number] | null;

function withoutSpares(samples: BallSample[], width: number, height: number, toPitch?: ToPitch): BallSample[] {
  // With camera motion, "resting" is judged on the ground, not in the picture: Veo pans while a
  // spare ball lies still by the bags.
  const place = (t: number, box: number[]): [number, number, number] | null => {
    const x = (box[0] + box[2]) / 2 / width, y = (box[1] + box[3]) / 2 / height;
    return toPitch ? toPitch(t, x, y) : [0, x, y];
  };
  const all = samples.flatMap(s => s.balls.map(b => ({ t: s.time_s, p: place(s.time_s, b.box) })));
  const tol = SPARE_PX / width;
  const spare = (t: number, box: number[]) => {
    const p = place(t, box);
    if (!p) return false;
    let first = Infinity, last = -Infinity, seen = 0;
    for (const b of all) if (b.p && b.p[0] === p[0] && Math.abs(b.t - t) <= SPARE_LOOK_S && Math.abs(b.p[1] - p[1]) <= tol && Math.abs(b.p[2] - p[2]) * height / width <= tol) { seen++; first = Math.min(first, b.t); last = Math.max(last, b.t); }
    return seen >= SPARE_SEEN && last - first >= SPARE_S;
  };
  return samples.map(s => ({ ...s, balls: s.balls.filter(b => !spare(s.time_s, b.box)) }));
}

export function trackBall(input: BallSample[], width: number, height: number, toPitch?: ToPitch): BallPoint[] {
  // A ball cut off at the left or right edge is a spare by the touchline; Veo keeps play inside the frame.
  const samples = withoutSpares(input, width, height, toPitch).map(s => ({ ...s, balls: s.balls.filter(b => b.box[0] > 2 && b.box[2] < width - 2) }));
  type Node = { i: number; time_s: number; x: number; y: number; r: number; cost: number; best: number; back: number; held: boolean };
  const nodes: Node[] = [];
  const firstOf: number[] = [];
  const scores = samples.flatMap(s => s.balls.map(b => b.score)).sort((a, b) => a - b);
  const lift = scores.length ? Math.min(MAX_LIFT, Math.max(1, REF_SCORE / scores[scores.length >> 1])) : 1;
  samples.forEach((sample, i) => {
    firstOf.push(nodes.length);
    for (const { box, score } of sample.balls) {
      const x = (box[0] + box[2]) / 2 / width, y = (box[1] + box[3]) / 2 / height;
      nodes.push({ i, time_s: sample.time_s, x, y, r: Math.abs(box[2] - box[0]) / 2 / width, cost: -Math.log(Math.min(1, Math.max(score * lift, 1e-3))) + CENTRE * Math.abs(x - 0.5) - MISS, best: 0, back: -1, held: false });
    }
  });
  firstOf.push(nodes.length);
  // Held for a set piece: the same spot in the picture and, where the camera model is sound, on the
  // ground too (a keeper walking with the ball while the camera pans stays in the same picture spot).
  const sound = (p: [number, number, number] | null) => !!p && p[1] > -0.5 && p[1] < 1.5 && p[2] > -0.5 && p[2] < 1.5;
  const stayed = (a: Node, b: Node, dist: number) => {
    if (dist > HELD_W) return false;
    const pa = toPitch?.(a.time_s, a.x, a.y) ?? null, pb = toPitch?.(b.time_s, b.x, b.y) ?? null;
    return !sound(pa) || !sound(pb) || pa![0] !== pb![0] || Math.hypot(pb![1] - pa![1], pb![2] - pa![2]) <= HELD_W;
  };
  // Best path ending at each sighting; a path may also start fresh after the best earlier ending. A
  // fresh start is cheap after a real gap (the ball was out of sight, then seen again: indoors with
  // three checks a second most stretches are a few sightings long), dear while another ball was on the
  // path moments before (that is switching balls).
  let bestEnded = 0, bestEndedNode = -1, scan = 0, bestBefore = 0, bestBeforeNode = -1, scanBefore = 0;
  for (let n = 0; n < nodes.length; n++) {
    const node = nodes[n];
    while (scan < firstOf[node.i]) { if (nodes[scan].best < bestEnded) { bestEnded = nodes[scan].best; bestEndedNode = scan; } scan++; }
    while (scanBefore < firstOf[node.i] && node.time_s - nodes[scanBefore].time_s > MAX_GAP_S) { if (nodes[scanBefore].best < bestBefore) { bestBefore = nodes[scanBefore].best; bestBeforeNode = scanBefore; } scanBefore++; }
    node.best = node.cost + BREAK + bestEnded; node.back = bestEndedNode;
    if (bestBeforeNode >= 0 && node.cost + RESUME + bestBefore < node.best) { node.best = node.cost + RESUME + bestBefore; node.back = bestBeforeNode; }
    if (bestEndedNode < 0) node.best = node.cost; // the first sighting needs no break
    for (let p = firstOf[node.i] - 1; p >= 0 && node.time_s - nodes[p].time_s <= HELD_S; p--) {
      const prev = nodes[p], gap = node.time_s - prev.time_s;
      if (gap <= 0) continue;
      const dist = Math.hypot(node.x - prev.x, (node.y - prev.y) * height / width);
      const held = gap > MAX_GAP_S;
      if (held && !stayed(prev, node, dist)) continue;
      const total = prev.best + JUMP * dist + FAST * Math.max(0, dist / gap - CRUISE) + node.cost;
      if (total < node.best) { node.best = total; node.back = p; node.held = held; }
    }
  }
  let end = -1, lowest = 0;
  nodes.forEach((node, n) => { if (node.best < lowest) { lowest = node.best; end = n; } });
  const path: BallPoint[] = [];
  for (let n = end; n >= 0; n = nodes[n].back) path.push({ time_s: nodes[n].time_s, x: nodes[n].x, y: nodes[n].y, r: nodes[n].r, ...(nodes[n].held ? { held: true } : {}) });
  return withoutStrays(path.reverse(), samples, width, height);
}

const NEAR_S = 0.3, NEAR_W = 0.04, PACE = 1.0, SUPPORT = 1, DENSE_S = 0.2;

/**
 * Checked about ten times a second (whole-clip refinement), the match ball is detected again in
 * the frames either side, close by (allowing a picture width a second of travel). A sighting with
 * no such neighbour is a stray detection (grass, a sock) that would otherwise carry the ring
 * across a gap (RCW vs CG 0:14).
 * Three checks a second keeps single sightings.
 */
function withoutStrays(path: BallPoint[], samples: BallSample[], width: number, height: number): BallPoint[] {
  const steps = samples.slice(1).map((s, i) => s.time_s - samples[i].time_s).sort((a, b) => a - b);
  if (!steps.length || steps[steps.length >> 1] > DENSE_S) return path;
  return path.filter(p => {
    let near = 0;
    for (const s of samples) {
      if (s.time_s === p.time_s || Math.abs(s.time_s - p.time_s) > NEAR_S) continue;
      if (s.balls.some(({ box }) => Math.hypot((box[0] + box[2]) / 2 / width - p.x, ((box[1] + box[3]) / 2 / height - p.y) * height / width) <= NEAR_W + PACE * Math.abs(s.time_s - p.time_s))) near++;
    }
    return near >= SUPPORT;
  });
}

const GLIDE_S = 1.5, HOLD_S = 0.2;

/** Ball position at the playhead: interpolated between close sightings (or across a few seconds when
 * it is in the same spot after, held for a set piece), otherwise nothing. */
export function ballAt(path: BallPoint[], at: number): BallPoint | null {
  let lo = 0, hi = path.length - 1, found = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (path[mid].time_s <= at) { found = mid; lo = mid + 1; } else hi = mid - 1; }
  const a = path[found], b = path[found + 1];
  if (a && b && (b.time_s - a.time_s <= GLIDE_S || b.held)) {
    const f = (at - a.time_s) / (b.time_s - a.time_s);
    return { time_s: at, x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, r: a.r + (b.r - a.r) * f };
  }
  if (a && at - a.time_s <= HOLD_S) return a;
  if (b && b.time_s - at <= HOLD_S) return b;
  return null;
}

/** Balls kept by whole-clip refinement (about ten checks a second), as samples in pixels. */
export function denseBalls(dense: { balls?: { time_s: number; image_box: number[]; score: number }[] }, width: number, height: number): BallSample[] {
  const byTime = new Map<number, BallSample>();
  for (const b of dense.balls ?? []) {
    if (b.image_box?.length !== 4 || !b.image_box.every(Number.isFinite)) continue;
    const sample = byTime.get(b.time_s) ?? { time_s: b.time_s, balls: [] };
    sample.balls.push({ box: [b.image_box[0] * width, b.image_box[1] * height, b.image_box[2] * width, b.image_box[3] * height], score: b.score });
    byTime.set(b.time_s, sample);
  }
  return [...byTime.values()].sort((a, b) => a.time_s - b.time_s);
}
