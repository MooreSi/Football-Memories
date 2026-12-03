import type { AnalyticsTag, Zone } from "./analyticsTags";
import type { BallPoint } from "./ball";
import type { Observation } from "./labTypes";
import { fitLandmarks } from "./landmarks";
import { CALL_LABEL, callWindow } from "./liveCalls";
import type { PitchSource } from "./livePitch";
import type { PitchSize } from "./metres";

/* Spec 980: the graphic drawn on the video for the analytic being called, as geometry in frame
 * pixels (AnalyticsGraphic.tsx paints it). Everything about a player is taken from their box at the
 * playhead, so the graphic stays on them as the camera moves; a player who is not in the picture
 * gets nothing. Arrows and rings lie on the ground: the picture's ground is treated, near a player,
 * as a plane tilted away from the camera (TILT, the same squash the foot rings use), and depth is
 * read from how tall the player's box is. Zones need the pitch itself, so they go through the
 * placement the tags were read with. */

/** How much the ground is squashed top to bottom in the picture (a circle on the grass is this flat). */
export const TILT = 0.3;
export type Pt = [number, number];
/** outline: tail left, shaft left, wing left, tip, wing right, shaft right, tail right. */
export type Arrow = { outline: Pt[]; tail: Pt; tip: Pt; mid: Pt };
/** A ring on the grass under a player; top is the top of their box, where the pointer hangs. */
export type Ring = { cx: number; cy: number; rx: number; ry: number; top: number; pointer: boolean };
/** Pitch metres to the picture (fractions of the frame) at one moment. */
export type ToImage = { project: (pitch: Pt) => Pt | null; clip: (polygon: Pt[]) => Pt[] };
export type Scene = {
  opacity: number; rings: Ring[]; arrow: Arrow | null;
  /** A label beside the arrow: centred on (x, y), or starting or ending at x so it never covers the arrow. */
  chip: { x: number; y: number; align: "centre" | "left" | "right"; label: string; value: string | null } | null;
  zone: { outline: Pt[]; chevrons: Pt[][]; centre: Pt } | null;
  halo: { cx: number; cy: number; r: number } | null;
  strap: { title: string; detail: string | null } | null;
};
export type SceneInput = {
  tag: AnalyticsTag; now: number; w: number; h: number;
  /** Everyone's box at the playhead (fractions of the frame). */
  people: Observation[]; ball: BallPoint | null;
  /** Asked for only when a zone is to be drawn. */
  toImage?: () => ToImage | null;
};

const HEAD_WIDTH = 2.6, HEAD_LENGTH = 3, TAIL = 0.3, RING = 1.3, FADE_IN_S = 0.15, FADE_OUT_S = 0.4;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** An arrow lying on the ground from one picture point to another. Widths are the shaft's width on
 * the ground at each end, in picture pixels across; progress 0..1 is how far it has grown. */
export function groundArrow(from: Pt, to: Pt, widthFrom: number, widthTo: number, progress: number): Arrow | null {
  // Onto the ground plane (undo the squash), build it there, and squash it back.
  const a: Pt = [from[0], from[1] / TILT], b: Pt = [to[0], to[1] / TILT];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]), reach = length * clamp(progress, 0, 1);
  const widthAt = (s: number) => widthFrom + (widthTo - widthFrom) * (s / length);
  if (!(length > Math.max(widthFrom, widthTo)) || !(reach > 0)) return null;
  const u: Pt = [(b[0] - a[0]) / length, (b[1] - a[1]) / length], n: Pt = [-u[1], u[0]];
  // The head never takes more than 60% of what has grown so far.
  const head = Math.min(HEAD_LENGTH * widthAt(reach), reach * 0.6), base = reach - head;
  const shaft = widthAt(base) / 2, wing = shaft * HEAD_WIDTH * (head / (HEAD_LENGTH * widthAt(reach))), tail = (widthFrom / 2) * TAIL;
  const at = (s: number, side: number): Pt => [a[0] + u[0] * s + n[0] * side, (a[1] + u[1] * s + n[1] * side) * TILT];
  return {
    outline: [at(0, tail), at(base, shaft), at(base, Math.max(wing, shaft)), at(reach, 0), at(base, -Math.max(wing, shaft)), at(base, -shaft), at(0, -tail)],
    tail: at(0, 0), tip: at(reach, 0), mid: at(reach / 2, 0),
  };
}

