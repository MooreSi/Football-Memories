/** Christmas reel card themes (spec 1340, owner request 2026-12-16), drawn to the same
 *  standard as the broadcast set in reelThemes.ts: an animated background, the theme's own
 *  title type and an overlay. All original artwork: no broadcaster or brand marks. */
import { FONT, H, type Palette, W, backOut, clamp, ease, easeInOut, rand, setSpacing, span } from "./reelDraw";

const TAU = Math.PI * 2;

function fit(ctx: CanvasRenderingContext2D, text: string, font: (size: number) => string, size: number, max: number) {
  let s = size;
  ctx.font = font(s);
  while (s > 36 && ctx.measureText(text).width > max) { s -= 4; ctx.font = font(s); }
  return s;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
}

function vignette(ctx: CanvasRenderingContext2D, strength: number) {
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.75);
  v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, `rgba(0,0,0,${strength})`);
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}

/** Snow in three depths: far flakes small and slow, near flakes large, soft and quick. */
function snow(ctx: CanvasRenderingContext2D, t: number, seed: number, count: number, wind = 40) {
  const r = rand(seed);
  ctx.save();
  for (let i = 0; i < count; i++) {
    const depth = r();
    const size = 1.5 + depth * depth * 7;
    const fall = 140 + depth * 420;
    const x0 = r() * (W + 200) - 100, y0 = r() * H, ph = r() * TAU;
    const y = ((y0 + t * fall) % (H + 40)) - 20;
    const x = x0 + Math.sin(t * TAU * 0.7 + ph) * (10 + depth * 26) + t * wind * depth;
    const alpha = 0.35 + depth * 0.55;
    if (depth > 0.8) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, size * 1.6);
      g.addColorStop(0, `rgba(255,255,255,${alpha})`); g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g; ctx.fillRect(x - size * 1.6, y - size * 1.6, size * 3.2, size * 3.2);
    } else {
      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      ctx.beginPath(); ctx.arc(x, y, size / 2, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}

/** A six-armed snowflake crystal. */
function crystal(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, turn: number, colour: string) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(turn);
  ctx.strokeStyle = colour; ctx.lineCap = "round"; ctx.lineWidth = Math.max(1.5, r * 0.08);
  for (let i = 0; i < 6; i++) {
    ctx.rotate(TAU / 6);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r); ctx.stroke();
    for (const k of [0.45, 0.72]) {
      const b = r * (k === 0.45 ? 0.3 : 0.2);
      ctx.beginPath(); ctx.moveTo(0, -r * k); ctx.lineTo(-b, -r * k - b); ctx.moveTo(0, -r * k); ctx.lineTo(b, -r * k - b); ctx.stroke();
    }
  }
  ctx.restore();
}

