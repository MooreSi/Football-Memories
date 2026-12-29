import type { PeopleDoc } from "./identityLayer";
import type { KitPrototype } from "./kits";
import type { Observation } from "./labTypes";
import type { Stretch } from "./officials";
import { type Eye, heights, type Piece, refereeLooks } from "./refereeLooks";
import weights from "./refereeWeights.json";

/* App spec 2090: the referee by trained weights.
 *
 * Trained on 2,176 moments of seven matches read by eye, every match scored by weights that never saw it. Two steps:
 * the first weights judge each ten seconds of everybody by how he is built, moves and stands out; the surest of those
 * then show what this match's referee looks like (against everybody seen at the same moment as him, who cannot be him),
 * and the second weights judge everybody again with that. One referee at a time, and none when nobody is sure enough. */

export type Net = { mu: number[]; sd: number[]; a: number[][]; b: number[]; c: number[]; d: number };
type Size = { length_m: number; width_m: number };
type Rows = Pick<Observation, "track_id" | "time_s" | "image_box">[];
export type RefereeInputs = { rows: Rows; people: PeopleDoc; eye: Eye };
/** `role` "other": somebody not playing (spec 2140); the referee without one. */
export type RefereePiece = { stretch: number; from: number; to: number; score: number; role?: "other" };

/** The score somebody needs: at this one, held-out matches had their referee 91% of the time and 38 wrong rings in 2,176 moments. */
export const SURE = 2;
const NEAR_S = 0.4, SHOW_MOST = 30, SHOW_MIN = 6, SHOW_LEAST = 4, SHOW_FALL = 3, OTHERS_MIN = 20, OTHERS_MOST = 600, APART_S = 1;
/** Whether this part has a referee at all: his surest pieces look like one man (cosine between their fingerprints) and
 * the first weights think well of them. Without him the best left are a mixture. Costs none of the held-out moments. */
const ONE_MAN = 0.45, WORTH = 0.5;
const ROUNDS = 150, STEP = 6, HOLD = 0.003, TOLD = 8, FAR_LAB = 60;

const sigmoid = (v: number) => 1 / (1 + Math.exp(-v));
export function judge(nets: Net[], x: number[]): number {
  let sum = 0;
  for (const n of nets) {
    const z = x.map((v, i) => Math.max(-5, Math.min(5, (v - n.mu[i]) / n.sd[i])));
    let out = n.d;
    for (let h = 0; h < n.b.length; h++) { let s = n.b[h]; const row = n.a[h]; for (let i = 0; i < z.length; i++) s += z[i] * row[i]; out += Math.tanh(s) * n.c[h]; }
    sum += out;
  }
  return sum / nets.length;
}

/** The middle fingerprint of each piece, unit length; null for somebody without one then. */
function prints(parts: Stretch[], pieces: Piece[], doc: PeopleDoc): (Float32Array | null)[] {
  const views = new Map<number, { t: number; q: string }[]>();
  for (const p of doc.identities) for (const v of p.views) { const held = views.get(v.track_id); if (held) held.push({ t: v.time_s, q: v.q }); else views.set(v.track_id, [{ t: v.time_s, q: v.q }]); }
  return pieces.map(piece => {
    const spans = new Map<number, [number, number]>();
    for (const s of parts[piece.stretch].samples) if (s.follow !== null && s.t >= piece.from && s.t <= piece.to) { const held = spans.get(s.follow); if (held) held[1] = s.t; else spans.set(s.follow, [s.t, s.t]); }
    const sum = new Float32Array(doc.dims); let any = false;
    for (const [track, [a, b]] of spans) for (const v of views.get(track) ?? []) if (v.t >= a - NEAR_S && v.t <= b + NEAR_S) {
      const raw = atob(v.q); if (raw.length !== doc.dims) continue;
      any = true; for (let k = 0; k < raw.length; k++) sum[k] += (raw.charCodeAt(k) << 24) >> 24;
    }
    let size = 0; for (const v of sum) size += v * v;
    if (!any || !size) return null;
    size = Math.sqrt(size); for (let k = 0; k < sum.length; k++) sum[k] /= size;
    return sum;
  });
}

