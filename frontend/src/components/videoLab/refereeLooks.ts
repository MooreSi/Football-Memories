import { type KitPrototype } from "./kits";
import type { Observation } from "./labTypes";
import { labDistance, type Stretch } from "./officials";
import type { PitchSample, VeoGeometry } from "./veoPitch";

/* App spec 2090: what is measured about somebody on the pitch, for the trained weights that tell the referee.
 *
 * Everybody's whole-pitch stretches (one shirt colour each) are taken ten seconds at a time. Each piece is described by
 * how tall he is beside everybody else then, how he moves, where he works, his colour against both kits and everybody
 * else's, and who is near him. The weights (`refereeWeights.json`) were trained on these very numbers: change one here and
 * they must be trained again. */

type Size = { length_m: number; width_m: number };
export type Piece = { stretch: number; track: number; from: number; to: number; x: number[] };
/** Where the camera stands, in pitch metres, and how high. */
export type Eye = { x: number; y: number; up: number };

export const PIECE_S = 10;
const ABOUT_S = 10, STEP_S = 3, STILL_MS = 0.35, SAME_LAB = 14, EDGE = 0.012, CROWD = 5;
export const LOOKS = ["tall", "tallKnown", "tallSpread", "pace", "still", "depth", "outside", "rangeX", "rangeY", "own", "opponent", "kitGap", "light", "chroma", "sameNow", "sameEver", "nearest", "nearKit", "offPlay", "long", "midpitch", "endline"] as const;

const middle = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };
const mean = (v: number[]) => v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
const sd = (v: number[]) => { const m = mean(v); return Math.sqrt(mean(v.map(a => (a - m) ** 2))); };
const tick = (t: number) => Math.round(t * 3);

/** Heights in the picture, each against the middle one of everybody seen at that moment, distance allowed for. */
export function heights(parts: Stretch[], rows: Pick<Observation, "track_id" | "time_s" | "image_box">[], eye: Eye): Map<PitchSample, number> {
  const box = new Map<string, number[]>();
  for (const r of rows) if (r.image_box) box.set(`${r.track_id}|${tick(r.time_s)}`, r.image_box);
  const at = new Map<number, [PitchSample, number][]>();
  for (const p of parts) for (const s of p.samples) {
    const b = s.follow === null ? undefined : box.get(`${s.follow}|${tick(s.t)}`);
    if (!b || b[0] < EDGE || b[2] > 1 - EDGE || b[1] < EDGE || b[3] > 1 - EDGE) continue; // cut off by the picture's edge
    const tall = (b[3] - b[1]) * Math.hypot(s.x - eye.x, s.y - eye.y, eye.up), k = tick(s.t), held = at.get(k);
    if (held) held.push([s, tall]); else at.set(k, [[s, tall]]);
  }
  const out = new Map<PitchSample, number>();
  for (const seen of at.values()) if (seen.length >= CROWD) { const m = middle(seen.map(v => v[1])); for (const [s, tall] of seen) out.set(s, tall / m); }
  return out;
}

