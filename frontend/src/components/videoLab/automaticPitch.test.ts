import { describe, expect, it } from "vitest";
import { automaticPitchSize, labCamera, usableMarks } from "./decisions";
import type { Review } from "./labTypes";
import { PITCH_CORNERS } from "./landmarks";
import { outlineAt, type CameraMotion, type Corners, type PitchKeyframe } from "./pitch";
import type { PanoramaReview } from "./panorama";
import { rayPanorama } from "./atlasGeometry";
import { ATLAS_ID, HASH, atlas, sampled, truth } from "./syntheticCamera.testdata";

/* Spec 1150: on Hudl footage the worker fits the pitch to the painted 11v11 lines and sends it in
 * camera_motion.json as pitch marks (`pitch_calibration.keyframes`). Until you place the pitch
 * yourself, the lab uses them as it would your marks. */
const TIMES = Array.from({ length: 41 }, (_, i) => Math.round(i * 20) / 100);
const { data: ATLAS, motion: MOTION } = sampled(TIMES);
const review = (extra: Partial<Review> = {}): Review => ({ revision: 1, source_sha256: HASH, events: [], identities: [], reviewed_intervals: [], review_complete: false, track_labels: [], group_labels: [], rejected_suggestions: [], ...extra });
const mark = (t: number): PitchKeyframe => ({ time_s: t, corners: PITCH_CORNERS.map(p => truth(t, p as [number, number])) as Corners });
const trueCorners = (t: number) => PITCH_CORNERS.map(p => truth(t, p as [number, number])) as Corners;
const gap = (a: Corners | null, b: Corners | null) => (a && b ? Math.max(...a.map((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1]))) : Infinity);
const withCalibration = (keyframes: PitchKeyframe[], source = HASH): CameraMotion =>
  ({ ...MOTION, source_sha256: source, pitch_calibration: { method: "painted_lines_11v11", requires_review: true, keyframes } });

describe("the worker's pitch from the painted lines", () => {
  const motion = withCalibration([mark(1), mark(6)]);

  it("places the pitch on a run you have not marked, carried by the camera's motion between its moments", () => {
    const camera = labCamera(motion, ATLAS, review(), HASH)!;
    expect(camera.automatic).toBe(true);
    const marks = usableMarks(camera, review());
    for (const t of [0, 1, 2.6, 4, 6, 8]) expect(gap(outlineAt(camera, marks, t), trueCorners(t)), `at ${t} s`).toBeLessThan(1e-3);
  });

  it("works the same on a run with no whole-pitch picture", () => {
    const camera = labCamera(motion, undefined, review(), HASH)!;
    expect(camera.automatic).toBe(true);
    const marks = usableMarks(camera, review());
    expect(marks).toHaveLength(2);
    for (const t of [1, 3.4, 6]) expect(gap(outlineAt(camera, marks, t), trueCorners(t)), `at ${t} s`).toBeLessThan(1e-3);
  });

  it("gives way to the pitch you placed on the video", () => {
    const yours = review({ pitch_keyframes: [{ time_s: 2, corners: [[0.1, 0.9], [0.9, 0.9], [0.8, 0.3], [0.2, 0.3]] }] });
    const camera = labCamera(motion, undefined, yours, HASH)!;
    expect(camera.automatic).toBeFalsy();
    expect(usableMarks(camera, yours)).toEqual(yours.pitch_keyframes);
  });

  it("gives way to an outline you accepted on the whole-pitch picture", () => {
    const ground = ([u, v]: [number, number]) => rayPanorama(atlas(), [u * 60 - 30, 10, v * 40 + 20]);
    const accepted: PanoramaReview = { panorama_id: ATLAS_ID, points: PITCH_CORNERS.map(p => ground(p as [number, number])) as Corners, halfway: [ground([0.5, 0]), ground([0.5, 1])], accepted: true };
    const camera = labCamera(motion, ATLAS, review({ pitch_panorama: accepted }), HASH)!;
    expect(camera.automatic).toBeFalsy();
    expect(camera.markers).toBeUndefined();
    expect(usableMarks(camera, review({ pitch_panorama: accepted }))).toEqual([]);
  });

  it("is not used from another video's camera motion", () => {
    const camera = labCamera(withCalibration([mark(1)], "c".repeat(64)), undefined, review(), HASH)!;
    expect(camera.automatic).toBeFalsy();
    expect(usableMarks(camera, review())).toEqual([]);
  });
});

describe("the size of the game the painted lines place", () => {
  it("is measured from the full pitch it sits on: half of 105 x 68 is 68 x 52.5", () => {
    const motion = { ...withCalibration([mark(1)]), pitch_calibration: { method: "painted_lines_11v11", keyframes: [mark(1)], game: { name: "near_half", rect_m: [0, 0, 52.5, 68] } } };
    const camera = labCamera(motion, undefined, review(), HASH)!;
    expect(automaticPitchSize(motion, camera)).toEqual({ length_m: 68, width_m: 52.5 });
  });
  it("is not used once your marks place the pitch", () => {
    const motion = { ...withCalibration([mark(1)]), pitch_calibration: { method: "painted_lines_11v11", keyframes: [mark(1)], game: { name: "near_half", rect_m: [0, 0, 52.5, 68] } } };
    const yours = review({ pitch_keyframes: [mark(2)] });
    expect(automaticPitchSize(motion, labCamera(motion, undefined, yours, HASH))).toBeUndefined();
  });
});
