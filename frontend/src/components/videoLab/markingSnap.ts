import type { Point } from "./landmarks";

/* Spec 1040: snap a pitch line onto the marking nearest it in the paused frame (owner, 3 December
 * 2026: "computer vision should be better than a human eye"). A marking is white on grass: a painted
 * line, or a row of flat white cone discs (how the Stoke 9v9 touchlines are marked). Pure image work
 * on an RGBA frame; the editor turns the snapped picture line into dots on the ground (lineSnap.ts).
 *
 *   1. Marking pixels: brighter than the grass around them (a local mean over a window an eightieth
 *      of the frame across), bright, and colourless (white, not a yellow or a green kit).
 *   2. Each white blob is one of three things. Paint: long and thin, with grass both sides of it. A
 *      cone: small, flat (at least as wide as tall, as a disc on the ground is seen from the side),
 *      with grass all round it and open turf above it. Anything else (players and their boots, goals,
 *      nets, boards, the scoreboard) is left out.
 *   3. Paint: every straight line within a band either side of the line as drawn, turned up to a few
 *      degrees, is scored by how much of its length paint covers (not how many pixels), leaving out
 *      the places where something crosses the band. Cones: every line through two cones, with the
 *      cones beside it; a row stands out from the cones round it (white bits scattered over the turf
 *      line up by chance). A marking must run along a good part of the stretch as drawn; three cones at
 *      least, or two that the line as drawn already runs through.
 *   4. Of the markings found, the one nearest the line as drawn (on average along it) wins: drag a
 *      line near the cones and it snaps to the cones, near the paint and it snaps to the paint.
 *   5. Paint's middle is found to a fraction of a pixel: the centre of its pixels, weighted by how
 *      bright they stand out, across every short stretch of it, and a straight line fitted through
 *      those centres, outliers dropped. A cone row is the straight line through its cones' centres. */

export type Frame = { width: number; height: number; data: Uint8ClampedArray | Uint8Array };
/** A cone: its centre, and its width (its diameter as seen), in analysis pixels. */
export type Cone = { x: number; y: number; size: number };
/** The markings of a frame at analysis size: how far each paint pixel stands out from the grass (0
 * where there is no paint), which pixels are turf (2 green turf, 1 turf-coloured: grey-green in haze,
 * or a path; 0 anything else), the cones, and how many frame pixels one analysis pixel stands for. */
export type MarkingMap = { width: number; height: number; paint: Float32Array; grass: Uint8Array; cones: Cone[]; scale: number };
export type Marking = "paint" | "cones";
/** A line snapped: where it now lies, onto what, how far it moved (analysis pixels, at the middle of
 * the stretch), and the nearest marking of the other kind beside it, with how far that lies from it:
 * a touchline marked both ways (Stoke: cones inside the big pitch's paint) can then be told apart. */
export type Snapped = { to: [Point, Point]; kind: Marking; shift: number; other?: { kind: Marking; apart: number } };

/** The widest frame analysed; a bigger one is averaged down by a whole factor first. */
const ANALYSIS_WIDTH = 960;
/** How far a marking may lie from the line as drawn, as a share of the frame's height, and how far it may be turned. */
export const BAND = 0.12, TURN = (8 * Math.PI) / 180;
const TURN_STEP = (0.25 * Math.PI) / 180;
/** The least share of the stretch as drawn, end to end, that a marking must run along. */
const SPREAD = 0.35;
/** The shortest stretch of line worth snapping, as a share of the frame's width: a sliver in a corner is not. */
export const MIN_STRETCH = 0.12;
/** The side of the square, in analysis pixels, that fits inside a player but not along a painted line. */
const THICK = 9;
/** The length of one stretch along a line, in analysis pixels. */
const BIN = 6;

