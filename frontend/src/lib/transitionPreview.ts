import { STINGER_SECONDS, drawStinger } from "./reelStinger";
import type { TransitionStyle } from "./reelCards";
import { FONT, H, W, clamp } from "./reelDraw";

/* Spec 1850 (owner report 27 December 2026, "the only transition that works is broadcast stinger"): the others had no
 * preview at all. Two made-up moments joined as the helper joins them (reel_transitions.py), at the same lengths and,
 * since spec 2100, with the same movement. */

export const TRANSITION_PREVIEW_SECONDS = 3;
/** When the join starts and ends, in seconds, and for the two that go through a colour, how long they take going out. */
const JOINS: Partial<Record<TransitionStyle, { from: number; to: number; out?: number }>> = {
  stinger: { from: 1.5 - STINGER_SECONDS / 2, to: 1.5 + STINGER_SECONDS / 2 },
  dip: { from: 1.1, to: 1.9, out: 0.4 },
  flash: { from: 1.38, to: 1.9, out: 0.12 },
  slide: { from: 1.25, to: 1.75 },
};

function moment(ctx: CanvasRenderingContext2D, n: 1 | 2, x: number, t: number) {
  ctx.save();
  ctx.translate(x, 0);
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  for (let i = 0; i < 8; i++) { ctx.fillStyle = (i % 2) === (n % 2) ? "#1f7a3d" : "#19682f"; ctx.fillRect(i * W / 8, 0, W / 8 + 1, H); }
  ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 8;
  ctx.beginPath();
  if (n === 1) { ctx.arc(W / 2, H / 2, 260, 0, Math.PI * 2); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); }
  else { ctx.rect(W - 560, H / 2 - 360, 600, 720); ctx.rect(W - 230, H / 2 - 170, 300, 340); }
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.arc(420 + t * 260 + (n === 2 ? 500 : 0), H / 2 + 230 - t * 50, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(6,12,24,0.8)"; ctx.fillRect(110, 110, 560, 130);
  ctx.fillStyle = "#fff"; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.font = `800 76px ${FONT}`;
  ctx.fillText(`Moment ${n}`, 160, 178);
  ctx.restore();
}

function cover(ctx: CanvasRenderingContext2D, colour: string, alpha: number, mode: GlobalCompositeOperation = "source-over") {
  ctx.save(); ctx.globalCompositeOperation = mode; ctx.globalAlpha = clamp(alpha); ctx.fillStyle = colour; ctx.fillRect(0, 0, W, H); ctx.restore();
}

/** One frame of a style's preview, `t` seconds in. `art`: the stinger's artwork. */
export function drawTransition(ctx: CanvasRenderingContext2D, style: TransitionStyle, t: number, art?: CanvasImageSource | null) {
  const join = JOINS[style];
  ctx.clearRect(0, 0, W, H);
  if (!join) { moment(ctx, t < TRANSITION_PREVIEW_SECONDS / 2 ? 1 : 2, 0, t); return; }
  const p = clamp((t - join.from) / (join.to - join.from));
  if (style === "stinger") {
    moment(ctx, p < 0.5 ? 1 : 2, 0, t);
    if (art && p > 0 && p < 1) drawStinger(ctx, art, p);
    return;
  }
  if (style === "slide") {
    const x = W * (p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2);
    if (p < 1) moment(ctx, 1, -x, t);
    if (p > 0) moment(ctx, 2, W - x, t);
    return;
  }
  const turn = join.from + join.out!, going = t < turn;
  moment(ctx, going ? 1 : 2, 0, t);
  const q = going ? clamp((t - join.from) / join.out!) : 1 - clamp((t - turn) / (join.to - turn));
  if (style === "dip") cover(ctx, "#000", q * q * (3 - 2 * q));
  else {
    const white = going ? q : q * q;
    cover(ctx, "#fff", white, "color-dodge");
    cover(ctx, "#fff", white);
  }
}
