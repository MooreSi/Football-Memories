/** The broadcast stinger between two moments of a highlight reel (specs 1310 and 2100).
 *
 *  It is drawn once as still artwork: a slanted plate in the club's colours, wider than the frame; the crest and
 *  name; and a soft streak of light. The helper moves those over both moments frame by frame, with motion blur
 *  (`reel_transitions.py`, which holds the same sizes and times). It was a recording made in real time, so a busy
 *  browser dropped frames out of it. Original artwork only. */
import { FONT, H, W, clamp, ease, rand, setSpacing } from "./reelDraw";

export const STINGER_SECONDS = 1.4;
type Box = { w: number; h: number; x: number; y: number };
const PLATE: Box = { w: 3700, h: H, x: 0, y: 0 };
const LOCKUP: Box = { w: 1600, h: H, x: 0, y: H };
const GLINT: Box = { w: 900, h: H, x: 1700, y: H };
const DRIFT = 220, SWEEP = 2620;
/** The plate leans forwards, the way it moves: its top is this share of the height ahead of its foot. */
const LEAN = 0.32;

export type StingerColours = { deep: string; main: string; accent: string };
const NAVY: StingerColours = { deep: "#071130", main: "#1d4ed8", accent: "#22d3ee" };

const hsl = (h: number, s: number, l: number) => `hsl(${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%)`;

/** The colours of a crest's pixels (RGBA): its strongest colour, and a second that is clearly another one. A crest in
 *  black and white, or none, has the app's navy. */
export function coloursOf(pixels: ArrayLike<number>): StingerColours {
  const bins = Array.from({ length: 24 }, () => ({ weight: 0, s: 0, l: 0 }));
  let seen = 0;
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    seen++;
    const [r, g, b] = [pixels[i] / 255, pixels[i + 1] / 255, pixels[i + 2] / 255];
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    if (s < 0.3 || l < 0.12 || l > 0.9) continue;
    const h = (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
    const bin = bins[Math.floor(h / 15) % 24];
    bin.weight += s; bin.s += s * s; bin.l += l * s;
  }
  const order = bins.map((b, i) => ({ ...b, hue: i * 15 + 7.5 })).sort((a, b) => b.weight - a.weight);
  const first = order[0];
  if (!seen || first.weight < seen * 0.04) return NAVY;
  const apart = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
  const second = order.find((b) => b.weight > first.weight * 0.12 && apart(b.hue, first.hue) >= 40);
  const sat = (b: typeof first) => clamp(b.s / b.weight) * 100, light = (b: typeof first) => clamp(b.l / b.weight) * 100;
  // White words sit on the plate, so it is never bright: yellow and navy is a navy plate, red and navy a red one.
  const glare = bright(first.hue, sat(first), 50);
  const swap = second !== undefined && glare > 0.28 && bright(second.hue, sat(second), 50) < glare * 0.5;
  const ground = swap ? second : first, other = swap ? first : second;
  const s = Math.max(45, sat(ground));
  let l = Math.min(42, Math.max(26, light(ground)));
  while (l > 18 && bright(ground.hue, s, l) > 0.2) l -= 1;
  return { deep: hsl(ground.hue, Math.min(70, s), 8), main: hsl(ground.hue, s, l), accent: other ? hsl(other.hue, Math.max(60, sat(other)), 58) : hsl(ground.hue, Math.max(55, sat(ground)), 64) };
}

/** How light a colour looks, 0 to 1 (relative luminance). */
function bright(h: number, s: number, l: number): number {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const of = (n: number) => { const k = (n + h / 30) % 12, v = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * of(0) + 0.7152 * of(8) + 0.0722 * of(4);
}

export function crestColours(crest: HTMLImageElement | null | undefined): StingerColours {
  if (!crest) return NAVY;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return NAVY;
    ctx.drawImage(crest, 0, 0, 64, 64);
    return coloursOf(ctx.getImageData(0, 0, 64, 64).data);
  } catch { return NAVY; }
}

/** Many club crests are saved as a picture on a plain square. The part of it that is not background, and the
 *  background's colour; null for one that is cut out already. */
function onSquare(crest: HTMLImageElement): { x: number; y: number; w: number; h: number; colour: string } | null {
  const w = crest.naturalWidth, h = crest.naturalHeight, scale = Math.min(1, 256 / Math.max(w, h)), cw = Math.round(w * scale), ch = Math.round(h * scale);
  if (!cw || !ch) return null;
  const canvas = document.createElement("canvas");
  canvas.width = cw; canvas.height = ch;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(crest, 0, 0, cw, ch);
  const box = plainBackground(ctx.getImageData(0, 0, cw, ch).data, cw, ch);
  return box && { x: box.x / scale, y: box.y / scale, w: box.w / scale, h: box.h / scale, colour: box.colour };
}

