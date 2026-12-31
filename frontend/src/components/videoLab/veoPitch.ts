import type { PitchPoint, PitchSource } from "./livePitch";
import type { KitPrototype } from "./kits";

/* App spec 880: a whole-pitch Veo run. Veo's own calibration gives every follow-cam frame's
 * ground homography (veo_geometry.json: pitch metres -> fraction of the frame), so positions are
 * exact with no marking; the panorama gives everyone on the pitch as pitch tracks in metres
 * (pitch_tracks.json), each sample naming the follow-cam person it was linked to at that moment.
 * Pitch coordinates follow livePitch: x from the left goal line, y from the near touchline. */
export type VeoGeometry = { version: number; pitch: { length_m: number; width_m: number }; first_frame: number; frames: number; fps: number; follow: { width: number; height: number; ground: number[][] }; view: { width: number; height: number; pitch_lines: number[][][]; projection?: string; camera_m?: number[]; theta0?: number; phi0?: number; focal?: number } };
export type PitchTracks = { version: number; sample_fps: number; pitch?: { length_m: number; width_m: number }; fields: string[]; tracks: { id: number; kind: string; samples: (number | null)[][] }[] };
export type PitchSample = { t: number; x: number; y: number; vx: number; vy: number; follow: number | null; lab: number[] | null };
export type PitchPerson = { id: number; samples: PitchSample[] };

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
/** How close (seconds) a pitch sample must be to count as "at this moment". */
const NEAR_S = 0.5;

export function isVeoGeometry(v: unknown): v is VeoGeometry {
  const g = v as VeoGeometry;
  return !!g && typeof g === "object" && num(g.fps) && g.fps > 0 && !!g.pitch && num(g.pitch.length_m) && num(g.pitch.width_m)
    && !!g.follow && Array.isArray(g.follow.ground) && g.follow.ground.length > 0 && g.follow.ground.every(h => Array.isArray(h) && h.length === 9)
    && !!g.view && num(g.view.width) && num(g.view.height) && Array.isArray(g.view.pitch_lines);
}

export function isPitchTracks(v: unknown): v is PitchTracks {
  const p = v as PitchTracks;
  return !!p && typeof p === "object" && Array.isArray(p.fields) && ["t", "x_m", "y_m", "view_x", "view_y", "follow_track"].every(f => p.fields.includes(f)) && Array.isArray(p.tracks);
}

function invert(h: number[]): number[] | null {
  const [a, b, c, d, e, f, g, i, k] = h;
  const A = e * k - f * i, B = -(d * k - f * g), C = d * i - e * g;
  const det = a * A + b * B + c * C;
  if (!Number.isFinite(det) || Math.abs(det) < 1e-15) return null;
  return [A / det, -(b * k - c * i) / det, (b * f - c * e) / det, B / det, (a * k - c * g) / det, -(a * f - c * d) / det, C / det, -(a * i - b * g) / det, (a * e - b * d) / det];
}

/** Spec 2470: the touchline Veo's camera stands by, y = 0 ("low") or y = width ("high"); its eye is camera_m[2] across from the centre. */
export function nearSide(g: VeoGeometry): "low" | "high" | undefined {
  const c = g.view.camera_m;
  if (!c || c.length < 3 || !Number.isFinite(c[2]) || c[2] === 0) return undefined;
  return c[2] < 0 ? "low" : "high";
}

/** Follow-cam image points (fractions of the frame) to pitch metres with that frame's own homography. */
export function veoSource(g: VeoGeometry): PitchSource {
  const inverses = new Map<number, number[] | null>();
  return {
    exact: true,
    project: (time, [u, v]) => {
      const frame = Math.min(g.follow.ground.length - 1, Math.max(0, Math.round(time * g.fps)));
      if (!inverses.has(frame)) inverses.set(frame, invert(g.follow.ground[frame]));
      const m = inverses.get(frame);
      if (!m) return null;
      const w = m[6] * u + m[7] * v + m[8];
      if (!(Math.abs(w) > 1e-12)) return null;
      const p: [number, number] = [(m[0] * u + m[1] * v + m[2]) / w, (m[3] * u + m[4] * v + m[5]) / w];
      return p.every(Number.isFinite) ? p : null;
    },
  };
}

/** The people (not balls) of a run's pitch tracks, read by field name. */
export function pitchPeople(p: PitchTracks): PitchPerson[] {
  const at = (name: string) => p.fields.indexOf(name);
  const [t, x, y, vx, vy, L, a, b, follow] = ["t", "x_m", "y_m", "view_x", "view_y", "L", "a", "b", "follow_track"].map(at);
  return p.tracks.filter(tr => tr.kind === "person").map(tr => ({
    id: tr.id,
    samples: tr.samples.filter(s => num(s[t]) && num(s[x]) && num(s[y])).map(s => ({
      t: s[t] as number, x: s[x] as number, y: s[y] as number, vx: (s[vx] as number) ?? NaN, vy: (s[vy] as number) ?? NaN,
      follow: num(s[follow]) ? (s[follow] as number) : null,
      lab: L >= 0 && num(s[L]) && num(s[a]) && num(s[b]) ? [s[L] as number, s[a] as number, s[b] as number] : null,
    })),
  })).filter(tr => tr.samples.length > 0);
}

export function pitchPaths(people: PitchPerson[]): Map<number, PitchPoint[]> {
  return new Map(people.map(p => [p.id, p.samples.map(s => ({ time_s: s.t, x: s.x, y: s.y }))]));
}

