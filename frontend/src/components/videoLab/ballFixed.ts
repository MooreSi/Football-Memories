/**
 * App spec 1520: things that never move are not the match ball.
 *
 * Veo's camera only turns, so its geometry gives every follow-cam sighting a direction in the still
 * world, a sign above the ground included. A direction that shows a "ball" again and again through
 * the run is a fixed thing (a round sign, a cone, a spare left lying): its sightings are taken off
 * their chains before the chains are read, so neither its movement (a chain that hopped onto it)
 * nor its clear score counts for the ball. Whole-pitch Veo runs only: nothing else has the geometry.
 */
import type { BallChains } from "./ballChains";
import type { GapContext } from "./ballGaps";
import { invert, toPitch } from "./ballWhole";
import type { VeoGeometry } from "./veoPitch";

/** The switch (spec 1520): on since 24 December 2026, on the owner's word. */
export const DROP_FIXED = true;

/** The chains the match ball is chosen from: on a whole-pitch Veo run, with the switch on, without the
 * sightings that lie on fixed things. Everything read off the ball (tags, possession, what is drawn)
 * follows, the library's version of a match included. */
export function playedChains(doc: BallChains | undefined, geometry: VeoGeometry | null | undefined, on: boolean): BallChains | undefined {
  const direction = on && doc && geometry ? veoDirection(geometry) : null;
  return doc && direction ? dropFixed(doc, direction) : doc;
}

/** Spec 1300: what fills the path's gaps on a whole-pitch Veo run (`chains`: after `playedChains`). */
export function veoGaps(chains: BallChains | undefined, geometry: VeoGeometry | null | undefined): GapContext {
  const direction = chains && geometry ? veoDirection(geometry) : null;
  return { ...(direction ? { often: seenOften(chains!, direction) } : {}), ...(geometry ? { ground: toPitch(geometry), size: geometry.pitch } : {}) };
}

/** Where a picture point (fractions) lies in the still world, in whole-pitch view pixels, and
 * whether a direction is in the follow-cam's picture at a moment. */
export type Direction = {
  at: (time_s: number, u: number, v: number) => [number, number] | null;
  sees: (d: [number, number], time_s: number) => boolean;
};

const SAME_PX = 10;     // one spot: within this many view pixels (about 0.4 m at 50 m)
const SLOT_S = 2;       // time is counted in slots this long
const OTHER_S = 20;     // only slots further than this from a sighting speak against it
const SLOTS = 20;       // this many of them (40 s): no ball waits on one spot so often
const SHARE = 0.12;     // ...and this share of the slots the spot was in the picture

const OFTEN_SLOTS = 8;  // spec 1300: this many, and a chain on the spot does not fill a gap in the path

/** How many slots each spot was seen in, by the moment asked about: all of them, and those more than OTHER_S away. */
function visits(doc: BallChains, dir: Direction) {
  const spots = doc.chains.map(c => c.points.map(p => dir.at(p[0], p[1], p[2])));
  const cell = (v: number) => Math.floor(v / SAME_PX);
  const grid = new Map<string, { d: [number, number]; t: number }[]>();
  let last = 0;
  doc.chains.forEach((c, i) => c.points.forEach((p, k) => {
    last = Math.max(last, p[0]);
    const d = spots[i][k];
    if (!d) return;
    const key = `${cell(d[0])},${cell(d[1])}`, list = grid.get(key);
    if (list) list.push({ d, t: p[0] }); else grid.set(key, [{ d, t: p[0] }]);
  }));
  const near = (a: [number, number], b: [number, number] | null | undefined) => !!b && Math.hypot(a[0] - b[0], a[1] - b[1]) < SAME_PX;
  const slot = (t: number) => Math.floor(t / SLOT_S);
  const count = (d: [number, number], t: number) => {
    const seen = new Set<number>();
    for (let x = cell(d[0]) - 1; x <= cell(d[0]) + 1; x++) for (let y = cell(d[1]) - 1; y <= cell(d[1]) + 1; y++)
      for (const s of grid.get(`${x},${y}`) ?? []) if (near(d, s.d)) seen.add(slot(s.t));
    let other = 0;
    for (const s of seen) if (Math.abs(s * SLOT_S - t) > OTHER_S) other++;
    return { all: seen.size, other };
  };
  return { spots, last, near, slot, count };
}