/** The same over RGBA pixels: opaque corners of one colour are a background. One may differ: a watermark sits in a corner. */
export function plainBackground(px: ArrayLike<number>, w: number, h: number): { x: number; y: number; w: number; h: number; colour: string } | null {
  const at = (x: number, y: number) => (y * w + x) * 4, corners = [at(0, 0), at(w - 1, 0), at(w - 1, h - 1), at(0, h - 1)];
  const apart = (i: number, from: number) => Math.abs(px[i] - px[from]) + Math.abs(px[i + 1] - px[from + 1]) + Math.abs(px[i + 2] - px[from + 2]);
  const first = corners.find((c) => corners.filter((i) => px[i + 3] >= 250 && apart(i, c) <= 36).length >= 3);
  if (first === undefined || corners.some((i) => px[i + 3] < 250)) return null;
  const far = (i: number) => apart(i, first);
  // A row or column with a stray mark (a watermark, noise in a JPEG) is still background.
  const cols = new Array<number>(w).fill(0), rows = new Array<number>(h).fill(0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (far(at(x, y)) > 90) { cols[x]++; rows[y]++; }
  const ends = (n: number[], least: number) => [n.findIndex((v) => v > least), n.length - 1 - [...n].reverse().findIndex((v) => v > least)];
  const [x0, x1] = ends(cols, h * 0.06), [y0, y1] = ends(rows, w * 0.06);
  if (x0 < 0 || y0 < 0) return null;
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, colour: `rgb(${px[first]},${px[first + 1]},${px[first + 2]})` };
}

/** A leaning band across the full height, its foot from `x`. */
function band(ctx: CanvasRenderingContext2D, x: number, width: number) {
  const lean = H * LEAN;
  ctx.beginPath(); ctx.moveTo(x + lean, 0); ctx.lineTo(x + lean + width, 0); ctx.lineTo(x + width, H); ctx.lineTo(x, H); ctx.closePath();
}

/** Lit from above, as a solid thing would be. */
function shade(ctx: CanvasRenderingContext2D, colour: string) {
  ctx.fillStyle = colour; ctx.fill();
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "rgba(255,255,255,0.22)"); g.addColorStop(0.35, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(0,0,0,0.32)");
  ctx.fillStyle = g; ctx.fill();
}

function plate(ctx: CanvasRenderingContext2D, c: StingerColours) {
  const lean = H * LEAN, left = 330, right = PLATE.w - 330 - lean, wide = right - left;
  // The shadow it throws on the film.
  ctx.save(); ctx.shadowColor = "rgba(0,0,0,0.75)"; ctx.shadowBlur = 90; band(ctx, left, wide); ctx.fillStyle = c.deep; ctx.fill(); ctx.restore();
  ctx.save(); band(ctx, left, wide); ctx.clip();
  const g = ctx.createLinearGradient(left, 0, right + lean, 0);
  g.addColorStop(0, c.main); g.addColorStop(0.22, c.deep); g.addColorStop(0.5, c.main); g.addColorStop(0.78, c.deep); g.addColorStop(1, c.main);
  ctx.fillStyle = g; ctx.fillRect(0, 0, PLATE.w, H);
  const pool = ctx.createRadialGradient(PLATE.w / 2, H * 0.45, 60, PLATE.w / 2, H * 0.45, 1150);
  pool.addColorStop(0, "rgba(255,255,255,0.13)"); pool.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = pool; ctx.fillRect(0, 0, PLATE.w, H);
  // Broad leaning facets, then fine rules: depth without noise, so it encodes cleanly.
  const next = rand(2100);
  for (let x = left - lean; x < right; ) {
    const width = 90 + next() * 260;
    band(ctx, x, width); ctx.fillStyle = next() > 0.5 ? `rgba(255,255,255,${0.025 + next() * 0.05})` : `rgba(0,0,0,${0.05 + next() * 0.12})`; ctx.fill();
    x += width;
  }
  ctx.strokeStyle = "rgba(255,255,255,0.05)"; ctx.lineWidth = 2;
  for (let x = left - lean; x < right; x += 38) { ctx.beginPath(); ctx.moveTo(x + lean, 0); ctx.lineTo(x, H); ctx.stroke(); }
  const v = ctx.createLinearGradient(0, 0, 0, H);
  v.addColorStop(0, "rgba(0,0,0,0.35)"); v.addColorStop(0.3, "rgba(0,0,0,0)"); v.addColorStop(0.7, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.5)");
  ctx.fillStyle = v; ctx.fillRect(0, 0, PLATE.w, H);
  ctx.restore();
  // Both edges the same, so it leaves as it came: the accent, a white line, a slab, and a thin blade of its own ahead.
  for (const side of [1, -1] as const) {
    const at = (from: number, width: number) => side > 0 ? right + from : left - from - width;
    for (const [from, width, colour] of [[-190, 120, c.main], [-64, 14, "#ffffff"], [-42, 76, c.accent], [62, 30, c.main], [112, 10, c.accent]] as const) {
      band(ctx, at(from, width), width); shade(ctx, colour);
    }
  }
}