/** A swag of fairy lights: a sagging wire with bulbs that twinkle in turn. */
function fairyLights(ctx: CanvasRenderingContext2D, t: number, y: number, sag: number, reveal: number) {
  const colours = ["#ff4d4d", "#ffd166", "#4ade80", "#60a5fa", "#f472b6"];
  const swags = 4, width = W / swags;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W * reveal, H); ctx.clip();
  ctx.strokeStyle = "rgba(20,30,20,0.9)"; ctx.lineWidth = 3;
  for (let s = 0; s < swags; s++) {
    ctx.beginPath(); ctx.moveTo(s * width, y); ctx.quadraticCurveTo(s * width + width / 2, y + sag * 2, (s + 1) * width, y); ctx.stroke();
  }
  ctx.globalCompositeOperation = "lighter";
  let n = 0;
  for (let s = 0; s < swags; s++) {
    for (let i = 1; i < 10; i++, n++) {
      const p = i / 10, x = s * width + width * p;
      const by = y + 2 * sag * p * (1 - p) * 2 + 10;
      const on = 0.45 + 0.55 * Math.max(0, Math.sin(t * TAU * 1.5 + n * 1.7));
      const c = colours[n % colours.length];
      const glow = ctx.createRadialGradient(x, by, 0, x, by, 34);
      glow.addColorStop(0, c); glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = on * 0.55; ctx.fillStyle = glow; ctx.fillRect(x - 34, by - 34, 68, 68);
      ctx.globalAlpha = 0.6 + on * 0.4; ctx.fillStyle = c;
      ctx.beginPath(); ctx.ellipse(x, by, 6, 9, 0, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}

/** A sprig of holly: two leaves and three berries. */
function holly(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.save();
  ctx.translate(x, y);
  for (const dir of [-1, 1]) {
    ctx.save(); ctx.rotate(dir * 0.55);
    ctx.fillStyle = "#15803d";
    ctx.beginPath(); ctx.moveTo(0, 0);
    for (let i = 0; i <= 4; i++) ctx.lineTo(dir * s * (0.25 + i * 0.25), (i % 2 ? -1 : -0.55) * s * 0.28);
    ctx.lineTo(dir * s * 1.25, 0);
    for (let i = 4; i >= 0; i--) ctx.lineTo(dir * s * (0.25 + i * 0.25), (i % 2 ? 1 : 0.55) * s * 0.28);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = "#dc2626";
  for (const [bx, by] of [[0, -s * 0.12], [-s * 0.16, s * 0.1], [s * 0.16, s * 0.1]]) { ctx.beginPath(); ctx.arc(bx, by, s * 0.16, 0, TAU); ctx.fill(); }
  ctx.restore();
}

// ---------- Christmas Night: snow under fairy lights ----------
function warmHeadline(ctx: CanvasRenderingContext2D, text: string, y: number, max: number, t: number) {
  const font = (s: number) => `900 ${s}px ${FONT}`;
  const size = fit(ctx, text, font, max, W - 300);
  ctx.save();
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = font(size);
  const width = ctx.measureText(text).width;
  const fill = ctx.createLinearGradient(0, y - size / 2, 0, y + size / 2);
  fill.addColorStop(0, "#fffaf0"); fill.addColorStop(0.55, "#ffe8b0"); fill.addColorStop(1, "#f5b942");
  ctx.shadowColor = `rgba(255,170,60,${0.5 + 0.2 * Math.sin(t * TAU * 2)})`; ctx.shadowBlur = 46;
  ctx.fillStyle = fill; ctx.fillText(text, W / 2, y);
  // Snow settles along the top of the letters as the card plays.
  const settle = span(t, 0.3, 0.9);
  if (settle > 0) {
    ctx.shadowColor = "transparent";
    ctx.beginPath(); ctx.rect(W / 2 - width / 2, y - size * 0.5, width, size * 0.12 * settle); ctx.clip();
    ctx.fillStyle = "rgba(255,255,255,0.95)"; ctx.fillText(text, W / 2, y);
  }
  ctx.restore();
  return width;
}

function nightOverlay(ctx: CanvasRenderingContext2D, t: number) {
  snow(ctx, t, 77, 60, 30);
  fairyLights(ctx, t, -10, 70, easeInOut(t / 0.35));
}

export function snowfall(ctx: CanvasRenderingContext2D, t: number): Palette {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#020617"); sky.addColorStop(0.55, "#0b1f4a"); sky.addColorStop(1, "#1e3a6e");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  const moon = ctx.createRadialGradient(W * 0.82, H * 0.2, 0, W * 0.82, H * 0.2, 420);
  moon.addColorStop(0, "rgba(220,235,255,0.35)"); moon.addColorStop(1, "rgba(220,235,255,0)");
  ctx.fillStyle = moon; ctx.fillRect(0, 0, W, H);
  const warm = ctx.createRadialGradient(W / 2, H * 0.55, 0, W / 2, H * 0.55, 800);
  warm.addColorStop(0, "rgba(255,170,80,0.22)"); warm.addColorStop(1, "rgba(255,170,80,0)");
  ctx.fillStyle = warm; ctx.fillRect(0, 0, W, H);
  snow(ctx, t, 31, 160, 50);
  // Rolling drifts along the bottom, lit from above.
  for (const [base, amp, colour, ph] of [[H - 150, 40, "#c7d7ee", 0], [H - 90, 30, "#e8f0fb", 1.7]] as const) {
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 40) ctx.lineTo(x, base - Math.sin(x / 260 + ph) * amp - Math.sin(x / 90 + ph) * 8);
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  }
  vignette(ctx, 0.45);
  return { text: "#ffffff", sub: "#e0ecff", accent: "#ffd166", ring: "#dc2626", headline: warmHeadline, overlay: nightOverlay, shadow: "rgba(2,6,23,0.9)" };
}

// ---------- Festive Studio: a red and gold highlights-show package ----------
function ribbonHeadline(ctx: CanvasRenderingContext2D, raw: string, y: number, max: number, t: number) {
  const text = raw.toUpperCase();
  const font = (s: number) => `900 ${s}px ${FONT}`;
  const size = fit(ctx, text, font, max * 0.9, W - 380);
  ctx.save();
  ctx.font = font(size); ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const width = ctx.measureText(text).width;
  const slabW = width + 140, slabH = size * 1.3, left = W / 2 - slabW / 2;
  const wipe = easeInOut((t - 0.05) / 0.25);
  const slab = ctx.createLinearGradient(0, y - slabH / 2, 0, y + slabH / 2);
  slab.addColorStop(0, "#d4202f"); slab.addColorStop(1, "#8e0f1b");
  ctx.shadowColor = "rgba(0,0,0,0.55)"; ctx.shadowBlur = 40; ctx.shadowOffsetY = 12;
  ctx.fillStyle = slab; ctx.fillRect(left, y - slabH / 2, slabW * wipe, slabH);
  ctx.shadowColor = "transparent";
  // A gold ribbon runs round the slab, with a bow at the right end.
  ctx.fillStyle = "#f2c14e";
  ctx.fillRect(left, y - slabH / 2 - 5, slabW * wipe, 5); ctx.fillRect(left, y + slabH / 2, slabW * wipe, 5);
  const bow = backOut(span(t, 0.28, 0.45));
  if (bow > 0) {
    ctx.save();
    ctx.translate(left + slabW, y - slabH / 2); ctx.scale(bow, bow);
    ctx.fillStyle = "#f2c14e"; ctx.strokeStyle = "#b07a12"; ctx.lineWidth = 3;
    for (const dir of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.bezierCurveTo(dir * 70, -60, dir * 90, 30, 0, 0); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(dir * 30, 70); ctx.lineTo(dir * 14, 66); ctx.closePath(); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(0, 0, 14, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  const reveal = easeInOut((t - 0.18) / 0.22);
  ctx.beginPath(); ctx.rect(left, y - slabH / 2, slabW * reveal, slabH); ctx.clip();
  ctx.fillStyle = "#fffaf0"; ctx.fillText(text, W / 2, y + 2);
  ctx.restore();
  return width;
}

function festiveOverlay(ctx: CanvasRenderingContext2D, t: number) {
  const inn = span(t, 0.1, 0.3);
  ctx.save();
  ctx.globalAlpha = inn;
  ctx.translate((1 - inn) * -60, 0);
  ctx.fillStyle = "rgba(20,6,8,0.85)"; roundRect(ctx, 70, 54, 360, 56, 10); ctx.fill();
  ctx.fillStyle = "#f2c14e"; ctx.fillRect(70, 54, 6, 56);
  holly(ctx, 118, 82, 26);
  ctx.font = `800 24px ${FONT}`; ctx.fillStyle = "#ffffff"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
  setSpacing(ctx, 4); ctx.fillText("FESTIVE HIGHLIGHTS", 160, 83);
  ctx.restore();
  // Ticker along the bottom.
  ctx.save();
  const y = H - 64 + (1 - inn) * 64;
  ctx.fillStyle = "rgba(16,6,8,0.94)"; ctx.fillRect(0, y, W, 64);
  const tab = ctx.createLinearGradient(0, y, 0, y + 64);
  tab.addColorStop(0, "#d4202f"); tab.addColorStop(1, "#8e0f1b");
  ctx.fillStyle = tab; ctx.fillRect(0, y, 300, 64);
  ctx.fillStyle = "#f2c14e"; ctx.fillRect(0, y, W, 3);
  ctx.font = `900 26px ${FONT}`; ctx.fillStyle = "#ffffff"; ctx.textBaseline = "middle"; ctx.textAlign = "left";
  setSpacing(ctx, 4); ctx.fillText("CHRISTMAS", 44, y + 34);
  ctx.beginPath(); ctx.rect(310, y, W - 310, 64); ctx.clip();
  ctx.font = `600 26px ${FONT}`; setSpacing(ctx, 2); ctx.fillStyle = "#fbe9d0";
  const msg = "MERRY CHRISTMAS   ★   FOOTBALL MEMORIES   ★   THE BEST MOMENTS OF THE YEAR   ★   ";
  const mw = Math.max(400, ctx.measureText(msg).width);
  const off = (t * 520) % mw;
  for (let x = 340 - off; x < W; x += mw) ctx.fillText(msg, x, y + 34);
  ctx.restore();
}

export function festive(ctx: CanvasRenderingContext2D, t: number): Palette {
  const bg = ctx.createRadialGradient(W / 2, H * 0.45, 80, W / 2, H / 2, 1250);
  bg.addColorStop(0, "#7a0f1c"); bg.addColorStop(0.5, "#3d0710"); bg.addColorStop(1, "#140205");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  // Velvet folds: soft vertical light bands that breathe.
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 9; i++) {
    const x = (i / 8) * W, a = 0.04 + 0.03 * Math.sin(t * TAU * 0.5 + i);
    const g = ctx.createLinearGradient(x - 120, 0, x + 120, 0);
    g.addColorStop(0, "rgba(255,80,90,0)"); g.addColorStop(0.5, `rgba(255,80,90,${a})`); g.addColorStop(1, "rgba(255,80,90,0)");
    ctx.fillStyle = g; ctx.fillRect(x - 120, 0, 240, H);
  }
  // Gold glints drifting up like sparks.
  const r = rand(17);
  for (let i = 0; i < 70; i++) {
    const x = r() * W, y = ((r() * H - t * 160 * (0.4 + r())) % H + H) % H, s = 1.5 + r() * 3;
    ctx.fillStyle = `rgba(253,214,120,${0.2 + 0.5 * Math.abs(Math.sin(t * 6 + i))})`;
    ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill();
  }
  ctx.restore();
  // A wreath ring of light segments switching on, like the studio set.
  ctx.save();
  ctx.translate(W / 2, H * 0.47); ctx.rotate(t * 0.4);
  const lit = Math.floor(span(t, 0, 0.4) * 40);
  for (let i = 0; i < lit; i++) {
    const a = (i / 40) * TAU;
    ctx.strokeStyle = i % 5 === 0 ? "rgba(242,193,78,0.7)" : "rgba(21,128,61,0.55)";
    ctx.lineWidth = 16;
    ctx.beginPath(); ctx.arc(0, 0, 480, a, a + TAU / 40 * 0.7); ctx.stroke();
  }
  ctx.restore();
  vignette(ctx, 0.5);
  return { text: "#ffffff", sub: "#fbe9d0", accent: "#f2c14e", ring: "#d4202f", headline: ribbonHeadline, overlay: festiveOverlay };
}

// ---------- Winter Wonderland: aurora, crystals and frosted type ----------
function frostHeadline(ctx: CanvasRenderingContext2D, text: string, y: number, max: number, t: number) {
  const font = (s: number) => `800 ${s}px ${FONT}`;
  const size = fit(ctx, text, font, max, W - 300);
  ctx.save();
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = font(size);
  const width = ctx.measureText(text).width;
  ctx.globalAlpha *= clamp(ease((t - 0.05) / 0.3) * 1.2);
  const frost = ctx.createLinearGradient(0, y - size / 2, 0, y + size / 2);
  frost.addColorStop(0, "#ffffff"); frost.addColorStop(0.5, "#dff3ff"); frost.addColorStop(1, "#9ccfee");
  ctx.shadowColor = "rgba(120,200,255,0.75)"; ctx.shadowBlur = 40;
  ctx.fillStyle = frost; ctx.fillText(text, W / 2, y);
  ctx.shadowColor = "transparent";
  const x = W / 2 - width / 2 - 300 + (width + 600) * span(t, 0.4, 0.85);
  const shine = ctx.createLinearGradient(x - 110, 0, x + 110, 0);
  shine.addColorStop(0, "rgba(255,255,255,0)"); shine.addColorStop(0.5, "rgba(255,255,255,0.95)"); shine.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = shine; ctx.fillText(text, W / 2, y);
  // Sparkles that ride the shine.
  if (x > W / 2 - width / 2 && x < W / 2 + width / 2) {
    ctx.fillStyle = "#ffffff";
    for (const [dx, dy, s] of [[0, -size * 0.45, 12], [30, size * 0.4, 8], [-40, 0, 6]] as const) {
      ctx.beginPath(); ctx.moveTo(x + dx, y + dy - s * 2); ctx.lineTo(x + dx + s * 0.4, y + dy); ctx.lineTo(x + dx, y + dy + s * 2); ctx.lineTo(x + dx - s * 0.4, y + dy); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + dx - s * 2, y + dy); ctx.lineTo(x + dx, y + dy + s * 0.4); ctx.lineTo(x + dx + s * 2, y + dy); ctx.lineTo(x + dx, y + dy - s * 0.4); ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
  return width;
}

function frostOverlay(ctx: CanvasRenderingContext2D, t: number) {
  snow(ctx, t, 53, 40, -20);
  // Frost creeping in at the corners.
  const grow = span(t, 0, 0.5);
  for (const [cx, cy] of [[0, 0], [W, 0], [0, H], [W, H]] as const) {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 380 * grow + 1);
    g.addColorStop(0, "rgba(230,245,255,0.55)"); g.addColorStop(1, "rgba(230,245,255,0)");
    ctx.fillStyle = g; ctx.fillRect(cx - 400, cy - 400, 800, 800);
  }
}

export function frost(ctx: CanvasRenderingContext2D, t: number): Palette {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#031327"); bg.addColorStop(0.6, "#0a3358"); bg.addColorStop(1, "#1c5d86");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  // Aurora: three translucent ribbons that ripple.
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const ribbons = [["rgba(52,211,153,", 0.22, 0], ["rgba(56,189,248,", 0.3, 1.3], ["rgba(167,139,250,", 0.16, 2.4]] as const;
  for (const [colour, base, ph] of ribbons) {
    for (let x = 0; x < W; x += 16) {
      const yc = H * base + Math.sin(x / 300 + t * TAU * 0.4 + ph) * 60 + Math.sin(x / 110 + ph) * 18;
      const h = 160 + Math.sin(x / 200 + t * 3 + ph) * 60;
      const g = ctx.createLinearGradient(0, yc - h, 0, yc + 30);
      g.addColorStop(0, `${colour}0)`); g.addColorStop(0.8, `${colour}0.16)`); g.addColorStop(1, `${colour}0)`);
      ctx.fillStyle = g; ctx.fillRect(x, yc - h, 16, h + 30);
    }
  }
  ctx.restore();
  // Big crystals turning slowly, drifting in from the edges.
  const r = rand(41);
  const gather = easeInOut(t / 0.5);
  for (let i = 0; i < 9; i++) {
    const side = i % 2 ? 1 : -1;
    const x = W / 2 + side * (420 + r() * 520) + side * (1 - gather) * 400, y = 120 + r() * (H - 240);
    crystal(ctx, x, y, 30 + r() * 70, t * (0.6 + r()) * side, `rgba(220,240,255,${0.25 + r() * 0.35})`);
  }
  // A frozen horizon.
  const ice = ctx.createLinearGradient(0, H * 0.78, 0, H);
  ice.addColorStop(0, "rgba(200,230,250,0)"); ice.addColorStop(1, "rgba(200,230,250,0.35)");
  ctx.fillStyle = ice; ctx.fillRect(0, H * 0.78, W, H * 0.22);
  vignette(ctx, 0.4);
  return { text: "#ffffff", sub: "#d6efff", accent: "#7dd3fc", ring: "#bae6fd", headline: frostHeadline, overlay: frostOverlay, shadow: "rgba(3,19,39,0.9)" };
}

// ---------- Boxing Day: gift wrap, ribbons and a bow ----------
function giftHeadline(ctx: CanvasRenderingContext2D, raw: string, y: number, max: number, t: number) {
  const text = raw.toUpperCase();
  const font = (s: number) => `900 ${s}px ${FONT}`;
  const size = fit(ctx, text, font, max, W - 360);
  ctx.save();
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = font(size);
  const width = ctx.measureText(text).width;
  // A cream gift tag behind the title.
  const tag = backOut(span(t, 0.12, 0.38));
  ctx.save();
  ctx.translate(W / 2, y); ctx.rotate(-0.025); ctx.scale(tag, tag);
  ctx.shadowColor = "rgba(0,0,0,0.45)"; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
  ctx.fillStyle = "#fff7e6"; roundRect(ctx, -width / 2 - 70, -size * 0.66, width + 140, size * 1.32, 22); ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = "#c8901a"; ctx.lineWidth = 4; ctx.setLineDash([14, 10]);
  roundRect(ctx, -width / 2 - 54, -size * 0.52, width + 108, size * 1.04, 16); ctx.stroke(); ctx.setLineDash([]);
  const fill = ctx.createLinearGradient(0, -size / 2, 0, size / 2);
  fill.addColorStop(0, "#b91c1c"); fill.addColorStop(1, "#7f1d1d");
  ctx.fillStyle = fill; ctx.fillText(text, 0, 4);
  ctx.restore();
  ctx.restore();
  return width;
}

function giftOverlay(ctx: CanvasRenderingContext2D, t: number) {
  snow(ctx, t, 91, 45, 20);
}

export function boxingday(ctx: CanvasRenderingContext2D, t: number): Palette {
  ctx.fillStyle = "#0f4d2c"; ctx.fillRect(0, 0, W, H);
  // Wrapping paper: a diagonal pattern of small gold stars and stripes.
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.rotate(-0.5); ctx.translate(-W, -H);
  const drift = (t * 60) % 120;
  for (let x = -drift; x < W * 2; x += 120) {
    ctx.fillStyle = "rgba(255,255,255,0.05)"; ctx.fillRect(x, 0, 40, H * 2);
    ctx.fillStyle = "rgba(242,193,78,0.35)";
    for (let y = 30; y < H * 2; y += 120) {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? 5 : 12;
        const px = x + 80 + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
        if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
  const light = ctx.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.4, 1000);
  light.addColorStop(0, "rgba(255,240,200,0.18)"); light.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = light; ctx.fillRect(0, 0, W, H);
  // Two ribbons sweep in and cross at the bottom-left corner, clear of the title, and a bow pops there.
  const cx = 250, cy = H - 120, band = 84;
  const across = easeInOut(t / 0.35), down = easeInOut((t - 0.08) / 0.35);
  const ribbon = (vertical: boolean, reach: number) => {
    const g = vertical ? ctx.createLinearGradient(cx - band / 2, 0, cx + band / 2, 0) : ctx.createLinearGradient(0, cy - band / 2, 0, cy + band / 2);
    g.addColorStop(0, "#8e0f1b"); g.addColorStop(0.2, "#d4202f"); g.addColorStop(0.5, "#ef4444"); g.addColorStop(0.8, "#d4202f"); g.addColorStop(1, "#8e0f1b");
    ctx.fillStyle = g;
    if (vertical) ctx.fillRect(cx - band / 2, 0, band, H * reach); else ctx.fillRect(0, cy - band / 2, W * reach, band);
  };
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.4)"; ctx.shadowBlur = 24;
  ribbon(false, across); ribbon(true, down);
  const pop = backOut(span(t, 0.35, 0.55));
  if (pop > 0) {
    ctx.translate(cx, cy); ctx.scale(pop, pop); ctx.rotate(Math.sin(t * TAU * 0.6) * 0.04);
    ctx.fillStyle = "#e11d2e"; ctx.strokeStyle = "#7f1d1d"; ctx.lineWidth = 4;
    for (const dir of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(dir * 150, -130, dir * 190, 70, 0, 0); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-8 * dir, 10); ctx.lineTo(dir * 70, 150); ctx.lineTo(dir * 40, 140); ctx.lineTo(dir * 20, 160); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.beginPath(); ctx.ellipse(0, 0, 30, 24, 0, 0, TAU); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
  vignette(ctx, 0.5);
  return { text: "#ffffff", sub: "#fef3c7", accent: "#f2c14e", ring: "#d4202f", headline: giftHeadline, overlay: giftOverlay, shadow: "rgba(5,30,15,0.95)" };
}