/** Where pitch points are in the picture at a moment, recovered from the placement that turns
 * picture points into pitch metres (a perspective map, so twelve sampled points fix its inverse).
 * Null when the placement gives too little ground at this moment. */
export function pitchToImage(source: PitchSource, time: number, size: PitchSize): ToImage | null {
  const samples: { image: Pt; pitch: Pt }[] = [];
  for (const y of [0.45, 0.6, 0.75, 0.9]) for (const x of [0.15, 0.5, 0.85]) {
    const p = source.project(time, [x, y]);
    if (p && p.every(Number.isFinite)) samples.push({ image: [x, y], pitch: p });
  }
  if (samples.length < 4) return null;
  // Pitch points are counted from the middle of the sampled ground, in pitch lengths: a well-scaled fit.
  const cx = samples.reduce((s, q) => s + q.pitch[0], 0) / samples.length, cy = samples.reduce((s, q) => s + q.pitch[1], 0) / samples.length;
  const unit = ([x, y]: Pt): Pt => [(x - cx) / size.length_m, (y - cy) / size.width_m];
  const h = fitLandmarks(samples.map(s => ({ image: unit(s.pitch), pitch: s.image })));
  if (!h) return null;
  const depth = ([x, y]: Pt) => h[6] * x + h[7] * y + h[8];
  const depths = samples.map(s => depth(unit(s.pitch)));
  // Every sampled point is in front of the camera; anything much nearer than the nearest is cut.
  if (!depths.every(d => d > 0)) return null;
  const near = 0.05 * Math.min(...depths);
  const through = (q: Pt): Pt => { const d = depth(q); return [(h[0] * q[0] + h[1] * q[1] + h[2]) / d, (h[3] * q[0] + h[4] * q[1] + h[5]) / d]; };
  // The fit must give the samples back, or the placement is not one flat ground at this moment.
  if (samples.some(s => { const p = through(unit(s.pitch)); return !(Math.hypot(p[0] - s.image[0], p[1] - s.image[1]) < 2e-3); })) return null;
  return {
    project: pitch => { const q = unit(pitch); if (!(depth(q) > near)) return null; const p = through(q); return p.every(Number.isFinite) ? p : null; },
    // Depth is linear over the pitch, so cutting the polygon where it reaches the camera is one straight cut.
    clip: polygon => {
      const out: Pt[] = [];
      polygon.forEach((p, i) => {
        const q = polygon[(i + 1) % polygon.length], dp = depth(unit(p)) - near, dq = depth(unit(q)) - near;
        if (dp > 0) out.push(p);
        // The cut point is taken a hair on the camera's far side, so it still has a place in the picture.
        const nudge = dp > 0 ? -1e-6 : 1e-6;
        if ((dp > 0) !== (dq > 0)) { const f = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * f + nudge * (q[0] - p[0]), p[1] + (q[1] - p[1]) * f + nudge * (q[1] - p[1])]); }
      });
      return out;
    },
  };
}

const usable = (o: Observation) => o.image_box?.length === 4 && o.image_box.every(Number.isFinite);

function ringOf(o: Observation, w: number, h: number, pointer: boolean): Ring {
  const [x0, y0, x1, y1] = o.image_box!;
  const rx = Math.max((x1 - x0) * w * 0.8, w / 160) * RING;
  return { cx: ((x0 + x1) / 2) * w, cy: y1 * h, rx, ry: rx * TILT, top: y0 * h, pointer };
}

/** The shaft's width on the ground beside a player of this height: about a third of a metre, never
 * so thin or so thick on screen that it stops reading as an arrow. */
function shaftWidth(boxHeight: number, across: number, h: number) {
  return clamp(0.3 * boxHeight * across, h / 110, h / 44) / across;
}