const middle = (v: number[]) => { const s = [...v].sort((a, b) => a - b), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
const together = (a: Piece, b: Piece) => a.from < b.to - APART_S && a.to > b.from + APART_S;

/** How like this match's own referee each piece is, and how far its colour is from his. */
function likeHim(pieces: Piece[], first: number[], print: (Float32Array | null)[]): { like: number[]; shade: number[]; seen: boolean } {
  const like = pieces.map(() => 0), shade = pieces.map(() => FAR_LAB), none = { like, shade, seen: false };
  const known = pieces.map((_, k) => k).filter(k => print[k]), order = [...known].sort((a, b) => first[b] - first[a] || a - b), him: number[] = [];
  for (const k of order) {
    if (him.length >= SHOW_MOST || (him.length >= SHOW_MIN && first[k] < first[order[0]] - SHOW_FALL)) break;
    if (!him.some(z => together(pieces[k], pieces[z]))) him.push(k);
  }
  if (him.length < SHOW_LEAST) return none;
  const alike = him.flatMap((a, i) => him.slice(i + 1).map(b => print[a]!.reduce((s, v, k) => s + v * print[b]![k], 0)));
  if (middle(alike) < ONE_MAN || middle(him.map(k => first[k])) < WORTH) return none;
  const is = new Set(him);
  let others = known.filter(k => !is.has(k) && him.some(z => together(pieces[k], pieces[z])));
  if (others.length < OTHERS_MIN) return none;
  if (others.length > OTHERS_MOST) { const all = others; others = Array.from({ length: OTHERS_MOST }, (_, k) => all[Math.floor(k * all.length / OTHERS_MOST)]); }
  const dims = print[known[0]]!.length, mean = new Float64Array(dims);
  for (const k of known) for (let i = 0; i < dims; i++) mean[i] += print[k]![i] / known.length;
  const sure = him.map(k => sigmoid(first[k])), total = sure.reduce((a, b) => a + b, 0), who = [...him, ...others], n = who.length;
  const v = new Float32Array(n * dims), w = who.map((_, q) => q < him.length ? .5 * sure[q] / total : .5 / others.length);
  who.forEach((k, q) => { const p = print[k]!; for (let i = 0; i < dims; i++) v[q * dims + i] = p[i] - mean[i]; });
  const c = new Float64Array(dims); let c0 = 0;
  for (let r = 0; r < ROUNDS; r++) {
    const pull = new Float64Array(dims); let sum = 0;
    for (let q = 0, o = 0; q < n; q++, o += dims) {
      let s = c0; for (let i = 0; i < dims; i++) s += v[o + i] * c[i];
      const e = (sigmoid(s) - (q < him.length ? 1 : 0)) * w[q]; sum += e;
      for (let i = 0; i < dims; i++) pull[i] += e * v[o + i];
    }
    for (let i = 0; i < dims; i++) c[i] -= STEP * (pull[i] + HOLD * c[i]);
    c0 -= 2 * sum;
  }
  let base = c0; for (let i = 0; i < dims; i++) base -= mean[i] * c[i];
  const dot = (p: Float32Array) => { let s = base; for (let i = 0; i < dims; i++) s += p[i] * c[i]; return s; };
  const light = middle(him.map(k => pieces[k].x[12])), chroma = middle(him.map(k => pieces[k].x[13]));
  pieces.forEach((p, k) => { if (print[k]) like[k] = dot(print[k]!); shade[k] = Math.min(FAR_LAB, Math.hypot((p.x[12] - light) * 100, (p.x[13] - chroma) * 10)); });
  return { like, shade, seen: true };
}

const measured = new WeakMap<Stretch[], { made: string; doc: PeopleDoc; rows: Rows; all: Piece[]; print: (Float32Array | null)[] }>();
/** Everybody's pieces and fingerprints: slow to measure and the same whatever you label, so kept for these stretches until the kits change. */
export function measure(parts: Stretch[], size: Size, kits: KitPrototype[], { rows, people: doc, eye }: RefereeInputs) {
  const made = JSON.stringify([size, eye, kits.map(k => [k.team, k.role, k.lab])]), held = measured.get(parts);
  if (held && held.made === made && held.doc === doc && held.rows === rows) return held;
  const all = refereeLooks(parts, size, kits, heights(parts, rows, eye)), now = { made, doc, rows, all, print: prints(parts, all, doc) };
  measured.set(parts, now);
  return now;
}

/** Every piece with its score, before anybody is chosen. `told`: 1 for a stretch you labelled the referee, -1 for one you labelled somebody else. */
export function refereeScores(parts: Stretch[], skip: ReadonlySet<number>, size: Size, kits: KitPrototype[], inputs: RefereeInputs, told: (stretch: number) => number = () => 0): { pieces: Piece[]; first: number[]; scores: number[] } {
  const { all, print: every } = measure(parts, size, kits, inputs), kept = all.map((_, k) => k).filter(k => !skip.has(all[k].stretch)), pieces = kept.map(k => all[k]), print = kept.map(k => every[k]);
  const first = pieces.map(p => judge(weights.first, p.x) + TOLD * told(p.stretch)), { like, shade, seen } = likeHim(pieces, first, print);
  const scores = pieces.map((p, k) => (seen ? judge(weights.second, [first[k], like[k], shade[k], p.x[0], p.x[1], p.x[3], p.x[5], p.x[6], print[k] ? 1 : 0]) : -TOLD) + 2 * TOLD * told(p.stretch));
  return { pieces, first, scores };
}

/** The referee, piece by piece, one at a time. Null when the weights cannot judge: without both teams' kits "neither team's colour" means nothing. */
export function refereeByWeights(parts: Stretch[], skip: ReadonlySet<number>, size: Size, kits: KitPrototype[], inputs: RefereeInputs, told?: (stretch: number) => number): RefereePiece[] | null {
  if (new Set(kits.filter(k => k.team && k.role === "player" && k.lab.length >= 3).map(k => k.team)).size < 2 || !inputs.people.identities.some(p => p.views.length)) return null;
  const { pieces, scores } = refereeScores(parts, skip, size, kits, inputs, told), chosen: RefereePiece[] = [];
  const sure = pieces.map((p, k) => ({ stretch: p.stretch, from: p.from, to: p.to, score: scores[k] })).filter(p => p.score > SURE).sort((a, b) => b.score - a.score || a.from - b.from);
  for (const p of sure) {
    // What is left of this piece outside the surer ones.
    let free: [number, number][] = [[p.from, p.to]];
    for (const c of chosen) if (c.stretch !== p.stretch) free = free.flatMap(([a, b]) => c.to <= a || c.from >= b ? [[a, b] as [number, number]] : [[a, c.from], [c.to, b]].filter(([x, y]) => y - x > .5) as [number, number][]);
    for (const [from, to] of free) chosen.push({ ...p, from, to });
  }
  const out: RefereePiece[] = [];
  for (const p of chosen.sort((a, b) => a.stretch - b.stretch || a.from - b.from)) {
    const last = out[out.length - 1];
    if (last && last.stretch === p.stretch && p.from - last.to < .5) { last.to = Math.max(last.to, p.to); last.score = Math.max(last.score, p.score); } else out.push({ ...p });
  }
  return out;
}
