import type { Frame } from "./markingSnap";
import type { Point } from "./landmarks";

/* Synthetic frames for the marking snap: grass with mowing stripes and noise, and white markings drawn
 * anti-aliased at known positions (picture pixels). No real footage. */
export function grass(width: number, height: number, seed = 7): Frame {
  let s = seed;
  const rand = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const stripe = Math.floor((x + 0.3 * y) / (width / 12)) % 2 ? 14 : 0, k = (y * width + x) * 4;
    data[k] = 62 + stripe + rand() * 24; data[k + 1] = 112 + stripe + rand() * 24; data[k + 2] = 44 + stripe * 0.5 + rand() * 16; data[k + 3] = 255;
  }
  return { width, height, data };
}
const paint = (f: Frame, x: number, y: number, cover: number, colour: number[]) => {
  if (x < 0 || y < 0 || x >= f.width || y >= f.height || cover <= 0) return;
  const k = (y * f.width + x) * 4, c = Math.min(1, cover);
  for (let i = 0; i < 3; i++) f.data[k + i] = f.data[k + i] * (1 - c) + colour[i] * c;
};
const WHITE = [236, 238, 232];
/** A painted line through two picture points (pixel centres at x + 0.5), `thick` pixels wide. */
export function line(f: Frame, a: Point, b: Point, thick: number, colour = WHITE) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
  for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
    const d = Math.abs((x + 0.5 - a[0]) * n[0] + (y + 0.5 - a[1]) * n[1]);
    paint(f, x, y, thick / 2 + 0.5 - d, colour);
  }
}
/** A painted stretch between two picture points only. */
export function segment(f: Frame, a: Point, b: Point, thick: number) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  const lo = [Math.min(a[0], b[0]) - thick, Math.min(a[1], b[1]) - thick], hi = [Math.max(a[0], b[0]) + thick, Math.max(a[1], b[1]) + thick];
  for (let y = Math.max(0, Math.floor(lo[1])); y < Math.min(f.height, Math.ceil(hi[1])); y++) for (let x = Math.max(0, Math.floor(lo[0])); x < Math.min(f.width, Math.ceil(hi[0])); x++) {
    const px = x + 0.5 - a[0], py = y + 0.5 - a[1], t = Math.max(0, Math.min(len, px * u[0] + py * u[1]));
    paint(f, x, y, thick / 2 + 0.5 - Math.hypot(px - t * u[0], py - t * u[1]), WHITE);
  }
}
/** A flat cone disc seen from the side: an ellipse twice as wide as tall, centred on a picture point. */
export function cone(f: Frame, [cx, cy]: Point, r: number) {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - 2 * r); x <= Math.ceil(cx + 2 * r); x++) {
    const d = Math.hypot((x + 0.5 - cx) / 2, y + 0.5 - cy);
    paint(f, x, y, r / 2 + 0.5 - d, WHITE);
  }
}
export function block(f: Frame, x0: number, y0: number, x1: number, y1: number, colour = WHITE) {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) paint(f, x, y, 1, colour);
}
/** Where a line through two picture points is at x. */
export const yAt = (a: Point, b: Point, x: number) => a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
