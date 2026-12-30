import type { Observation } from "./labTypes";

type Ring = { team?: string | null; role?: string | null } | undefined;
/** How much of the smaller outline lies inside the other, how much they share, how near their heads are (of the taller), and
 *  how soon before or after the label begins or ends. Judged on film: 46 of 48 such pairs were one player. */
const INSIDE = 0.85, SHARED = 0.5, HEADS = 0.12, NEW_S = 1;

const area = (b: number[]) => (b[2] - b[0]) * (b[3] - b[1]);
function oneBody(a: number[], b: number[]) {
  const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  if (w <= 0 || h <= 0) return false;
  const both = w * h, small = Math.min(area(a), area(b));
  return both / small > INSIDE && both / (area(a) + area(b) - both) >= SHARED && Math.abs(a[1] - b[1]) < HEADS * Math.max(a[3] - a[1], b[3] - b[1]);
}

/** App spec 2330: where somebody crosses a player, the tracker draws him twice for a look or two (whole, and cut short) as one
 *  label ends or another begins, and he had two rings. The look of the label that is only beginning or ending goes, when it has
 *  no number; two numbers, two sides, or a keeper beside a player stay two people. Only what is drawn changes: nothing is counted from it. */
export function withoutDoubles<T extends Observation>(rows: T[], ring: (follow: number, time: number) => Ring, numbered: (time: number) => { has(follow: number): boolean }): T[] {
  const at = new Map<number, T[]>(), life = new Map<number, [number, number]>();
  for (const r of rows) {
    if (r.image_box?.length !== 4) continue;
    const here = at.get(r.time_s), known = life.get(r.track_id);
    if (here) here.push(r); else at.set(r.time_s, [r]);
    if (known) { known[0] = Math.min(known[0], r.time_s); known[1] = Math.max(known[1], r.time_s); } else life.set(r.track_id, [r.time_s, r.time_s]);
  }
  const drop = new Set<T>();
  const edge = (r: T) => { const [from, to] = life.get(r.track_id)!; return Math.min(r.time_s - from, to - r.time_s); };
  const length = (r: T) => { const [from, to] = life.get(r.track_id)!; return to - from; };
  for (const [time, here] of at) for (let i = 0; i < here.length; i++) for (let k = i + 1; k < here.length; k++) {
    const a = here[i], b = here[k];
    if (drop.has(a) || drop.has(b) || !oneBody(a.image_box!, b.image_box!)) continue;
    const ra = ring(a.track_id, time), rb = ring(b.track_id, time);
    if (!ra?.team || ra.team !== rb?.team || (ra.role === "goalkeeper") !== (rb.role === "goalkeeper")) continue;
    const tags = numbered(time), brief = [a, b].filter(r => !tags.has(r.track_id) && edge(r) <= NEW_S + 1e-6);
    if (brief.length) drop.add(brief.length === 1 || edge(brief[0]) < edge(brief[1]) || (edge(brief[0]) === edge(brief[1]) && length(brief[0]) <= length(brief[1])) ? brief[0] : brief[1]);
  }
  return drop.size ? rows.filter(r => !drop.has(r)) : rows;
}