/** The markings of a frame. */
export function markingMap(frame: Frame): MarkingMap {
  const f = Math.max(1, Math.ceil(frame.width / ANALYSIS_WIDTH)), w = Math.floor(frame.width / f), h = Math.floor(frame.height / f);
  const lum = new Float32Array(w * h), white = new Uint8Array(w * h), grassy = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0;
    for (let dy = 0; dy < f; dy++) for (let dx = 0; dx < f; dx++) { const i = ((y * f + dy) * frame.width + x * f + dx) * 4; r += frame.data[i]; g += frame.data[i + 1]; b += frame.data[i + 2]; }
    r /= f * f; g /= f * f; b /= f * f;
    const hi = Math.max(r, g, b), lo = Math.min(r, g, b), k = y * w + x;
    lum[k] = 0.299 * r + 0.587 * g + 0.114 * b;
    // Colourless and bright: white paint, white cones. Grass, a yellow or a green kit is not.
    white[k] = hi - lo <= 0.3 * hi + 15 && lum[k] >= 100 ? 1 : 0;
    // Turf colour, even grey-green in haze (which passes for colourless above); not a dark shirt,
    // not a red or a blue one. Far off, haze greys the turf altogether (Stoke at 87 s: 120,120,114
    // beyond the far touchline): turf-coloured, not green; trees, a fence or a net are neither.
    grassy[k] = lum[k] < 45 ? 0 : g >= r + 2 && g >= b - 2 ? 2 : g >= r - 4 && g >= b - 3 ? 1 : 0;
  }
  // Local mean brightness from an integral image.
  const sum = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += lum[y * w + x]; sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row; } }
  const r = Math.max(4, Math.round(w / 80)), strength = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x;
    if (!white[k]) continue;
    const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    const mean = (sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
    // Paint and cones stand 70 to 150 above the turf; bright specks of grass, 20 or 30.
    const s = lum[k] - mean - 30;
    if (s > 0) { strength[k] = s; grassy[k] = 0; }
  }
  // The white blobs, one by one: small flat ones on grass are cones.
  const label = new Int32Array(w * h), isCone = new Uint8Array(w * h), cones: Cone[] = [];
  const coneHeight = Math.max(4, Math.round(0.03 * h)), coneWidth = Math.max(6, Math.round(0.05 * w));
  blobs(strength, w, h, label, (pixels, x0, x1, y0, y1) => {
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, area = pixels.length;
    if (!(area >= 3 && bh <= coneHeight && bw <= coneWidth && bw >= 0.9 * bh && area >= 0.35 * bw * bh)) return;
    // A cone lies on the grass: a ring round it, clear of its shadow and the fringe a video coder
    // leaves at its edge, is grass, not a dark shirt or a white kit.
    let ring = 0, green = 0;
    for (let y = y0 - 5; y <= y1 + 5; y++) for (let x = x0 - 5; x <= x1 + 5; x++) {
      if ((x >= x0 - 2 && x <= x1 + 2 && y >= y0 - 2 && y <= y1 + 2) || x < 0 || y < 0 || x >= w || y >= h) continue;
      ring++; green += grassy[y * w + x] === 2 ? 1 : 0;
    }
    if (!ring || green < 0.6 * ring) return;
    // And open grass above it: a white boot has a leg above it, a cone has turf.
    const tall = 3 * Math.max(bw, 4);
    if (y0 - 3 - tall < 0) return;
    let above = 0, turf = 0;
    for (let y = y0 - 3 - tall; y < y0 - 2; y++) for (let x = Math.max(0, x0 - 1); x <= Math.min(w - 1, x1 + 1); x++) { above++; turf += grassy[y * w + x] === 2 ? 1 : 0; }
    if (turf < 0.75 * above) return;
    let sw = 0, sx = 0, sy = 0;
    for (const k of pixels) { const x = k % w, y = (k - x) / w; sw += strength[k]; sx += strength[k] * (x + 0.5); sy += strength[k] * (y + 0.5); isCone[k] = 1; }
    cones.push({ x: sx / sw, y: sy / sw, size: bw });
  });
  // Paint is thin: take away whatever is thick in every direction (a player, a goal's net seen
  // square on), an opening by a square a little wider than the widest painted line, and keep the
  // thin pieces long enough to be a line.
  const fat = opened(strength, w, h, THICK), thin = new Float32Array(w * h);
  for (let k = 0; k < w * h; k++) if (strength[k] && !fat[k] && !isCone[k]) thin[k] = strength[k];
  const paint = new Float32Array(w * h);
  label.fill(0);
  blobs(thin, w, h, label, (pixels, x0, x1, y0, y1) => { if (Math.hypot(x1 - x0 + 1, y1 - y0 + 1) >= 20) for (const k of pixels) paint[k] = thin[k]; });
  return { width: w, height: h, paint, grass: grassy, cones, scale: f };
}