/** Every stretch in pieces of about ten seconds, each measured with the ten seconds of that stretch on either side. */
export function refereeLooks(parts: Stretch[], size: Size, kits: KitPrototype[], tall: Map<PitchSample, number>): Piece[] {
  const { length_m: L, width_m: W } = size, kit = (team: string) => kits.filter(k => k.team === team && k.role === "player" && k.lab.length >= 3).map(k => k.lab);
  const own = kit("own"), opponent = kit("opponent"), near = (lab: number[], labs: number[][]) => Math.min(60, ...labs.map(k => labDistance(lab, k)));
  const on = (s: PitchSample) => s.x > -1 && s.x < L + 1 && s.y > -1 && s.y < W + 1;
  const now = new Map<number, { i: number; s: PitchSample }[]>();
  parts.forEach((p, i) => { for (const s of p.samples) if (on(s)) { const k = tick(s.t), held = now.get(k); if (held) held.push({ i, s }); else now.set(k, [{ i, s }]); } });
  const shade = parts.map(p => p.lab), kitOf = shade.map(l => l ? [near(l, own), near(l, opponent)] : [60, 60]);
  const seconds = parts.map(p => p.samples.length / 3), all = seconds.reduce((a, b, i) => a + (shade[i] ? b : 0), 0) || 1;
  const like = (i: number, j: number) => !!shade[i] && !!shade[j] && labDistance(shade[i]!, shade[j]!) <= SAME_LAB;
  const out: Piece[] = [];
  parts.forEach((p, i) => {
    const lab = shade[i]; if (!lab || !p.samples.length) return;
    const first = p.samples[0].t, last = p.samples[p.samples.length - 1].t, n = Math.max(1, Math.round((last - first) / PIECE_S));
    const ever = parts.reduce((a, _, j) => a + (j !== i && like(i, j) ? seconds[j] : 0), 0) / all;
    for (let k = 0; k < n; k++) {
      const from = first + (last - first) * k / n, to = first + (last - first) * (k + 1) / n;
      const mine = p.samples.filter(s => s.t >= from - 1e-6 && s.t <= to + 1e-6), about = p.samples.filter(s => s.t >= from - ABOUT_S && s.t <= to + ABOUT_S);
      if (!mine.length) continue;
      const steps: number[] = []; let a = 0;
      for (let b = 1; b < about.length; b++) { const dt = about[b].t - about[a].t; if (dt < STEP_S) continue; if (dt <= STEP_S + 2) steps.push(Math.hypot(about[b].x - about[a].x, about[b].y - about[a].y) / dt); a = b; }
      const in_ = (s: PitchSample) => Math.min(s.y, W - s.y, s.x + 2, L - s.x + 2), high = about.map(s => tall.get(s)).filter((v): v is number => v !== undefined);
      const same: number[] = [], gap: number[] = [], kitted: number[] = [], off: number[] = [];
      for (const s of mine) {
        const others = (now.get(tick(s.t)) ?? []).filter(o => o.i !== i); if (!others.length) continue;
        same.push(others.filter(o => like(i, o.i)).length);
        const d = others.map(o => Math.hypot(o.s.x - s.x, o.s.y - s.y)); gap.push(Math.min(15, ...d));
        kitted.push(Math.min(15, ...d.filter((_, q) => Math.min(...kitOf[others[q].i]) <= SAME_LAB)));
        off.push(Math.hypot(s.x - middle(others.map(o => o.s.x)), s.y - middle(others.map(o => o.s.y))));
      }
      const [o, q] = kitOf[i];
      out.push({ stretch: i, track: p.track, from, to, x: [
        high.length >= 3 ? middle(high) : 1, Math.min(1, high.length / 15), high.length >= 3 ? sd(high) : 0, Math.min(4, mean(steps)), steps.length ? steps.filter(v => v < STILL_MS).length / steps.length : .5,
        Math.max(-5, Math.min(12, middle(about.map(in_)))), mean(about.map(s => in_(s) < 0 ? 1 : 0)), Math.min(20, sd(about.map(s => s.x))), Math.min(12, sd(about.map(s => s.y))),
        o, q, Math.min(o, q), lab[0] / 100, Math.hypot(lab[1] - 128, lab[2] - 128) / 10, Math.min(5, mean(same)), Math.min(.5, ever), mean(gap), mean(kitted), Math.min(30, mean(off)),
        Math.log1p(last - first), mean(mine.map(s => Math.abs(s.y / W - .5))), mean(mine.map(s => Math.min(s.x, L - s.x))) / L,
      ] });
    }
  });
  return out;
}

/** Where Veo's camera stands (world: origin at the pitch centre, y down, z away); undefined without its calibration. */
export function cameraEye(g: VeoGeometry | undefined): Eye | undefined {
  const c = g?.view?.camera_m;
  return g && Array.isArray(c) && c.length === 3 && c.every(Number.isFinite) && c[1] < 0 ? { x: g.pitch.length_m / 2 + c[0], y: g.pitch.width_m / 2 + c[2], up: -c[1] } : undefined;
}