function zoneOf(zone: Zone, attack: 1 | -1, now: number, toImage: ToImage, w: number, h: number): Scene["zone"] {
  const px = (p: Pt | null): Pt | null => (p ? [p[0] * w, p[1] * h] : null);
  const corners: Pt[] = [[zone.x0, zone.y0], [zone.x1, zone.y0], [zone.x1, zone.y1], [zone.x0, zone.y1]];
  const outline = toImage.clip(corners).map(p => px(toImage.project(p))).filter((p): p is Pt => !!p);
  if (outline.length < 3) return null;
  // Nothing of it in the picture: nothing to draw.
  const xs = outline.map(p => p[0]), ys = outline.map(p => p[1]);
  if (Math.max(...xs) < 0 || Math.min(...xs) > w || Math.max(...ys) < 0 || Math.min(...ys) > h) return null;
  // Where the zone is in the picture: the middle of the part of it that can be seen. On a camera
  // that looks along the pitch most of a third is out of the picture, so its own middle is no use.
  const long = zone.x1 - zone.x0, wide = zone.y1 - zone.y0;
  let sx = 0, sy = 0, seen = 0;
  for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) {
    const q: Pt = [zone.x0 + (long * (i + 0.5)) / 9, zone.y0 + (wide * (j + 0.5)) / 9], p = px(toImage.project(q));
    if (p && p[0] > 0.05 * w && p[0] < 0.95 * w && p[1] > 0.08 * h && p[1] < 0.88 * h) { sx += q[0]; sy += q[1]; seen++; }
  }
  const middle: Pt = seen ? [sx / seen, sy / seen] : [(zone.x0 + zone.x1) / 2, (zone.y0 + zone.y1) / 2];
  const centre = px(toImage.project(middle)) ?? [xs.reduce((s, v) => s + v, 0) / xs.length, ys.reduce((s, v) => s + v, 0) / ys.length];
  // Chevrons through that middle, lying on the pitch and moving the way the team attacks. They are
  // sized by how big a metre is in the picture there, so they read the same on any camera.
  const step = (dx: number, dy: number) => { const p = px(toImage.project([middle[0] + dx, middle[1] + dy])); return p ? Math.hypot(p[0] - centre[0], p[1] - centre[1]) : 0; };
  const alongPx = step(1, 0), acrossPx = step(0, 1);
  const gap = clamp(alongPx > 0 ? h / 9 / alongPx : long / 4, 0.5, long / 2.5), reach = Math.min(alongPx > 0 ? h / 26 / alongPx : gap * 0.4, gap * 0.45);
  const spread = clamp(acrossPx > 0 ? h / 20 / acrossPx : gap * 0.55, 0.3, wide / 3), phase = ((now * 0.6) % 1 + 1) % 1;
  const fits: { d: number; points: Pt[] }[] = [];
  for (let i = -4; i <= 4; i++) {
    const offset = (i + phase) * gap, apexX = middle[0] + attack * offset;
    if (Math.min(apexX, apexX - attack * reach) < zone.x0 || Math.max(apexX, apexX - attack * reach) > zone.x1) continue;
    const points = ([[apexX - attack * reach, middle[1] - spread], [apexX, middle[1]], [apexX - attack * reach, middle[1] + spread]] as Pt[]).map(p => px(toImage.project(p)));
    if (points.every(p => !!p && p[0] > 0 && p[0] < w && p[1] > 0 && p[1] < h)) fits.push({ d: Math.abs(offset), points: points as Pt[] });
  }
  const chevrons = fits.sort((a, b) => a.d - b.d).slice(0, 3).map(f => f.points);
  return { outline, chevrons, centre };
}

const RESTARTS = new Set(["throw", "corner", "goal_kick", "free_kick", "kick_off", "penalty", "foul"]);
const ENTRIES = new Set(["defensive_third_entry", "midfield_third_entry", "attacking_third_entry", "penalty_area_entry"]);
const SHOTS = new Set(["chance", "on_target", "shot"]);