/** Spec 1300: is a sighting on a spot where a "ball" is seen again and again through the match? A
 * looser question than `dropFixed`'s, for a chain that has not proved itself the match ball. */
export function seenOften(doc: BallChains, dir: Direction): (time_s: number, x: number, y: number) => boolean {
  const { count } = visits(doc, dir);
  return (t, x, y) => { const d = dir.at(t, x, y); return !!d && count(d, t).other >= OFTEN_SLOTS; };
}

/** The chains without the sightings that lie on a fixed thing. */
export function dropFixed(doc: BallChains, dir: Direction): BallChains {
  const { spots, last, near, slot, count } = visits(doc, dir);
  const fixed = (d: [number, number], t: number) => {
    const { all, other } = count(d, t);
    if (other < SLOTS) return false;
    let inView = 0;
    for (let s = 0; s <= slot(last); s++) if (dir.sees(d, (s + .5) * SLOT_S)) inView++;
    return all >= SHARE * inView;
  };
  let changed = false;
  const chains = doc.chains.map((c, i) => {
    const at = spots[i];
    const keep = c.points.map((p, k) => { const d = at[k]; return !d || !(near(d, at[k - 1]) || near(d, at[k + 1])) || !fixed(d, p[0]); });
    if (keep.every(Boolean)) return c;
    changed = true;
    return { ...c, points: c.points.filter((_, k) => keep[k]), ...(c.zoom ? { zoom: c.zoom.filter((_, k) => keep[k]) } : {}) };
  }).filter(c => c.points.length);
  return changed ? { ...doc, chains } : doc;
}

/** Directions from Veo's own calibration; null without its camera in the geometry. */
export function veoDirection(g: VeoGeometry): Direction | null {
  const c = g.view.camera_m, f = g.view.focal, L = g.pitch.length_m, W = g.pitch.width_m;
  if (!Array.isArray(c) || c.length !== 3 || !c.every(Number.isFinite) || !(f && f > 0) || Math.abs(c[1]) < 1e-6) return null;
  const frame = (t: number) => Math.min(g.follow.ground.length - 1, Math.max(0, Math.round(t * g.fps)));
  // The bottom middle of the picture is always ground in front of the camera; a point whose sign
  // differs from it is above the horizon, where the ground answer lies behind the camera.
  const cache = new Map<number, { m: number[]; front: number } | null>();
  const inverse = (k: number) => {
    if (!cache.has(k)) { const m = invert(g.follow.ground[k]); cache.set(k, m && { m, front: Math.sign(m[6] * .5 + m[7] + m[8]) }); }
    return cache.get(k)!;
  };
  const at: Direction["at"] = (t, u, v) => {
    const inv = inverse(frame(t));
    if (!inv) return null;
    const { m, front } = inv, w = m[6] * u + m[7] * v + m[8];
    if (Math.abs(w) < 1e-12) return null;
    const s = Math.sign(w) === front ? 1 : -1;
    const dx = s * ((m[0] * u + m[1] * v + m[2]) / w - L / 2 - c[0]), dy = -s * c[1], dz = s * ((m[3] * u + m[4] * v + m[5]) / w - W / 2 - c[2]);
    const d: [number, number] = [Math.atan2(dx, dz) * f, Math.atan2(dy, Math.hypot(dx, dz)) * f];
    return d.every(Number.isFinite) ? d : null;
  };
  const sees: Direction["sees"] = ([a, b], t) => {
    // The ground point on the same line as this direction (behind the camera when it is above the horizon).
    const th = a / f, down = Math.tan(b / f), k = -c[1] / (Math.abs(down) < 1e-6 ? 1e-6 : down);
    const x = Math.sin(th) * k + L / 2 + c[0], y = Math.cos(th) * k + W / 2 + c[2], h = g.follow.ground[frame(t)];
    const w = h[6] * x + h[7] * y + h[8], u = (h[0] * x + h[1] * y + h[2]) / w, v = (h[3] * x + h[4] * y + h[5]) / w;
    if (!(u > 0 && u < 1 && v > 0 && v < 1)) return false;
    const back = at(t, u, v); // the same line backwards would also land in the picture
    return !!back && Math.hypot(back[0] - a, back[1] - b) < SAME_PX;
  };
  return { at, sees };
}
