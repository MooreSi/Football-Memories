import { describe, expect, it } from "vitest";
import { clearOf, mean, pointsOf } from "./squadAlbum";
import { lightless } from "./squadLight";
import type { SquadPiece, SquadTracks } from "./squadNumbers";

/** Spec 1700. Three players who differ a little in the first two numbers of their pictures, and light that moves everybody a lot in the third. */
const STEP = 1 / 12, HOME: Record<string, number[]> = { "4": [3, 0, 0], "7": [-3, 0, 0], "9": [0, 3, 0] };
function match(light: number, stretches = 12): SquadTracks {
  const bytes: number[] = [], pieces: SquadPiece[] = [];
  Object.entries(HOME).forEach(([n, home], k) => { for (let s = 0; s < stretches; s++) {
    const id = pieces.length, first = bytes.length / 3, t = Array.from({ length: 10 }, (_, i) => i);
    for (const i of t) home.forEach((v, d) => bytes.push(Math.round((v + (d === 2 ? (s % 2 ? light : -light) : 0) + Math.sin((id * 31 + i * 7 + d * 3 + k) * 12.9898)) / STEP)));
    pieces.push({ id, w: 0, track: id, from_s: 0, to_s: 10, a: [0, 0], b: [0, 0], keeper: false, votes: { [n]: 4 }, reads: [], pics: { first, t, clear: "1".repeat(10) } } as SquadPiece);
  } });
  return { version: 1, pitch: { length_m: 60, width_m: 40 }, outfield: 3, windows: [{ job_id: "a".repeat(32), offset_s: 0, duration_s: 900 }], pieces, links: [], album: { dims: 3, step: STEP, spread: [6, 6, 30], data: btoa(String.fromCharCode(...bytes.map(b => b & 255))) } } as SquadTracks;
}
/** How far apart sun and shade put one player, beside how far apart two players in one light are. */
const lightOverPlayers = (d: SquadTracks, points: ReturnType<typeof pointsOf>) => { const at = (i: number) => mean(points, clearOf(d.pieces[i])).at, far = (a: number, b: number) => Math.hypot(...at(a).map((v, k) => v - at(b)[k])); return far(0, 1) / far(0, 12); };

describe("pictures without the light", () => {
  it("brings one player's sun and shade together, nearer than two players", () => {
    const d = match(8);
    expect(lightOverPlayers(d, pointsOf(d.album!))).toBeGreaterThan(2);
    expect(lightOverPlayers(d, lightless(d))).toBeLessThan(0.7);
  });
  it("leaves a match alone where too few numbers are read to tell", () => {
    const few = match(8, 4); expect(lightless(few)).toBe(pointsOf(few.album!));
    const unread = match(8); for (const p of unread.pieces) p.votes = {}; expect(lightless(unread)).toBe(pointsOf(unread.album!));
  });
});
