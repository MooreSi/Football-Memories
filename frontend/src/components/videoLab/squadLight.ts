import { clearOf, mean, pointsOf, type Points } from "./squadAlbum";
import type { SquadTracks } from "./squadNumbers";

/**
 * App spec 1700: what tells our players apart in this match's own light.
 *
 * Low sun and shade can change a shirt more than one player differs from the next, and then the pictures sort by
 * light instead of by player. Stretches read as one shirt number are one player in every light they were seen in, so
 * the directions they scatter in count for less. A match with too few numbers read keeps its pictures as they are.
 */

/** Clear pictures, readings, and their share that make a stretch's number known here; readings a number needs in the match. */
const CLEAR = 4, READ = 1.7, AGREED = 0.85, MATCH = 15;
/** Players and stretches this needs, and stretches of one player; how many stretches' worth of "no light at all" is assumed. */
const PLAYERS = 3, STRETCHES = 25, EACH = 3, ASSUMED = 20;

/** Values and vectors (columns) of a symmetric matrix, largest first (Jacobi). */
function eigen(m: number[][]): { values: number[]; vectors: number[][] } {
  const n = m.length, a = m.map(r => [...r]), v = m.map((_, i) => m.map((_, j) => +(i === j)));
  for (let sweep = 0; sweep < 60; sweep++) {
    let off = 0; for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) off += a[i][j] ** 2;
    if (off < 1e-16) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(a[p][q]) < 1e-14) continue;
      const turn = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = Math.sign(turn || 1) / (Math.abs(turn) + Math.sqrt(turn * turn + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - s * y; a[k][q] = s * x + c * y; }
      for (let k = 0; k < n; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - s * y; a[q][k] = s * x + c * y; }
      for (let k = 0; k < n; k++) { const x = v[k][p], y = v[k][q]; v[k][p] = c * x - s * y; v[k][q] = s * x + c * y; }
    }
  }
  const order = a.map((r, i) => [r[i], i] as const).sort((x, y) => y[0] - x[0]);
  return { values: order.map(o => o[0]), vectors: v.map(r => order.map(o => r[o[1]])) };
}
const products = (rows: Float64Array[], dims: number) => { const c = Array.from({ length: dims }, () => new Array<number>(dims).fill(0)); for (const r of rows) for (let i = 0; i < dims; i++) for (let j = 0; j < dims; j++) c[i][j] += r[i] * r[j]; return c; };

export function lightless(d: SquadTracks): Points {
  const raw = pointsOf(d.album!), D = raw.dims, total: Record<string, number> = {};
  for (const p of d.pieces) for (const [n, v] of Object.entries(p.votes)) total[n] = (total[n] ?? 0) + v;
  const players = new Map<string, Float64Array[]>(), all: Float64Array[] = [];
  for (const p of d.pieces) {
    const clear = p.keeper || !p.pics ? [] : clearOf(p); if (clear.length < CLEAR) continue;
    const at = Float64Array.from(mean(raw, clear).at), votes = Object.entries(p.votes).sort((a, b) => b[1] - a[1]); all.push(at);
    if (votes.length && total[votes[0][0]] >= MATCH && votes[0][1] >= READ && votes[0][1] >= AGREED * votes.reduce((n, x) => n + x[1], 0)) players.set(votes[0][0], [...players.get(votes[0][0]) ?? [], at]);
  }
  const known = [...players.values()].filter(s => s.length >= EACH), inside = known.flatMap(s => s.map(at => at.map((v, k) => v - s.reduce((n, o) => n + o[k], 0) / s.length)));
  if (known.length < PLAYERS || inside.length < STRETCHES) return raw;
  // Directions rescaled until one player's stretches scatter by 1 in each, then turned to where players differ most.
  const own = eigen(products(inside, D).map((r, i) => r.map((v, j) => (v + (i === j ? ASSUMED : 0)) / (inside.length - known.length + ASSUMED))));
  const level = Array.from({ length: D }, (_, k) => own.vectors.map(r => r[k] / Math.sqrt(own.values[k])));
  const mid = Array.from({ length: D }, (_, k) => all.reduce((n, a) => n + a[k], 0) / all.length);
  const put = (a: ArrayLike<number>, by: number[][]) => Float64Array.from(by, r => { let s = 0; for (let k = 0; k < D; k++) s += r[k] * (a[k] - mid[k]); return s; });
  const apart = eigen(products(all.map(a => put(a, level)), D).map(r => r.map(v => v / all.length)));
  const by = Array.from({ length: D }, (_, k) => level[0].map((_, c) => level.reduce((s, row, i) => s + apart.vectors[i][k] * row[c], 0)));
  const at = new Float32Array(raw.at.length); for (let i = 0; i < raw.at.length; i += D) at.set(put(raw.at.subarray(i, i + D), by), i);
  return { dims: D, spread: apart.values.map(v => Math.max(0.02, v - 1)), at, light: by.reduce((s, r) => s + r.reduce((x, v) => x + v * v, 0), 0) / D };
}
