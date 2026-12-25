import { KEEPER } from "../components/videoLab/squadNumbers";
import type { PitchPerson } from "../components/videoLab/veoPitch";

/* Spec 1630: how far each of our players went and where, from the whole-pitch tracks, only while
 * the app is sure who a track is. A total is therefore low by however long he was not followed: compare metres a
 * minute, not metres. Places are averaged over 1.3 s first: read sample by sample, a shaking box runs for miles.
 * No top speed and no sprints: measured on six matches they came to 24 to 32 km/h for under-11s, which is the
 * tracking slipping, and holding a run for two or three seconds did not bring them down far enough to show. */
export type MovementPart = { job: string; people: PitchPerson[]; size: { length_m: number; width_m: number };
  /** Whether the match counts this moment of the part (parts overlap, and the warm-up is not the match). */ counts: (t: number) => boolean };
export type Movement = { /** Seconds followed. */ seconds: number; distance_m: number;
  /** Where on average, and seconds in each square, as fractions of a pitch we attack to the right on; null when no part's direction is known. */
  at: [number, number] | null; heat: number[] | null };
export type Sure = (job: string, track: number, t: number) => { player: string; sure: boolean } | null;
export const HEAT_COLS = 15, HEAT_ROWS = 10;

const JUMP_MS = 9, GAP_S = 1, HALF = 2, STILL_M = 0.25;

type At = { t: number; x: number; y: number };
const median = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];

/** Which way we attack in a part: away from our goalkeeper. */
export function attacksRight(part: MovementPart, who: Sure): boolean | null {
  const xs = part.people.flatMap(p => p.samples.filter((_, i) => i % 3 === 0).flatMap(s => { const got = who(part.job, p.id, s.t); return got?.sure && got.player === KEEPER ? [s.x] : []; }));
  return xs.length ? median(xs) < part.size.length_m / 2 : null;
}

/** A place in a part as fractions of a pitch we attack to the right on. */
export function forwards(x: number, y: number, { size }: Pick<MovementPart, "size">, right: boolean): [number, number] {
  const u = Math.min(1, Math.max(0, x / size.length_m)), v = Math.min(1, Math.max(0, y / size.width_m));
  return right ? [u, v] : [1 - u, 1 - v];
}

export function matchMovement(parts: MovementPart[], who: Sure): Map<string, Movement> {
  const out = new Map<string, Movement & { sum: [number, number, number] }>();
  for (const part of parts) {
    const right = attacksRight(part, who);
    for (const person of part.people) {
      let run: At[] = [], player: string | null = null;
      const close = () => { if (player !== null && run.length > 1) add(player, run, part, right); run = []; };
      for (const s of person.samples) {
        const got = part.counts(s.t) ? who(part.job, person.id, s.t) : null, now = got?.sure ? got.player : null, last = run[run.length - 1];
        if (now !== player || (last && (s.t - last.t > GAP_S || Math.hypot(s.x - last.x, s.y - last.y) > JUMP_MS * (s.t - last.t) + 1))) { close(); player = now; }
        if (now !== null) run.push(s);
      }
      close();
    }
  }
  return new Map([...out].map(([player, { sum, ...m }]) => [player, { ...m, at: sum[2] ? [sum[0] / sum[2], sum[1] / sum[2]] : null }]));

  function add(player: string, run: At[], part: MovementPart, right: boolean | null) {
    const m = out.get(player) ?? { seconds: 0, distance_m: 0, at: null, heat: null, sum: [0, 0, 0] as [number, number, number] };
    out.set(player, m);
    m.seconds += run[run.length - 1].t - run[0].t;
    if (right !== null) for (let i = 1; i < run.length; i++) {
      const dt = run[i].t - run[i - 1].t, [u, v] = forwards(run[i].x, run[i].y, part, right);
      m.heat ??= new Array<number>(HEAT_COLS * HEAT_ROWS).fill(0);
      m.heat[Math.min(HEAT_ROWS - 1, Math.floor(v * HEAT_ROWS)) * HEAT_COLS + Math.min(HEAT_COLS - 1, Math.floor(u * HEAT_COLS))] += dt;
      m.sum[0] += u * dt; m.sum[1] += v * dt; m.sum[2] += dt;
    }
    const even = run.map((s, i) => { const near = run.slice(Math.max(0, i - HALF), i + HALF + 1); return { t: s.t, x: near.reduce((n, q) => n + q.x, 0) / near.length, y: near.reduce((n, q) => n + q.y, 0) / near.length }; });
    let from = 0;
    for (let i = 1; i < even.length; i++) if (even[i].t - even[from].t >= 0.95) {
      const d = Math.hypot(even[i].x - even[from].x, even[i].y - even[from].y);
      if (d >= STILL_M) m.distance_m += d;
      from = i;
    }
  }
}