/** Each 8-connected blob of non-zero pixels: its pixels and its bounding box. */
function blobs(on: Float32Array, w: number, h: number, label: Int32Array, each: (pixels: number[], x0: number, x1: number, y0: number, y1: number) => void) {
  const stack: number[] = [];
  let next = 0;
  for (let start = 0; start < w * h; start++) {
    if (!on[start] || label[start]) continue;
    next++; label[start] = next; stack.push(start);
    const pixels: number[] = [];
    let x0 = w, x1 = -1, y0 = h, y1 = -1;
    while (stack.length) {
      const k = stack.pop()!, x = k % w, y = (k - x) / w;
      pixels.push(k); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if ((dx || dy) && nx >= 0 && ny >= 0 && nx < w && ny < h) { const j = ny * w + nx; if (on[j] && !label[j]) { label[j] = next; stack.push(j); } }
      }
    }
    each(pixels, x0, x1, y0, y1);
  }
}

/** How many set pixels each (2r+1)-square window holds, from an integral image. */
function windowCount(set: (k: number) => boolean, w: number, h: number, r: number): Int32Array {
  const sum = new Int32Array((w + 1) * (h + 1)), out = new Int32Array(w * h);
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += set(y * w + x) ? 1 : 0; sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row; } }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    out[y * w + x] = sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0];
  }
  return out;
}

/** The pixels within a square of side `side` that fits wholly inside the marking: the thick parts of it. */
function opened(on: Float32Array, w: number, h: number, side: number): Uint8Array {
  const r = (side - 1) / 2, inside = windowCount(k => on[k] > 0, w, h, r), core = new Uint8Array(w * h);
  for (let y = r; y < h - r; y++) for (let x = r; x < w - r; x++) if (inside[y * w + x] === side * side) core[y * w + x] = 1;
  const near = windowCount(k => core[k] === 1, w, h, r), fat = new Uint8Array(w * h);
  for (let k = 0; k < w * h; k++) if (near[k] > 0 && on[k] > 0) fat[k] = 1;
  return fat;
}

/** Where a straight line crosses the frame (analysis pixels): its two ends, or null when it misses it. */
function clip(p: number[], u: number[], w: number, h: number): [number, number] | null {
  let lo = -Infinity, hi = Infinity;
  for (const [o, d, max] of [[p[0], u[0], w], [p[1], u[1], h]]) {
    if (Math.abs(d) < 1e-12) { if (o < 0 || o > max) return null; continue; }
    const a = (0 - o) / d, b = (max - o) / d;
    lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b));
  }
  return hi - lo > 1 ? [lo, hi] : null;
}

/** A marking found beside the line as drawn: the line it lies on, as `d = a + b t` (distance across
 * the line as drawn, at distance t along it from the stretch's middle), and how far that is from it. */
type Found = { kind: Marking; a: number; b: number; apart: number; strength: number };
/** How far a line `a + b t` lies from the line as drawn, on average along the stretch. */
function apartOf(a: number, b: number, half: number): number {
  const p = Math.abs(a), q = Math.abs(b) * half;
  return p >= q ? p : (p * p + q * q) / (2 * q);
}

/** The marking nearest a stretch of line as drawn (its two ends, picture points 0..1 across and down),
 * or null when no marking lies within the band beside it, or too little of the line is in the picture.
 * `prefer` takes the nearest marking of that kind instead, when there is one.
 * Only the stretch (and a little either side, where the line as drawn is too short) is searched, and
 * the snapped line is given between the points beside the stretch's ends: a line laid across the whole
 * frame would run on past the pitch, as far as the horizon. */
