import type { HudlTag } from "../components/videoLab/hudlTags";
import type { VeoTags } from "../components/videoLab/labTypes";
import { activeNotes } from "../components/match/NoteLayer";
import { broadcastCallAt, broadcastPieces, clockSlabWidth, kickOffOf, matchClock, pieceSvg, scoreAt, type BroadcastGraphic } from "./broadcast";
import { drawingSvg } from "./drawing";
import type { Goal } from "./goals";
import type { MomentNote } from "./viewerState";

/* Spec 1050 (owner request 4 December 2026): download a match with its graphics burned in.
 * The browser draws every distinct graphic once, with the same code as the screen and
 * Screenshot, and says when each shows; the desktop helper overlays them on the downloaded
 * match with ffmpeg. Four layers, in drawing order: the score bug (without its clock), the clock
 * (it changes every second, so it is its own small image), the moment strap, saved drawings. */

export type Span<T> = { from: number; to: number; value: T };
type Measure = (text: string, px: number) => number;

/** Seconds between looks at the graphics: a change shows within this of when it happens. */
const STEP = 0.25;

/** The value at each step from 0 to `duration`, equal neighbours joined: spans covering the
 *  whole match from 0, without gaps. */
export function spansOf<T>(duration: number, at: (t: number) => T, key: (v: T) => string, step = STEP): Span<T>[] {
  const out: (Span<T> & { key: string })[] = [];
  for (let i = 0; i * step < duration; i++) {
    const t = i * step, value = at(t), k = key(value), last = out.at(-1);
    if (last && last.key === k) continue;
    if (last) last.to = t;
    out.push({ from: t, to: duration, value, key: k });
  }
  return out.map(({ from, to, value }) => ({ from, to, value }));
}

export type ExportInput = {
  duration: number; ours: string; theirs: string;
  goals: Pick<Goal, "side" | "time_s" | "ball_in_s">[];
  tags: { hudl?: HudlTag[]; veo?: VeoTags };
  halves?: number[][] | null; notes?: MomentNote[];
  crests?: BroadcastGraphic["crests"]; measure?: Measure;
};
export type ExportImage = { svg: string; w: number; h: number };
export type ExportLayer = { x: number; y: number; spans: [number, number, number][] };
export type ExportPlan = { images: ExportImage[]; layers: ExportLayer[] };

const r3 = (v: number) => Math.round(v * 1000) / 1000;

export function graphicsPlan(input: ExportInput): ExportPlan {
  const { duration, ours, theirs, goals, tags, halves, notes, crests, measure } = input;
  const images: ExportImage[] = [];
  const layers: ExportLayer[] = [];
  const layer = <T>(spans: Span<T>[], draw: (v: T) => { key: string; svg: string; w: number; h: number }, at: { x: number; y: number }) => {
    const seen = new Map<string, number>();
    layers.push({ ...at, spans: spans.map((s) => {
      const d = draw(s.value);
      let i = seen.get(d.key);
      if (i === undefined) { i = images.length; images.push({ svg: d.svg, w: d.w, h: d.h }); seen.set(d.key, i); }
      return [r3(s.from), r3(s.to), i];
    }) });
  };
  const clocks = spansOf(duration, (t) => matchClock(t, halves), (v) => v);
  const slab = clockSlabWidth(clocks.map((c) => c.value), measure);
  const base = (over: Partial<BroadcastGraphic>): BroadcastGraphic =>
    ({ ours, theirs, score: { ours: 0, theirs: 0 }, clock: "", call: null, crests, ...over });
  const pieces = (over: Partial<BroadcastGraphic>) => broadcastPieces(base(over), measure, slab);
  const fixed = pieces({});

  const scores = spansOf(duration, (t) => scoreAt(goals, t), (v) => `${v.ours}-${v.theirs}`);
  layer(scores, (score) => ({ key: `${score.ours}-${score.theirs}`, svg: pieceSvg(pieces({ score }).bug, fixed.bugBox), w: fixed.bugBox.w, h: fixed.bugBox.h }), fixed.bugBox);
  layer(clocks, (clock) => ({ key: clock, svg: pieceSvg(pieces({ clock }).clock, fixed.clockBox), w: fixed.clockBox.w, h: fixed.clockBox.h }), fixed.clockBox);
  const kickOff = kickOffOf(halves);
  const calls = spansOf(duration, (t) => broadcastCallAt(tags, t, kickOff), (c) => (c ? `${c.team}|${c.label}` : ""));
  layer(calls, (c) => {
    const call = c && { label: c.label, team: c.team, name: c.team === "own" ? ours : c.team === "opponent" ? theirs : undefined };
    return { key: c ? `${c.team}|${c.label}` : "", svg: pieceSvg(pieces({ call }).strap, fixed.strapBox), w: fixed.strapBox.w, h: fixed.strapBox.h };
  }, fixed.strapBox);
  const drawn = (notes ?? []).filter((n) => n.shapes.length || n.text.trim());
  if (drawn.length) {
    const shown = spansOf(duration, (t) => activeNotes(drawn, t), (ns) => ns.map((n) => n.moment_id).join("|"));
    layer(shown, (ns) => ({ key: ns.map((n) => n.moment_id).join("|"),
      svg: drawingSvg(ns.flatMap((n) => n.shapes), ns.map((n) => n.text).filter(Boolean).join(" · ")), w: 1920, h: 1080 }), { x: 0, y: 0 });
  }
  return { images, layers };
}

export type GraphicsPayload = { images: string[]; layers: ExportLayer[] };

/** Each image drawn once (as base64 PNG) by `raster`, in order. */
export async function graphicsPayload(plan: ExportPlan, raster: (svg: string, w: number, h: number) => Promise<string>,
  onProgress?: (done: number, total: number) => void): Promise<GraphicsPayload> {
  const images: string[] = [];
  for (const [i, image] of plan.images.entries()) {
    images.push(await raster(image.svg, image.w, image.h));
    if (i % 50 === 0) onProgress?.(i, plan.images.length);
  }
  return { images, layers: plan.layers };
}

/** An SVG as a PNG of w x h, base64 without the data URL prefix (the browser). */
export async function svgToPng(svg: string, w: number, h: number): Promise<string> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => { img.onload = () => resolve(); img.onerror = () => reject(new Error("A graphic could not be drawn.")); img.src = url; });
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("This browser cannot draw the graphics.");
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL("image/png").slice("data:image/png;base64,".length);
  } finally {
    URL.revokeObjectURL(url);
  }
}
