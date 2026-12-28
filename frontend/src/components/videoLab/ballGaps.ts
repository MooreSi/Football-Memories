/**
 * Spec 1300: real sightings in the path's gaps.
 *
 * The path (ballChains.ts) is the best run of chains, and a chain must prove by itself that it is the
 * match ball: three sightings, movement, a player by it. Between two stretches of the path less proof
 * is needed, because the ball was somewhere between them: a clear sighting that one ball could have
 * reached from where the path left off, and left in time to be where the path is picked up, is that
 * ball. In a long gap a ball could have got anywhere, so there it must be seen near one of the ends
 * (waiting where play left it, or where it is played next). One ball is in play at a time: a chain that
 * was in sight while the path followed another ball is a spare.
 *
 * Judged on 335 frames read by eye (docs/todo/football-memories/1300-ball-five-steps.md): the ball was
 * seen clearly and not shown on 43, and most of those drew the "ball stays with its player" guess
 * in the wrong place instead. Then judged blind on twelve stretches of four other Veo matches: 82% of the
 * added sightings right, 7% wrong. Whole-pitch Veo runs only: on 40 Hudl runs about half were cones,
 * markers and spares, because nothing there tells a spot that shows a "ball" all match long.
 */
import type { BallChain, BallChains } from "./ballChains";

export type GapContext = {
  /** Is this a spot where a "ball" is seen again and again through the match (ballFixed.ts seenOften)? */
  often?: (time_s: number, x: number, y: number) => boolean;
  /** A picture point on the pitch in metres, and the pitch: a ball well off it is left out. */
  ground?: (time_s: number, x: number, y: number) => [number, number] | null;
  size?: { length_m: number; width_m: number };
};
type Seen = { chain: BallChain; k: number };
/** Who is by a chain's sightings, and how far it travels (ballChains.ts). */
type Company = { players: number; sideline: number; onBody: number; sampled: number; moved: number };

const GAP_S = 0.3;       // sightings further apart than this leave a gap
const CLEAR = 0.5;       // a chain seen this clearly at least once
const SLACK_W = 0.03, SPEED_W = 0.6; // reachable: this far (picture widths), and this much more each second
const LONG_S = 3, NEAR_W = 0.1;      // in a longer gap, seen within this of one end
const MEANWHILE = 2;     // on the path more often than this while the chain was in sight: the chain is another ball
const OFF_PITCH_M = 5;   // past a line by more than this...
const HIGH = 0.15;       // ...unless it is this near the top of the picture: a high ball is drawn far beyond where it is
const CHANGE = 0.5, WORTH = 0.5;     // changing chain inside a gap costs this; the gap's sightings add up to this at least
const MOVE_W = 40 / 1920, FLAT = 1.3, BODY_SHARE = 0.6, BRIEF = 8, SIZE_W = [4 / 1920, 70 / 1920], SHAPE = [0.55, 1.7];

const middle = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[s.length >> 1]; };

/** How far apart two sightings are in the picture (a fraction of its width) with the camera's movement
 * taken out: the distance between their steady places, at the picture's scale around those moments. */
export function apart(a: BallChain, i: number, b: BallChain, k: number, aspect: number): number {
  const p = a.points[i], q = b.points[k];
  return Math.hypot(p[6] - q[6], (p[7] - q[7]) * aspect) * ((a.zoom?.[i] ?? 1) + (b.zoom?.[k] ?? 1)) / 2;
}

/** Could this chain be a ball at all: clear once, a ball's size and shape, not a spectator's, not on a body, not a cone. */
function couldBeBall(chain: BallChain, r: Company, aspect: number): boolean {
  const pts = chain.points, n = pts.length;
  if (!n || Math.max(...pts.map(p => p[5])) < CLEAR) return false;
  const w = middle(pts.map(p => p[3])), shape = w / Math.max(middle(pts.map(p => p[4])) * aspect, 1e-9);
  if (w < SIZE_W[0] || w > SIZE_W[1] || shape < SHAPE[0] || shape > SHAPE[1]) return false;
  if (shape >= FLAT && r.moved < MOVE_W) return false;
  if (!r.players && r.sideline) return false;
  return !(r.onBody && (n < BRIEF ? r.onBody >= r.players + r.sideline : r.onBody >= BODY_SHARE * r.sampled));
}