export function snapLine(map: MarkingMap, [a, b]: [Point, Point], prefer?: Marking): Snapped | null {
  const { width: w, height: h } = map;
  const p0 = [a[0] * w, a[1] * h], p1 = [b[0] * w, b[1] * h], len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  if (!(len > 1e-6)) return null;
  const u = [(p1[0] - p0[0]) / len, (p1[1] - p0[1]) / len], n = [-u[1], u[0]], frame = clip(p0, u, w, h), margin = 0.05 * len + 10;
  if (!frame || Math.min(frame[1], len) - Math.max(frame[0], 0) < MIN_STRETCH * w) return null;
  const span = [Math.max(frame[0], -margin), Math.min(frame[1], len + margin)];
  // The stretch of the line in the frame, about its middle.
  const mid = [p0[0] + u[0] * (span[0] + span[1]) / 2, p0[1] + u[1] * (span[0] + span[1]) / 2], half = (span[1] - span[0]) / 2;
  const band = Math.max(12, Math.round(BAND * h)), reach = band + half * Math.sin(TURN) + 2;
  const across = (x: number, y: number) => (x - mid[0]) * n[0] + (y - mid[1]) * n[1], along = (x: number, y: number) => (x - mid[0]) * u[0] + (y - mid[1]) * u[1];
  const found = [...paintLines(map, mid, u, half, band, reach), ...coneRows(map.cones, across, along, half, band, reach)];
  found.sort((x, y) => x.apart - y.apart || y.strength - x.strength);
  const pick = prefer ? found.find(f => f.kind === prefer) : found[0];
  if (!pick) return null;
  const other = found.find(f => f.kind !== pick.kind);
  const at = (t: number): Point => { const d = pick.a + pick.b * t; return [(mid[0] + t * u[0] + d * n[0]) / w, (mid[1] + t * u[1] + d * n[1]) / h]; };
  // The snapped line beside the ends of the stretch as drawn; how far it moved at the middle, in analysis pixels.
  return { to: [at(along(p0[0], p0[1])), at(along(p1[0], p1[1]))], kind: pick.kind, shift: Math.abs(pick.a), ...(other ? { other: { kind: other.kind, apart: apartOf(other.a - pick.a, other.b - pick.b, half) } } : {}) };
}

