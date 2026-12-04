import type { Scene } from "./analyticsGraphic";
import { TEAM_COLOUR } from "./LabVideo";
import { teamName, type Team } from "./labTypes";
import type { Calls } from "./LiveAnalytics";
import type { LiveCall } from "./liveCalls";

/* Spec 1070 (owner request 4 December 2026): the analysed video downloaded from Video Lab with what
 * the player draws over it. People, outline and ball are painted on the canvas in step with each
 * frame (analysedRecording.paintOverlay). The call layer here is one SVG per frame: the call pills
 * top right, the strap low on the left, and the player's own AnalyticsGraphic markup over the
 * whole frame. Sizes follow the frame's width as the player's follow its own width. */

type Measure = (text: string, px: number) => number;
const estimate: Measure = (text, px) => text.length * px * 0.66;
const INK = "#060a14";
const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const colourOf = (team: Team | null) => (team ? TEAM_COLOUR[team] : TEAM_COLOUR.none);
const n = (v: number) => v.toFixed(1);

function text(x: number, y: number, value: string, px: number, fill: string, weight = 800, spacing = 0) {
  return `<text x="${n(x)}" y="${n(y)}" dominant-baseline="central" font-size="${n(px)}" font-weight="${weight}" letter-spacing="${n(spacing)}" fill="${fill}">${esc(value)}</text>`;
}

/** One pill, its right edge at `right`: badge, the team with its dot, the call (as LiveAnalytics' Pill). */
function pill(call: LiveCall | null, badge: "App" | "Hudl" | "Veo", right: number, top: number, fs: number, measure: Measure): { svg: string; height: number } {
  const bfs = fs * 0.72, badgeText = badge.toUpperCase(), label = (call ? call.label : "No call").toUpperCase();
  const team = call?.team ? teamName(call.team).toUpperCase() : null;
  const badgeW = measure(badgeText, bfs) + badgeText.length * bfs * 0.14 + bfs * 1.3;
  const teamW = team ? fs * 0.62 + fs * 0.4 + measure(team, fs) : 0;
  const labelW = measure(label, fs) + label.length * fs * 0.025;
  const height = fs * 1.7, width = fs * 0.32 + badgeW + fs * 0.5 + (team ? teamW + fs * 1.0 : 0) + labelW + fs * 0.9;
  const x0 = right - width, cy = top + height / 2, parts: string[] = [];
  parts.push(`<rect x="${n(x0)}" y="${n(top + fs * 0.12)}" width="${n(width)}" height="${n(height)}" rx="${n(height / 2)}" fill="#000" fill-opacity="0.35"/>`);
  parts.push(`<rect x="${n(x0)}" y="${n(top)}" width="${n(width)}" height="${n(height)}" rx="${n(height / 2)}" fill="${INK}" fill-opacity="0.8" stroke="#fff" stroke-opacity="0.15" stroke-width="${n(fs / 16)}"/>`);
  const bx = x0 + fs * 0.32, bh = bfs * 1.68;
  parts.push(`<rect x="${n(bx)}" y="${n(cy - bh / 2)}" width="${n(badgeW)}" height="${n(bh)}" rx="${n(bh / 2)}" fill="${badge === "App" ? "#22c55e" : "#fff"}" fill-opacity="${badge === "App" ? 0.2 : 0.1}"/>`);
  parts.push(text(bx + bfs * 0.65, cy, badgeText, bfs, badge === "App" ? "#4ade80" : "#94a3b8", 800, bfs * 0.14));
  let x = bx + badgeW + fs * 0.5;
  if (team && call?.team) {
    parts.push(`<circle cx="${n(x + fs * 0.31)}" cy="${n(cy)}" r="${n(fs * 0.31)}" fill="${TEAM_COLOUR[call.team]}"/>`);
    parts.push(text(x + fs * 1.02, cy, team, fs, "#fff", 700));
    x += teamW + fs * 0.5;
    parts.push(`<rect x="${n(x)}" y="${n(cy - fs / 2)}" width="${n(Math.max(1, fs / 16))}" height="${n(fs)}" fill="#fff" fill-opacity="0.25"/>`);
    x += fs * 0.5;
  }
  parts.push(text(x, cy, label, fs, call ? "#fff" : "#94a3b8", 800, fs * 0.025));
  return { svg: `<g data-pill="${badge}">${parts.join("")}</g>`, height };
}

