import { describe, expect, it } from "vitest";
import { rayPanorama } from "./atlasGeometry";
import type { BoxShape, Quad } from "./boxShapes";
import { labCamera, usableMarks } from "./decisions";
import { indexObservations, overlayAt } from "./LabVideo";
import type { Review } from "./labTypes";
import type { Camera, Corners, PitchKeyframe } from "./pitch";
import { penaltyBoxes } from "./pitchMarkers";
import { ATLAS_ID, HASH, atlas, motion, truth } from "./syntheticCamera.testdata";
import { asReview } from "./useLabData";
import { veoCamera } from "./veoAtlas";
import { atlas as VEO_ATLAS, geometry, L, SHA, W } from "./veoGeometry.testdata";

/* Spec 1480: the penalty boxes at both ends wherever anything places the pitch, not only where pitch
 * marks do. The synthetic camera's pitch is 60 x 40 m (a 7v7 box, 9 x 16 m). */
const SIZE = { length_m: 60, width_m: 40 };
const PITCH: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];
const NAMES = penaltyBoxes(SIZE).flatMap(b => [0, 1, 2].map(k => [b.points[k].pitch, b.points[k + 1].pitch] as const));
const draw = (camera: Camera | undefined, at: number, over: { marks?: PitchKeyframe[]; size?: typeof SIZE; shapes?: BoxShape[]; boundaries?: { time_s: number; points: Corners }[] } = {}) =>
  overlayAt({ w: 1920, h: 1080, index: indexObservations([]), teams: new Map(), selected: null, showBoxes: false, everyone: true, showBall: false, camera, size: SIZE, ...over }, at);
const off = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const ends = (line: Corners) => [line[0], line[line.length - 1]] as const;
/** Every side of both boxes starts and ends where the true camera sees it. */
const onTruth = (lines: Corners[], at: number, within: number) => {
  expect(lines).toHaveLength(6);
  lines.forEach((line, n) => { const [a, b] = ends(line); expect(off(a, truth(at, NAMES[n][0]))).toBeLessThan(within); expect(off(b, truth(at, NAMES[n][1]))).toBeLessThan(within); });
};
/** The synthetic pitch's corners on the whole-pitch picture. */
const onAtlas = PITCH.map(([u, v]) => rayPanorama(atlas(), [u * 60 - 30, 10, v * 40 + 20])) as Corners;
const review = (over: Partial<Review> = {}) => asReview({ source_sha256: HASH, ...over });

describe("penalty boxes on the player", () => {
  it("are drawn at both ends of a Veo run that Veo's own calibration places", () => {
    const camera = veoCamera(geometry, VEO_ATLAS, null, SHA), size = { length_m: L, width_m: W };
    const boxes = penaltyBoxes(size);
    // Frame 0 looks to the left end and frame 30 to the right one.
    for (const [frame, side] of [[0, 0], [30, 1]] as const) {
      const got = draw(camera, frame / 10, { size }), h = geometry.follow.ground[frame];
      expect(got.outline).not.toBeNull();
      const [near, far] = [boxes[side].points[1].pitch, boxes[side].points[2].pitch].map(([u, v]) => {
        const [x, y] = [u * L, v * W], q = [0, 1, 2].map(r => h[r * 3] * x + h[r * 3 + 1] * y + h[r * 3 + 2]);
        return [q[0] / q[2], q[1] / q[2]] as [number, number];
      });
      expect(got.boxes!.some(line => off(ends(line)[0], near) < 1e-6 && off(ends(line)[1], far) < 1e-6)).toBe(true);
    }
  });

  it("are drawn from the automatic outline found on the whole-pitch picture", () => {
    const camera = labCamera(motion(), { ...atlas(), suggested_boundary: onAtlas, pitch_outline: { method: "painted_lines" } }, review(), HASH)!;
    expect(camera.markers).toBeUndefined();
    onTruth(draw(camera, 4).boxes!, 4, 0.01);
  });

  it("are drawn from the pitch corners you confirmed", () => {
    const camera = labCamera(motion(), atlas(), review({ pitch_panorama: { panorama_id: ATLAS_ID, points: onAtlas, corners: onAtlas, accepted: true } }), HASH)!;
    onTruth(draw(camera, 4).boxes!, 4, 1e-6);
  });

  it("are drawn from marks the camera's motion carries, on a run with no whole-pitch picture", () => {
    const saved = review({ pitch_keyframes: [{ time_s: 0, corners: PITCH.map(p => truth(0, p)) }] }), camera = labCamera(motion(), undefined, saved, HASH)!;
    expect(camera.atlas).toBeUndefined();
    onTruth(draw(camera, 4, { marks: usableMarks(camera, saved) }).boxes!, 4, 1e-6);
  });

  it("cut a side where it passes behind the camera instead of dropping it", () => {
    // Off the end of a Veo pitch the near sides run beside and behind the camera; what is ahead is kept.
    const camera = veoCamera(geometry, VEO_ATLAS, null, SHA), size = { length_m: L, width_m: W };
    const wide: Quad = [[1, -0.7], [0.3, -0.7], [0.3, 0.9], [1, 0.9]];
    const lines = draw(camera, 3, { size, shapes: [{ time_s: 0, anchors: [], quads: { Right: wide } }] }).boxes!;
    expect(lines.flat(2).every(v => Number.isFinite(v))).toBe(true);
    const front = lines.find(l => l.some(p => p.every(v => v >= 0 && v <= 1)));
    expect(front).toBeDefined();
  });

  it("are not drawn where nothing says where the goal lines are", () => {
    const camera = labCamera(motion(), undefined, review(), HASH)!;
    expect(draw(camera, 4).boxes).toEqual([]);
    expect(draw(undefined, 4).boxes).toEqual([]);
    // A boundary alone is a shape round the grass, not a pitch with ends.
    const bounded = draw(camera, 4, { boundaries: [{ time_s: 4, points: [[0.1, 0.9], [0.9, 0.9], [0.5, 0.3]] }] });
    expect(bounded.outline).not.toBeNull();
    expect(bounded.boxes).toEqual([]);
  });

  it("take the corners you gave one box, and leave the other end alone", () => {
    const camera = labCamera(motion(), atlas(), review({ pitch_panorama: { panorama_id: ATLAS_ID, points: onAtlas, corners: onAtlas, accepted: true } }), HASH)!;
    const right: Quad = [[1, 0.25], [0.78, 0.3], [0.82, 0.72], [1, 0.7]];
    const lines = draw(camera, 4, { shapes: [{ time_s: 1, anchors: [], quads: { Right: right } }] }).boxes!;
    expect(off(ends(lines[0])[0], truth(4, NAMES[0][0]))).toBeLessThan(1e-6);
    expect(off(ends(lines[4])[0], truth(4, right[1]))).toBeLessThan(1e-6);
    expect(off(ends(lines[4])[1], truth(4, right[2]))).toBeLessThan(1e-6);
  });
});
