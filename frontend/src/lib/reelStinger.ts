/** Spec 1310 (owner request 2026-12-15): the broadcast stinger played between two moments
 *  of a highlight reel. Drawn frame by frame like the title cards and recorded the same way.
 *
 *  The helper wipes into it and out of it on a diagonal (X + (H - Y) / 2, left to right,
 *  0.3 s of its 1.2 s), so the first and last quarter are bands on that same slant: the
 *  wipe edge reads as the leading band sweeping over the footage. Between them the club's
 *  crest turns in over a navy field with a light streak. Original artwork only. */
import { FONT, H, W, backOut, clamp, easeInOut, setSpacing, span } from "./reelDraw";

export const STINGER_SECONDS = 1.2;
const SLANT = 0.5; // the wipe's slant: x moves by half of what y does
// The helper's wipe into and out of the stinger takes this share of it (0.3 s of 1.2 s).
const WIPE = 0.25;
// From the wipe edge outwards: a cyan blade, a white hairline, a wide blue slab, with
// slivers of the navy field between them (shares of the frame's width).
const BANDS = [
  { colour: "#22d3ee", width: 0.07 },
  { colour: "#ffffff", width: 0.018 },
  { colour: "#2563eb", width: 0.26 },
];
const GAP = 0.014;
const SET = BANDS.reduce((n, b) => n + b.width + GAP, 0) * W;

/** A band on the wipe's slant whose lower edge sits at `x` (in the frame's own pixels). */
function band(ctx: CanvasRenderingContext2D, x: number, width: number, colour: string) {
  ctx.beginPath();
  ctx.moveTo(x - H * SLANT, 0);
  ctx.lineTo(x - H * SLANT + width, 0);
  ctx.lineTo(x + width, H);
  ctx.lineTo(x, H);
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
}

function field(ctx: CanvasRenderingContext2D, t: number) {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, "#040a1c"); g.addColorStop(0.55, "#0a1d4d"); g.addColorStop(1, "#05112e");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Fine slanted rules drifting right: texture, not noise, so it encodes cleanly.
  ctx.save();
  ctx.globalAlpha = 0.07;
  ctx.strokeStyle = "#7dd3fc"; ctx.lineWidth = 2;
  const drift = t * 240;
  for (let x = -H; x < W + H; x += 46) {
    ctx.beginPath(); ctx.moveTo(x + drift - H * SLANT, 0); ctx.lineTo(x + drift, H); ctx.stroke();
  }
  ctx.restore();
  const glow = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * 0.55);
  glow.addColorStop(0, "rgba(56,189,248,0.28)"); glow.addColorStop(1, "rgba(56,189,248,0)");
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
}

function emblem(ctx: CanvasRenderingContext2D, t: number, title: string, crest: HTMLImageElement | null | undefined) {
  const appear = span(t, 0.18, 0.42);
  const leave = span(t, 0.66, 0.84);
  const scale = backOut(appear) * (1 - 0.15 * leave);
  // The crest turns in about its upright axis, as a coin would.
  const turn = Math.cos((1 - appear) * Math.PI * 0.5);
  const size = 300;
  const cy = H / 2 - 60;
  ctx.save();
  ctx.globalAlpha = clamp(appear * 1.4) * (1 - leave);
  ctx.translate(W / 2, cy); ctx.scale(scale * Math.max(0.05, turn), scale);
  ctx.shadowColor = "rgba(34,211,238,0.65)"; ctx.shadowBlur = 60;
  ctx.beginPath(); ctx.arc(0, 0, size / 2, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff"; ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 12; ctx.strokeStyle = "#22d3ee"; ctx.stroke();
  if (crest) {
    const inner = size * 0.7;
    const ratio = crest.naturalWidth && crest.naturalHeight ? crest.naturalWidth / crest.naturalHeight : 1;
    const w = ratio >= 1 ? inner : inner * ratio, h = ratio >= 1 ? inner / ratio : inner;
    ctx.drawImage(crest, -w / 2, -h / 2, w, h);
  } else {
    const letters = title.split(/\s+/).filter((w) => w && !/^U\d+$/i.test(w)).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "FM";
    ctx.fillStyle = "#0b1230"; ctx.font = `900 ${size * 0.36}px ${FONT}`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(letters, 0, 6);
  }
  ctx.restore();

  // The name: italic caps that slide in from the left on the slant, out to the right.
  const text = title.toUpperCase();
  const enter = easeInOut(span(t, 0.26, 0.48));
  ctx.save();
  ctx.globalAlpha = enter * (1 - leave);
  ctx.translate((1 - enter) * -160 + leave * 160, 0);
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  let s = 96;
  ctx.font = `italic 900 ${s}px ${FONT}`;
  setSpacing(ctx, 6);
  while (s > 40 && ctx.measureText(text).width > W - 360) { s -= 4; ctx.font = `italic 900 ${s}px ${FONT}`; }
  ctx.shadowColor = "rgba(0,0,0,0.5)"; ctx.shadowBlur = 24;
  ctx.fillStyle = "#ffffff";
  ctx.fillText(text, W / 2, cy + size / 2 + 110);
  ctx.shadowBlur = 0;
  const bar = Math.min(ctx.measureText(text).width, 900) * enter;
  const g = ctx.createLinearGradient(W / 2 - bar / 2, 0, W / 2 + bar / 2, 0);
  g.addColorStop(0, "#22d3ee"); g.addColorStop(1, "#2563eb");
  ctx.fillStyle = g; ctx.fillRect(W / 2 - bar / 2, cy + size / 2 + 175, bar, 8);
  ctx.restore();

  // A light streak crossing the emblem on the slant.
  const sweep = span(t, 0.36, 0.7);
  if (sweep > 0 && sweep < 1) {
    const x = -300 + (W + 600) * sweep;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const streak = ctx.createLinearGradient(x - 120, 0, x + 120, 0);
    streak.addColorStop(0, "rgba(255,255,255,0)"); streak.addColorStop(0.5, "rgba(200,240,255,0.55)"); streak.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = streak;
    ctx.beginPath();
    ctx.moveTo(x - 120 - H * SLANT, 0); ctx.lineTo(x + 120 - H * SLANT, 0); ctx.lineTo(x + 120, H); ctx.lineTo(x - 120, H);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

/** One frame of the stinger; `t` runs 0..1 across its STINGER_SECONDS. */
export function drawStinger(ctx: CanvasRenderingContext2D, t: number, title: string, crest?: HTMLImageElement | null) {
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  field(ctx, t);
  emblem(ctx, t, title, crest);
  // The wipe edge crosses the frame (its lower end from 0 to W + H/2) in WIPE.
  const across = W + H * SLANT;
  // In: the cyan blade rides the wipe edge, the set trailing behind it, then runs off.
  const lead = t <= WIPE ? (t / WIPE) * across : across + (t - WIPE) / 0.14 * (across + SET);
  if (lead - SET < across + H * SLANT) {
    let x = lead;
    for (const b of BANDS) { x -= b.width * W; band(ctx, x, b.width * W, b.colour); x -= GAP * W; }
  }
  // Out: a set runs in from the left and its cyan blade rides the wipe edge out.
  const out = 1 - WIPE;
  const trail = t >= out ? ((t - out) / WIPE) * across : -(SET + across) * (1 - easeInOut(clamp((t - (out - 0.13)) / 0.13)));
  if (t > out - 0.14) {
    let x = trail;
    for (const b of BANDS) { band(ctx, x, b.width * W, b.colour); x += (b.width + GAP) * W; }
  }
  ctx.restore();
}