/** Painted lines beside the stretch (see the head of the file), each refined to its middle. */
function paintLines(map: MarkingMap, mid: number[], u: number[], half: number, band: number, reach: number): Found[] {
  const { width: w, height: h, paint } = map, n = [-u[1], u[0]];
  const turns = Math.round(TURN / TURN_STEP), angles = 2 * turns + 1, bins = Math.max(1, Math.ceil((2 * half) / BIN)), offsets = 2 * band + 1;
  // The paint pixels that could lie on any line tried.
  const px: number[] = [], py: number[] = [], pw: number[] = [];
  const corners = [-1, 1].flatMap(s => [-1, 1].map(t => [mid[0] + s * (half + 2) * u[0] + t * reach * n[0], mid[1] + s * (half + 2) * u[1] + t * reach * n[1]]));
  const xs = corners.map(c => c[0]), ys = corners.map(c => c[1]);
  for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(h - 1, Math.ceil(Math.max(...ys))); y++) {
    for (let x = Math.max(0, Math.floor(Math.min(...xs))); x <= Math.min(w - 1, Math.ceil(Math.max(...xs))); x++) {
      const s = paint[y * w + x];
      if (!s) continue;
      // A pixel covers x..x+1 of the picture, so its centre is half a pixel in.
      const dx = x + 0.5 - mid[0], dy = y + 0.5 - mid[1];
      if (Math.abs(dx * n[0] + dy * n[1]) <= reach && Math.abs(dx * u[0] + dy * u[1]) <= half + 2) { px.push(dx); py.push(dy); pw.push(s); }
    }
  }
  if (px.length < 4) return [];
  // Which stretches of each line tried have paint on them.
  const dirs = Array.from({ length: angles }, (_, k) => { const t = (k - turns) * TURN_STEP, c = Math.cos(t), s = Math.sin(t); return { t, u: [c * u[0] - s * u[1], s * u[0] + c * u[1]], n: [-(s * u[0] + c * u[1]), c * u[0] - s * u[1]] }; });
  const covered = new Uint8Array(angles * offsets * bins);
  for (let k = 0; k < angles; k++) {
    const { u: uk, n: nk } = dirs[k];
    for (let i = 0; i < px.length; i++) {
      const d = px[i] * nk[0] + py[i] * nk[1], di = Math.round(d) + band;
      if (di < 0 || di >= offsets) continue;
      const ti = Math.floor((px[i] * uk[0] + py[i] * uk[1] + half) / BIN);
      if (ti >= 0 && ti < bins) covered[(k * offsets + di) * bins + ti] = 1;
    }
  }
  // Where something crosses the band (another pitch line) it fills much of the band's width at that
  // place along the line; paint along the line fills a few pixels of it.
  const crossed = new Uint8Array(angles * bins);
  for (let k = 0; k < angles; k++) for (let t = 0; t < bins; t++) {
    let rows = 0;
    for (let di = 0; di < offsets; di++) rows += covered[(k * offsets + di) * bins + t];
    crossed[k * bins + t] = rows > offsets / 4 ? 1 : 0;
  }
  // Each line tried, a pixel either side counted as on it: its covered length, and how far along the stretch it runs.
  const look = (k: number, di: number) => {
    let count = 0, longest = 0, run = 0, first = -1, last = -1;
    for (let t = 0; t < bins; t++) {
      if (crossed[k * bins + t]) { run = 0; continue; }
      let on = false;
      for (let e = -1; e <= 1 && !on; e++) { const dj = di + e; if (dj >= 0 && dj < offsets && covered[(k * offsets + dj) * bins + t]) on = true; }
      if (on) { count++; run++; longest = Math.max(longest, run); if (first < 0) first = t; last = t; } else run = 0;
    }
    return { count, longest, spread: first < 0 ? 0 : (last - first + 1) / bins };
  };
  type Cell = { k: number; di: number; count: number; longest: number; spread: number };
  const cells: Cell[] = [];
  for (let k = 0; k < angles; k++) for (let di = 0; di < offsets; di++) cells.push({ k, di, ...look(k, di) });
  const cell = (k: number, di: number) => (k >= 0 && k < angles && di >= 0 && di < offsets ? cells[k * offsets + di] : undefined);
  // Paint: a long covered stretch along a good part of the stretch as drawn. A line turned across
  // paint covers only a short piece of it.
  const isPaint = (c: Cell) => c.spread >= SPREAD && c.longest * BIN >= 36 && c.count * BIN >= Math.max(36, 0.15 * 2 * half);
  // Each painted line once: the line that covers most of it among the lines turned and moved a little from it.
  const peaks = cells.filter(c => {
    if (!isPaint(c)) return false;
    for (let dk = -2; dk <= 2; dk++) for (let dd = -3; dd <= 3; dd++) {
      const o = (dk || dd) && cell(c.k + dk, c.di + dd);
      if (o && (o.count > c.count || (o.count === c.count && (dk < 0 || (dk === 0 && dd < 0))))) return false;
    }
    return true;
  });
  const lines = peaks.map(c => {
    // The paint's middle, stretch by stretch, then a straight line through those middles; then again
    // about that line, so the window round the paint is centred on it, not on the whole-pixel guess.
    const { t: turn, u: uk, n: nk } = dirs[c.k], d0 = c.di - band;
    let fit = { a: 0, b: 0 };
    for (let pass = 0; pass < 3; pass++) {
      const acc = Array.from({ length: bins }, () => ({ w: 0, t: 0, d: 0 }));
      for (let i = 0; i < px.length; i++) {
        const t = px[i] * uk[0] + py[i] * uk[1], d = px[i] * nk[0] + py[i] * nk[1] - d0;
        if (Math.abs(d - fit.a - fit.b * t) > 3.5) continue;
        const ti = Math.floor((t + half) / BIN);
        if (ti < 0 || ti >= bins) continue;
        acc[ti].w += pw[i]; acc[ti].t += pw[i] * t; acc[ti].d += pw[i] * d;
      }
      let pts = acc.filter(q => q.w > 0).map(q => ({ t: q.t / q.w, d: q.d / q.w, w: q.w }));
      for (let round = 0; round < 3 && pts.length >= 2; round++) {
        fit = lineFit(pts);
        const kept = pts.filter(q => Math.abs(q.d - fit.a - fit.b * q.t) <= 1.5);
        if (kept.length === pts.length || kept.length < 2) break;
        pts = kept;
      }
    }
    // The fitted line, d' = A + B t' along the turned line, in the frame of the line as drawn: a point
    // at t' lies at t = cs t' - sn d', d = sn t' + cs d' there, so d = aa + bb t.
    const cs = Math.cos(turn), sn = Math.sin(turn), A = d0 + fit.a, B = fit.b;
    const bb = (sn + cs * B) / (cs - sn * B), aa = cs * A + sn * A * bb;
    return { kind: "paint" as const, a: aa, b: bb, apart: apartOf(aa, bb, half), strength: c.count };
  }).filter(l => onGrass(map, mid, u, half, l.a, l.b));
  // A weak line that crosses a much stronger painted line within the stretch is a piece of that
  // line seen at a slant, not a line of its own. Parallel lines (two painted touchlines) never cross.
  return lines.filter(x => !lines.some(y => {
    if (y.strength < 2 * x.strength || Math.abs(y.b - x.b) < 1e-9) return false;
    const t = (y.a - x.a) / (x.b - y.b);
    return Math.abs(t) <= half;
  }));
}