/** What to draw for a tag at the playhead; null outside the time it is called. */
export function sceneAt({ tag, now, w, h, people, ball, toImage }: SceneInput): Scene | null {
  const [from, until] = callWindow(tag);
  if (now < from || now >= until) return null;
  const opacity = Math.min(clamp((now - from) / FADE_IN_S, 0.25, 1), clamp((until - now) / FADE_OUT_S, 0, 1));
  const scene: Scene = { opacity, rings: [], arrow: null, chip: null, zone: null, halo: null, strap: null };
  const person = (track: number | null | undefined) => (track === null || track === undefined ? undefined : people.find(o => o.track_id === track && usable(o)));
  const feet = (o: Observation): Pt => [((o.image_box![0] + o.image_box![2]) / 2) * w, o.image_box![3] * h];
  const tall = (o: Observation) => (o.image_box![3] - o.image_box![1]) * h;
  const ballSpot: Pt | null = ball ? [ball.x * w, ball.y * h + ball.r * w] : null;
  const halo = () => { if (ball) scene.halo = { cx: ball.x * w, cy: ball.y * h, r: Math.max(ball.r * w * 2.4, h / 60) }; };
  const strap = (detail: string | null = null) => { scene.strap = { title: CALL_LABEL[tag.type], detail }; };
  /** From one ground point to another, leaving room for the rings at the ends. */
  const arrow = (a: Pt, b: Pt, heightA: number, heightB: number, leaveA: number, leaveB: number, progress: number) => {
    const dx = b[0] - a[0], dy = (b[1] - a[1]) / TILT, length = Math.hypot(dx, dy);
    if (!(length > leaveA + leaveB + h / 40)) return null;
    const ux = dx / length, uy = dy / length, across = Math.hypot(uy, ux * TILT);
    const start: Pt = [a[0] + ux * leaveA, a[1] + uy * leaveA * TILT], end: Pt = [b[0] - ux * leaveB, b[1] - uy * leaveB * TILT];
    return groundArrow(start, end, shaftWidth(heightA, across, h), shaftWidth(heightB, across, h), progress);
  };
  /** The label goes beside the arrow, never on it: above one that runs across the picture, to the side
   *  of one that runs up or down it (the side with more room). */
  const chipOn = (a: Arrow, value: string | null) => {
    const across = Math.abs(a.tip[0] - a.tail[0]) >= Math.abs(a.tip[1] - a.tail[1]);
    scene.chip = across ? { x: a.mid[0], y: a.mid[1] - h / 16, align: "centre", label: CALL_LABEL[tag.type], value }
      : a.mid[0] < 0.7 * w ? { x: Math.max(...a.outline.map(p => p[0])) + h / 70, y: a.mid[1], align: "left", label: CALL_LABEL[tag.type], value }
      : { x: Math.min(...a.outline.map(p => p[0])) - h / 70, y: a.mid[1], align: "right", label: CALL_LABEL[tag.type], value };
  };

  if (tag.type === "possession") {
    const on = [...(tag.carriers ?? [])].reverse().find(c => c.time_s <= now + 1e-9)?.track_id ?? tag.track_id;
    const who = person(on);
    if (who) scene.rings.push(ringOf(who, w, h, true)); else halo();
  } else if (tag.type === "contested_possession") {
    halo();
  } else if (tag.type === "pass" || tag.type === "cross") {
    const passer = person(tag.track_id), receiver = person(tag.to_track_id);
    if (passer) scene.rings.push(ringOf(passer, w, h, false));
    if (receiver) scene.rings.push(ringOf(receiver, w, h, false));
    if (passer && receiver) {
      const travel = tag.end_s > tag.time_s ? clamp((now - tag.time_s) / (tag.end_s - tag.time_s), 0, 1) : 1;
      // It sets off quickly and settles in: the ball leaves the foot faster than it arrives.
      const eased = 1 - (1 - travel) ** 2;
      const [a, b] = scene.rings;
      scene.arrow = arrow(feet(passer), feet(receiver), tall(passer), tall(receiver), a.rx * 1.12, b.rx * 1.12, Math.max(eased, 0.08));
      if (scene.arrow) chipOn(scene.arrow, tag.metres ? `${Math.round(tag.metres)} m` : null);
    }
    if (tag.type === "cross") strap();
  } else if (SHOTS.has(tag.type)) {
    const shooter = person(tag.track_id);
    if (shooter) scene.rings.push(ringOf(shooter, w, h, false));
    halo();
    // The strap carries the call and the speed, so the arrow needs no label of its own.
    if (shooter && ballSpot) scene.arrow = arrow(feet(shooter), ballSpot, tall(shooter), tall(shooter) * 0.7, scene.rings[0].rx * 1.12, 0, 1);
    strap(tag.speed_ms ? `${Math.round(tag.speed_ms)} m/s` : null);
  } else if (RESTARTS.has(tag.type)) {
    const taker = person(tag.track_id);
    if (taker) scene.rings.push(ringOf(taker, w, h, true));
    strap();
  } else if (ENTRIES.has(tag.type)) {
    const place = tag.zone && tag.attack ? toImage?.() : null;
    scene.zone = place ? zoneOf(tag.zone!, tag.attack!, now, place, w, h) : null;
    if (!scene.zone) strap();
  } else {
    // A goal, ball out of play, and anything a later model adds: said, with the ball picked out.
    if (tag.type === "goal") halo();
    strap();
  }
  return scene;
}