function lockup(ctx: CanvasRenderingContext2D, name: string, crest: HTMLImageElement | null | undefined, c: StingerColours) {
  const cx = LOCKUP.w / 2, text = name.toUpperCase();
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const size = 430, cy = 400;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.6)"; ctx.shadowBlur = 60; ctx.shadowOffsetY = 18;
  const square = crest ? onSquare(crest) : null;
  if (crest && square) {
    // On a disc of its own background, so only background is lost at the corners.
    const r = size * 0.5, fit = (r * 1.84) / Math.max(square.w, square.h), w = square.w * fit, h = square.h * fit;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = square.colour; ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.save(); ctx.clip(); ctx.drawImage(crest, square.x, square.y, square.w, square.h, cx - w / 2, cy - h / 2, w, h); ctx.restore();
    ctx.lineWidth = 8; ctx.strokeStyle = c.accent; ctx.stroke();
  } else if (crest) {
    const ratio = crest.naturalWidth && crest.naturalHeight ? crest.naturalWidth / crest.naturalHeight : 1;
    const w = ratio >= 1 ? size : size * ratio, h = ratio >= 1 ? size / ratio : size;
    ctx.drawImage(crest, cx - w / 2, cy - h / 2, w, h);
  } else {
    ctx.beginPath(); ctx.arc(cx, cy, size * 0.42, 0, Math.PI * 2); ctx.fillStyle = "#ffffff"; ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.lineWidth = 14; ctx.strokeStyle = c.accent; ctx.stroke();
    const letters = name.split(/\s+/).filter((w) => w && !/^U\d+$/i.test(w)).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "FM";
    ctx.fillStyle = c.deep; ctx.font = `900 ${size * 0.32}px ${FONT}`; ctx.fillText(letters, cx, cy + 8);
  }
  ctx.restore();
  ctx.save();
  let s = 104;
  setSpacing(ctx, 5);
  do { ctx.font = `italic 900 ${s}px ${FONT}`; s -= 4; } while (s > 40 && ctx.measureText(text).width > LOCKUP.w - 160);
  ctx.shadowColor = "rgba(0,0,0,0.55)"; ctx.shadowBlur = 26; ctx.shadowOffsetY = 6;
  ctx.fillStyle = "#ffffff"; ctx.fillText(text, cx, 730);
  ctx.shadowColor = "transparent";
  const bar = Math.min(ctx.measureText(text).width, 620), lean = 12 * LEAN;
  ctx.beginPath(); ctx.moveTo(cx - bar / 2 + lean, 806); ctx.lineTo(cx + bar / 2 + lean, 806); ctx.lineTo(cx + bar / 2 - lean, 818); ctx.lineTo(cx - bar / 2 - lean, 818); ctx.closePath();
  ctx.fillStyle = c.accent; ctx.fill();
  ctx.restore();
}

function glint(ctx: CanvasRenderingContext2D) {
  const lean = H * LEAN, wide = GLINT.w - lean;
  // Slivers of a leaning band: a gradient cannot lean and stay even from top to foot.
  for (let i = 0; i < wide; i += 4) {
    band(ctx, i, 5);
    ctx.fillStyle = `rgba(255,255,255,${0.13 * Math.pow(Math.sin(Math.PI * i / wide), 3)})`; ctx.fill();
  }
}

/** The whole artwork, laid out as the helper reads it; null where the browser cannot draw. */
export function stingerArt(name: string, crest?: HTMLImageElement | null): HTMLCanvasElement | null {
  const canvas = document.createElement("canvas");
  canvas.width = PLATE.w; canvas.height = H * 2;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const colours = crestColours(crest);
  // Clipped: its shadow would otherwise fall on the pieces below.
  ctx.save(); ctx.beginPath(); ctx.rect(PLATE.x, PLATE.y, PLATE.w, PLATE.h); ctx.clip(); plate(ctx, colours); ctx.restore();
  ctx.save(); ctx.translate(LOCKUP.x, LOCKUP.y); lockup(ctx, name, crest, colours); ctx.restore();
  ctx.save(); ctx.translate(GLINT.x, GLINT.y); glint(ctx); ctx.restore();
  return canvas;
}

export function stingerImage(name: string, crest?: HTMLImageElement | null): Promise<Blob> {
  const canvas = stingerArt(name, crest);
  return new Promise((resolve, reject) => {
    const failed = () => reject(new Error("This browser cannot draw the transition."));
    if (canvas) canvas.toBlob((b) => b ? resolve(b) : failed(), "image/png"); else failed();
  });
}

/** The artwork over the picture already on `ctx`, `t` 0 to 1 through the join: the helper's own movement. */
export function drawStinger(ctx: CanvasRenderingContext2D, art: CanvasImageSource, t: number) {
  const u = 2 * clamp(t) - 1, travel = DRIFT * u + SWEEP * u * u * u;
  const put = (b: Box, x: number, alpha: number) => {
    if (alpha <= 0) return;
    ctx.save(); ctx.globalAlpha = alpha; ctx.drawImage(art, b.x, b.y, b.w, b.h, (W - b.w) / 2 + x, 0, b.w, b.h); ctx.restore();
  };
  put(PLATE, travel, 1);
  put(GLINT, 3400 * u, t > 0.31 && t < 0.69 ? 1 : 0);
  put(LOCKUP, 0.12 * travel, Math.min(ease((t - 0.25) / 0.11), 1 - clamp((t - 0.64) / 0.11)));
}