/** Whether a line found as paint lies on the grass: green turf just beyond its edge on one side (the
 * pitch) and turf-coloured ground on the other (the turf beyond a touchline may be grey in haze, or a
 * path), along most of the places it is painted. A white bar against trees, a fence or a net (a goal's
 * crossbar, a board) has neither. `d = a + b t` across the line as drawn, as in Found. */
function onGrass(map: MarkingMap, mid: number[], u: number[], half: number, a: number, b: number): boolean {
  const { width: w, height: h, paint, grass } = map, n = [-u[1], u[0]], m = [u[0] - b * n[0], u[1] - b * n[1]], len = Math.hypot(m[0], m[1]), across = [-m[1] / len, m[0] / len];
  const at = (x: number, y: number) => { const X = Math.floor(x), Y = Math.floor(y); return X >= 0 && Y >= 0 && X < w && Y < h ? Y * w + X : -1; };
  let painted = 0;
  const green = [0, 0], ground = [0, 0];
  for (let t = -half + BIN / 2; t <= half; t += BIN) {
    const d = a + b * t, x = mid[0] + t * u[0] + d * n[0], y = mid[1] + t * u[1] + d * n[1];
    let on = false;
    for (let e = -1; e <= 1 && !on; e++) { const k = at(x + e * across[0], y + e * across[1]); on = k >= 0 && paint[k] > 0; }
    if (!on) continue;
    painted++;
    // Turf from two to seven pixels out from the paint's middle: past the edge of a line up to eight wide.
    [1, -1].forEach((s, i) => {
      let best = 0;
      for (let e = 2; e <= 7 && best < 2; e++) { const k = at(x + s * e * across[0], y + s * e * across[1]); if (k >= 0) best = Math.max(best, grass[k]); }
      if (best >= 1) ground[i]++;
      if (best === 2) green[i]++;
    });
  }
  return painted > 0 && ground.every(c => c >= 0.5 * painted) && Math.max(...green) >= 0.5 * painted;
}

/** Rows of cones beside the stretch: lines through two cones with at least three cones beside them,
 * along a good part of the stretch, or two where the line as drawn runs through both. Hand-placed cones are not quite in line (the Stoke near touchline's
 * are a third of a cone's width out), so "beside" allows half a cone's width either side. A row stands
 * out: three times as many cones lie on it as chance would put there, given how thick they lie round it
 * (the Stoke 3G pitch has flat marker discs scattered all over it). Rows that share cones are one row,
 * the one with most cones on it and, of those, the straightest. */
