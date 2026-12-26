import type { SquadPiece } from "./squadNumbers";

/** The worker's pictures of our players as numbers (spec 1500), as `squadTeach` and `squadAuto` read them. */
export type SquadAlbum = { dims: number; step: number; spread: number[]; data: string };
export type SquadPics = { first: number; t: number[]; clear: string };

/** `light` (spec 1700, `squadLight`): set where the light is taken out, how much one picture then scatters. */
export type Points = { dims: number; spread: number[]; at: Float32Array; light?: number };
const decoded = new WeakMap<SquadAlbum, Points>();
export function pointsOf(album: SquadAlbum): Points {
  let held = decoded.get(album);
  if (!held) {
    const raw = atob(album.data), at = new Float32Array(raw.length);
    for (let i = 0; i < raw.length; i++) { const v = raw.charCodeAt(i); at[i] = (v > 127 ? v - 256 : v) * album.step; }
    held = { dims: album.dims, spread: album.spread, at }; decoded.set(album, held);
  }
  return held;
}

export type Mean = { at: Float64Array; n: number };
export function mean(points: Points, places: number[]): Mean {
  const at = new Float64Array(points.dims);
  for (const i of places) for (let d = 0; d < points.dims; d++) at[d] += points.at[i * points.dims + d];
  for (let d = 0; d < points.dims; d++) at[d] /= Math.max(1, places.length);
  return { at, n: places.length };
}

export const picturesOf = (p: SquadPiece) => (p.pics?.t ?? []).map((_, i) => p.pics!.first + i);
export const clearOf = (p: SquadPiece) => picturesOf(p).filter((_, i) => p.pics!.clear[i] === "1");