/** The strap, a lower third: the team on a slab of its colour, the call, a figure where there is one (as LiveAnalytics' Strap). */
function strap(call: LiveCall, s: NonNullable<Scene["strap"]>, opacity: number, w: number, h: number, measure: Measure): string {
  const fs = w * 0.0155, slant = fs * 0.55, height = fs * 2.24, x0 = w * 0.03, y = h * 0.85 - height, cy = y + height / 2;
  const team = call.team ? teamName(call.team).toUpperCase() : null, title = s.title.toUpperCase();
  const teamW = team ? fs * 0.9 + measure(team, fs) + fs * 1.4 : fs * 1.1;
  const titleW = fs * 1.25 + measure(title, fs) + fs * 1.1;
  const detailW = s.detail ? fs * 1.6 + measure(s.detail, fs) : 0;
  const tx = x0 + teamW - slant, dx = tx + titleW, parts: string[] = [];
  parts.push(`<polygon points="${n(x0)},${n(y + fs * 0.4)} ${n(dx + detailW)},${n(y + fs * 0.4)} ${n(dx + detailW)},${n(y + height + fs * 0.4)} ${n(x0)},${n(y + height + fs * 0.4)}" fill="#000" fill-opacity="0.3"/>`);
  parts.push(`<polygon points="${n(x0)},${n(y)} ${n(x0 + teamW)},${n(y)} ${n(x0 + teamW - slant)},${n(y + height)} ${n(x0)},${n(y + height)}" fill="${colourOf(call.team)}"/>`);
  parts.push(`<polygon points="${n(tx + slant)},${n(y)} ${n(dx)},${n(y)} ${n(dx)},${n(y + height)} ${n(tx)},${n(y + height)}" fill="${INK}" fill-opacity="0.9"/>`);
  if (team) parts.push(text(x0 + fs * 0.9, cy, team, fs, INK));
  parts.push(text(tx + fs * 1.25, cy, title, fs, "#fff", 800, fs * 0.025));
  if (s.detail) {
    parts.push(`<rect x="${n(dx)}" y="${n(y)}" width="${n(detailW)}" height="${n(height)}" fill="#fff" fill-opacity="0.95"/>`);
    parts.push(text(dx + fs * 0.8, cy, s.detail, fs, INK));
  }
  return `<g data-strap="" opacity="${opacity.toFixed(3)}">${parts.join("")}</g>`;
}

/** The call layer at one moment as an SVG of w x h, or null on a run with nothing to call.
 *  `graphic` is the player's AnalyticsGraphic rendered to markup (drawn under the pills and strap). */
export function callLayerSvg({ calls, scene, w, h, graphic, measure = estimate }: { calls: Calls | null; scene: Scene | null; w: number; h: number; graphic?: string | null; measure?: Measure }): string | null {
  if (!calls) return null;
  const fs = w * 0.015, right = w * 0.975, parts: string[] = [];
  if (graphic) parts.push(graphic);
  const app = pill(calls.app, "App", right, h * 0.04, fs, measure);
  parts.push(app.svg);
  if (calls.reference) parts.push(pill(calls.reference, calls.reference.source === "hudl" ? "Hudl" : "Veo", right, h * 0.04 + app.height + fs * 0.45, fs, measure).svg);
  if (calls.app && scene?.strap) parts.push(strap(calls.app, scene.strap, scene.opacity, w, h, measure));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="${esc(FONT)}">${parts.join("")}</svg>`;
}

/**
 * Pictures of the call layer for a recording that runs on the video's frame clock. An SVG is drawn
 * into a picture off that clock, so each one is asked for a few frames ahead: the video gives each
 * frame's exact time, so the picture for it is normally ready when the frame comes. When it is not,
 * the ready picture drawn for the latest time up to that frame is used. Times are taken to the millisecond, so a frame's time and the time
 * foreseen for it give the same picture. Only `keep` pictures are held (each is a whole frame).
 */
export function rasterAhead<I>({ svgAt, raster, ahead = 3, keep = 8, close }: {
  svgAt: (time: number) => string | null; raster: (svg: string) => Promise<I>; ahead?: number; keep?: number; close?: (image: I) => void;
}) {
  // Each picture with the latest frame time it was drawn for: a miss falls back on the nearest earlier one.
  const ready = new Map<string, { image: I; time: number }>(), pending = new Set<string>();
  let last: I | null = null, previous: number | null = null, step = 0;
  const ms = (t: number) => Math.round(t * 1000) / 1000;
  const trim = () => {
    for (const [key, entry] of ready) {
      if (ready.size <= keep) break;
      if (entry.image === last) continue;
      ready.delete(key);
      close?.(entry.image);
    }
  };
  const want = (svg: string | null, time: number) => {
    if (svg === null || ready.has(svg) || pending.has(svg)) return;
    pending.add(svg);
    raster(svg).then(image => { pending.delete(svg); ready.set(svg, { image, time }); trim(); }, () => { pending.delete(svg); });
  };
  /** The ready picture drawn for the latest time up to `now` (seen on a real run: falling back on
   *  the first one ever drawn kept a goal kick's strap up long after it ended). */
  const nearest = (now: number): I | null => {
    let best: { image: I; time: number } | null = null;
    for (const entry of ready.values()) if (entry.time <= now + 0.001 && (!best || entry.time > best.time)) best = entry;
    return best?.image ?? last;
  };
  return {
    /** The picture for the frame at `time`, or the last one when it is not ready; null with nothing to call. */
    at(time: number): I | null {
      const now = ms(time);
      if (previous !== null && now - previous > 0.001 && now - previous < 0.5) step = ms(now - previous);
      previous = now;
      if (step > 0) for (let k = 1; k <= ahead; k++) { const t = ms(now + k * step); want(svgAt(t), t); }
      const svg = svgAt(now);
      if (svg === null) { last = null; return null; }
      const entry = ready.get(svg);
      if (entry === undefined) { want(svg, now); return (last = nearest(now)); }
      ready.delete(svg); ready.set(svg, { image: entry.image, time: Math.max(entry.time, now) }); // most recently used last
      last = entry.image;
      return entry.image;
    },
    size: () => ready.size,
    /** Lets go of every picture (the recording has ended). */
    clear() { for (const entry of ready.values()) close?.(entry.image); ready.clear(); last = null; },
  };
}

/** An SVG as a picture the canvas can draw (the browser). */
export async function svgPicture(svg: string): Promise<CanvasImageSource> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return typeof createImageBitmap === "function" ? await createImageBitmap(img) : img;
  } finally {
    URL.revokeObjectURL(url);
  }
}