function coneRows(cones: Cone[], across: (x: number, y: number) => number, along: (x: number, y: number) => number, half: number, band: number, reach: number): Found[] {
  const near = cones.map(c => ({ t: along(c.x, c.y), d: across(c.x, c.y), size: c.size })).filter(c => Math.abs(c.d) <= reach && Math.abs(c.t) <= half + 2);
  if (near.length < 2) return [];
  type Near = (typeof near)[number];
  // How many separate cones: blobs closer along the line than two cone widths are one.
  const distinct = (row: Near[]) => { const ts = row.map(c => c.t).sort((x, y) => x - y); let count = 0, last = -Infinity; for (let i = 0; i < ts.length; i++) { if (ts[i] - last > 2 * Math.max(3, row[0].size)) count++; last = ts[i]; } return count; };
  const off = (c: Near, a: number, b: number) => Math.abs(c.d - a - b * c.t) / Math.hypot(1, b), slack = (c: Near) => Math.max(2, 0.5 * c.size);
  const beside = (c: Near, a: number, b: number) => off(c, a, b) <= slack(c);
  // How many cones chance would put beside a line as long as the stretch, the cones lying as thick as
  // they do beside it: a row has three times that.
  const density = near.length / (2 * reach * 2 * (half + 2));
  const chance = (row: Near[]) => density * 2 * (row.reduce((s, c) => s + slack(c), 0) / row.length) * 2 * half;
  const rows = new Map<string, Found & { on: number[]; spread: number }>();
  for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) {
    const p = near[i], q = near[j];
    if (Math.abs(q.t - p.t) < 1e-6) continue;
    const b = (q.d - p.d) / (q.t - p.t), a = p.d - b * p.t;
    if (Math.abs(Math.atan(b)) > TURN || apartOf(a, b, half) > band) continue;
    // The cones within a cone's width of the line through the two (two cones on the same side of a
    // row lie a little off it), the straight line through their centres, then the cones beside that.
    let inliers = near.filter(c => off(c, a, b) <= 2 * slack(c));
    if (distinct(inliers) < 3) continue;
    let fit = lineFit(inliers.map(c => ({ ...c, w: 1 })));
    for (let round = 0; round < 3; round++) {
      const next = near.filter(c => beside(c, fit.a, fit.b));
      if (distinct(next) < 3) { inliers = next; break; }
      const same = next.length === inliers.length && next.every((c, k) => c === inliers[k]);
      inliers = next; fit = lineFit(inliers.map(c => ({ ...c, w: 1 })));
      if (same) break;
    }
    if (distinct(inliers) < 3) continue;
    const ts = inliers.map(c => c.t), spread = (Math.max(...ts) - Math.min(...ts)) / (2 * half);
    if (spread < SPREAD || Math.abs(Math.atan(fit.b)) > TURN || apartOf(fit.a, fit.b, half) > band) continue;
    if (inliers.length < 3 * chance(inliers)) continue;
    const on = inliers.map(c => near.indexOf(c)).sort((x, y) => x - y), key = on.join(",");
    const spreadOff = Math.sqrt(inliers.reduce((s, c) => s + off(c, fit.a, fit.b) ** 2, 0) / inliers.length);
    if (!rows.has(key)) rows.set(key, { kind: "cones", a: fit.a, b: fit.b, apart: apartOf(fit.a, fit.b, half), strength: distinct(inliers), on, spread: spreadOff });
  }
  // Two cones are a row only where the line as drawn already runs through both, a cone's width either
  // side: someone laid it along a row of which two cones are in the picture (Stoke at 150 s, the far
  // touchline). Two cones anywhere else pull nothing: any two cones make a line.
  for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) {
    const p = near[i], q = near[j];
    if (Math.abs(p.d) > 2 * slack(p) || Math.abs(q.d) > 2 * slack(q) || Math.abs(q.t - p.t) < SPREAD * 2 * half) continue;
    const b = (q.d - p.d) / (q.t - p.t), a = p.d - b * p.t, key = `${i},${j}`;
    if (Math.abs(Math.atan(b)) > TURN || 2 < 3 * chance([p, q]) || rows.has(key)) continue;
    rows.set(key, { kind: "cones", a, b, apart: apartOf(a, b, half), strength: 2, on: [i, j], spread: 0 });
  }
  const kept: (Found & { on: number[] })[] = [];
  for (const r of [...rows.values()].sort((x, y) => y.strength - x.strength || x.spread - y.spread)) {
    if (kept.every(k => k.on.filter(i => r.on.includes(i)).length < 2)) kept.push(r);
  }
  return kept.map(({ kind, a, b, apart, strength }) => ({ kind, a, b, apart, strength }));
}

/** The weighted least-squares line d = a + b t through some points. */
function lineFit(pts: { t: number; d: number; w: number }[]): { a: number; b: number } {
  let sw = 0, st = 0, sd = 0, stt = 0, std = 0;
  for (const q of pts) { sw += q.w; st += q.w * q.t; sd += q.w * q.d; stt += q.w * q.t * q.t; std += q.w * q.t * q.d; }
  const det = sw * stt - st * st;
  return Math.abs(det) > 1e-9 * sw * sw ? { a: (stt * sd - st * std) / det, b: (sw * std - st * sd) / det } : { a: sd / sw, b: 0 };
}