/** The sightings to add to the path (in time order), each a chain and the place in it. */
export function gapSightings(doc: BallChains, path: Seen[], company: (c: BallChain) => Company, ctx: GapContext, aspect: number): Seen[] {
  const at = (s: Seen) => s.chain.points[s.k][0], far = (a: Seen, b: Seen) => apart(a.chain, a.k, b.chain, b.k, aspect);
  const reach = (a: Seen, b: Seen) => far(a, b) <= SLACK_W + SPEED_W * Math.abs(at(b) - at(a));
  const onPath = new Map<BallChain, number>(), added: Seen[] = [];
  for (const s of path) onPath.set(s.chain, (onPath.get(s.chain) ?? 0) + 1);
  // Sightings on the path while a chain was in sight: the path is in time order.
  const upTo = (t: number, after: boolean) => { let lo = 0, hi = path.length; while (lo < hi) { const m = (lo + hi) >> 1; if (at(path[m]) < t || (after && at(path[m]) === t)) lo = m + 1; else hi = m; } return lo; };
  const another = (c: BallChain) => upTo(c.points[c.points.length - 1][0], true) - upTo(c.points[0][0], false) - (onPath.get(c) ?? 0) > MEANWHILE;
  // The chain the path is on at either end of a gap is the ball already; any other must be a likely ball.
  const could = doc.chains.filter(c => c.points.length).map(chain => ({ chain, likely: !another(chain) && couldBeBall(chain, company(chain), aspect) })).filter(c => c.likely || onPath.has(c.chain));
  for (let g = 1; g < path.length; g++) {
    const a = path[g - 1], b = path[g], from = at(a), to = at(b);
    if (to - from <= GAP_S || a.chain.shot !== b.chain.shot) continue;
    const nodes: (Seen & { best: number; back: number })[] = [];
    for (const { chain, likely } of could) {
      const n = chain.points.length;
      if (chain.shot !== a.chain.shot || chain.points[n - 1][0] <= from || chain.points[0][0] >= to) continue;
      const own: Seen[] = [];
      chain.points.forEach((p, k) => { const s = { chain, k }; if (p[0] > from && p[0] < to && reach(a, s) && reach(s, b)) own.push(s); });
      if (!own.length) continue;
      if (chain !== a.chain && chain !== b.chain) {
        if (!likely) continue;
        if (to - from > LONG_S && Math.min(...own.map(s => Math.min(far(a, s), far(s, b)))) > NEAR_W) continue;
        const [t, x, y, , h] = chain.points[own[own.length >> 1].k];
        if (ctx.often?.(t, x, y)) continue;
        const on = y > HIGH && ctx.size ? ctx.ground?.(t, x, y + h / 2) : null;
        if (on && [0, 1].some(i => on[i] < -OFF_PITCH_M || on[i] > [ctx.size!.length_m, ctx.size!.width_m][i] + OFF_PITCH_M)) continue;
      }
      nodes.push(...own.map(s => ({ ...s, best: 0, back: -1 })));
    }
    // The best run of them, one ball at a time.
    nodes.sort((p, q) => at(p) - at(q));
    let end = -1;
    nodes.forEach((node, i) => {
      const score = node.chain.points[node.k][5];
      node.best = score;
      for (let k = 0; k < i; k++) {
        const prev = nodes[k], other = prev.chain !== node.chain;
        if (at(prev) >= at(node) || (other && !reach(prev, node))) continue;
        const total = prev.best + score - (other ? CHANGE : 0);
        if (total > node.best) { node.best = total; node.back = k; }
      }
      if (end < 0 || node.best > nodes[end].best) end = i;
    });
    if (end < 0 || nodes[end].best < WORTH) continue;
    const run: Seen[] = [];
    for (let i = end; i >= 0; i = nodes[i].back) run.push({ chain: nodes[i].chain, k: nodes[i].k });
    added.push(...run.reverse());
  }
  return added;
}