function nearest(samples: PitchSample[], t: number): number {
  let lo = 0, hi = samples.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (samples[mid].t < t) lo = mid + 1; else hi = mid; }
  return lo > 0 && Math.abs(samples[lo - 1].t - t) <= Math.abs(samples[lo].t - t) ? lo - 1 : lo;
}

/** The follow-cam person a pitch track is linked to: at this moment (`now`), else the last one it
 * was linked to before (a fainter, older guess); null when it never was. */
export function linkAt(person: PitchPerson, t: number): { follow: number | null; now: boolean } {
  const s = person.samples;
  if (!s.length) return { follow: null, now: false };
  const i = nearest(s, t);
  if (Math.abs(s[i].t - t) <= NEAR_S && s[i].follow !== null) return { follow: s[i].follow, now: true };
  for (let k = i; k >= 0; k--) if (s[k].follow !== null && s[k].t <= t + NEAR_S) return { follow: s[k].follow, now: false };
  return { follow: null, now: false };
}

/** Which pitch track each follow-cam person is at this moment (not an older link; see linkAt). */
export function linkedNow(people: PitchPerson[], t: number): Map<number, number> {
  const out = new Map<number, number>();
  for (const { id, samples: s } of people) {
    if (!s.length || t < s[0].t - NEAR_S || t > s[s.length - 1].t + NEAR_S) continue;
    const near = s[nearest(s, t)];
    if (near.follow !== null && Math.abs(near.t - t) <= NEAR_S && !out.has(near.follow)) out.set(near.follow, id);
  }
  return out;
}

/** App spec 1690: the pitch track a follow-cam person is on at a moment, or was or will be within LINK_S of it, and
 * when: links blink, and a pass is often struck in a blink. For saying who did something, never for drawing. */
const LINK_S = 1;
export function linkedNear(people: PitchPerson[], follow: number, t: number): { track: number; t: number } | null {
  let best: { track: number; t: number } | null = null;
  for (const { id, samples: s } of people) {
    if (!s.length || t < s[0].t - LINK_S || t > s[s.length - 1].t + LINK_S) continue;
    const i = nearest(s, t);
    for (const step of [-1, 1]) for (let k = i; k >= 0 && k < s.length && Math.abs(s[k].t - t) <= LINK_S; k += step)
      if (s[k].follow === follow) { if (!best || Math.abs(s[k].t - t) < Math.abs(best.t - t)) best = { track: id, t: s[k].t }; break; }
  }
  return best;
}

/** Everyone's spot in the whole-pitch view (view pixels) at a moment, between samples. */
export function viewPointsAt(people: PitchPerson[], t: number): { id: number; x: number; y: number }[] {
  const out: { id: number; x: number; y: number }[] = [];
  for (const p of people) {
    const s = p.samples;
    if (!s.length || t < s[0].t - NEAR_S || t > s[s.length - 1].t + NEAR_S) continue;
    let i = nearest(s, t);
    if (s[i].t > t && i > 0) i -= 1;
    const a = s[i], b = s[Math.min(i + 1, s.length - 1)];
    if (!num(a.vx) || !num(a.vy)) continue;
    if (b === a || b.t - a.t > 1.5 || t <= a.t || !num(b.vx)) {
      if (Math.abs(a.t - t) <= NEAR_S) out.push({ id: p.id, x: a.vx, y: a.vy });
      continue;
    }
    const f = Math.min(1, (t - a.t) / (b.t - a.t));
    out.push({ id: p.id, x: a.vx + (b.vx - a.vx) * f, y: a.vy + (b.vy - a.vy) * f });
  }
  return out;
}

/** A player kit the colour clearly belongs to (within 20 Lab units, lightness weighted 0.25, and
 * 1.5 times nearer than any other taught kit), else undefined. */
export function teamFromKit(lab: number[] | null, kits: KitPrototype[]): KitPrototype | undefined {
  if (!lab) return undefined;
  const scored = kits.filter(k => k.team && (k.role === "player" || k.role === "goalkeeper") && k.lab.length >= 3)
    .map(k => ({ k, d: Math.hypot(0.25 * (lab[0] - k.lab[0]), lab[1] - k.lab[1], lab[2] - k.lab[2]) })).sort((a, b) => a.d - b.d);
  if (!scored.length || scored[0].d > 20) return undefined;
  if (scored[1] && scored[1].k.team !== scored[0].k.team && scored[0].d * 1.5 >= scored[1].d) return undefined;
  return scored[0].k;
}

/** Distance and top speed (1-second steps) along a pitch path; steps faster than a sprint
 * (12 m/s, a swapped track) or over a 1.5 s gap are left out. */
export function pathMovement(path: PitchPoint[]): { distance_m: number; top_speed_ms: number; seconds: number } {
  let distance = 0, top = 0, seconds = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], dt = b.time_s - a.time_s;
    if (!(dt > 0) || dt > 1.5) continue;
    const d = Math.hypot(b.x - a.x, b.y - a.y), v = d / dt;
    if (v > 12) continue;
    distance += d; seconds += dt;
    if (dt >= 0.9) top = Math.max(top, v);
  }
  return { distance_m: distance, top_speed_ms: top, seconds };
}

/** A pitch track's torso colour (L, a, b) at a moment, if a sample is that close. */
export function labAt(person: PitchPerson, t: number): number[] | null {
  const s = person.samples;
  if (!s.length) return null;
  const i = nearest(s, t);
  return Math.abs(s[i].t - t) <= NEAR_S ? s[i].lab : null;
}
