import { describe, expect, it } from "vitest";
import { labCamera } from "./decisions";
import { rayPanorama } from "./atlasGeometry";
import { boundaryAt, halfwayAt } from "./boundary";
import type { Review } from "./labTypes";
import { PITCH_CORNERS, type Point } from "./landmarks";
import { panoramaBoundaryAt, panoramaLineAt, registrationSteady, type PanoramaReview } from "./panorama";
import { buildCamera, type Corners } from "./pitch";
import { lineGround, posesOf, startRect, viewRect } from "./pitchLines";
import { panoramaMatrixAt } from "./panorama";
import { atlas, ATLAS_ID, HASH, motion, rockingAtlas, sampled } from "./syntheticCamera.testdata";

/* 261108 U11 v Stoke (owner, 3 December 2026): "the homography just keeps on jumping around as the
 * camera moves". The run's registered poses rock from one sample to the next against the camera's
 * measured motion, and the outline accepted on the atlas was drawn through them. */
/** The synthetic camera sampled five times a second for 8 s: 40 steps, as a real run has hundreds. The
 * middle sample (4 s, index 20) is one of the registered poses that are right. */
const TIMES = Array.from({ length: 41 }, (_, i) => Math.round(i * 20) / 100);
const { data: TRUE_ATLAS, motion: MOTION } = sampled(TIMES), ROCKING = rockingAtlas(0.08, TRUE_ATLAS);
const review = (extra: Partial<Review>): Review => ({ revision: 1, source_sha256: HASH, events: [], identities: [], reviewed_intervals: [], review_complete: false, track_labels: [], group_labels: [], rejected_suggestions: [], ...extra });
/** The true pitch's corners and halfway line, as atlas points (the fixture's atlas rays are true world rays). */
const ground = ([u, v]: Point): Point => rayPanorama(atlas(), [u * 60 - 30, 10, v * 40 + 20]);
const accepted: PanoramaReview = { panorama_id: ATLAS_ID, points: PITCH_CORNERS.map(ground) as Corners, halfway: [ground([0.5, 0]), ground([0.5, 1])], accepted: true };
const trueOutline = (t: number) => panoramaBoundaryAt({ data: TRUE_ATLAS, review: accepted }, t);
const trueHalfway = (t: number) => panoramaLineAt(TRUE_ATLAS, accepted.halfway!, t);
const gap = (a: Corners | null, b: Corners | null) => (a && b && a.length === b.length ? Math.max(...a.map((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1]))) : Infinity);

describe("do the registered poses move as the camera moves?", () => {
  it("yes, when every registered step agrees with the measured motion", () => {
    expect(registrationSteady(TRUE_ATLAS, buildCamera(MOTION))).toBe(true);
  });
  it("no, when the registered poses rock from one sample to the next", () => {
    expect(registrationSteady(ROCKING, buildCamera(MOTION))).toBe(false);
  });
  it("cannot tell, so trusts the registration, from a handful of steps", () => {
    // Nine samples: one bad step would be an eighth of them.
    expect(registrationSteady(rockingAtlas(), buildCamera(motion()))).toBe(true);
  });
  it("cannot tell, so trusts the registration, when the motion is not on the registration's sample times", () => {
    const other = { times: [0, 4, 8], steps: [[1, 0, 0, 0, 1, 0, 0, 0, 1], [1, 0, 0, 0, 1, 0, 0, 0, 1]], cuts: [false, false], source_sha256: HASH };
    expect(registrationSteady(ROCKING, buildCamera(other))).toBe(true);
  });
  it("judges only steps within one shot, between two registered samples", () => {
    // A cut part way: the registered poses still rock inside the shots.
    expect(registrationSteady(ROCKING, buildCamera({ ...MOTION, cuts: MOTION.cuts.map((_, i) => i === 10) }))).toBe(false);
    // With every other sample unsolved there is no registered step to judge at all.
    const sparse = { ...ROCKING, frame_to_world: ROCKING.frame_to_world!.map((m, i) => (i % 2 ? null : m)) };
    expect(registrationSteady(sparse, buildCamera(MOTION))).toBe(true);
  });
});

describe("the outline accepted on the atlas, on a run whose registered poses rock", () => {
  const camera = labCamera(MOTION, ROCKING, review({ pitch_panorama: accepted }), HASH)!;
  it("is carried by the camera's measured motion, so it stays on the ground at every moment", () => {
    // The shot's middle sample (4 s) is registered right, and the motion is true, so the outline is true throughout.
    for (const t of TIMES) expect(gap(boundaryAt(camera, [], [], t), trueOutline(t)), `at ${t} s`).toBeLessThan(1e-6);
    // Between samples both are blended from their neighbours, each pose set at its own scale: within 4 px of 1920.
    for (const t of [0.5, 3.3, 6.75]) expect(gap(boundaryAt(camera, [], [], t), trueOutline(t)), `at ${t} s`).toBeLessThan(0.002);
    // Negative control: through the registered poses it jumps off the ground on every rocked sample.
    const registered = labCamera(MOTION, ROCKING, review({ pitch_panorama: accepted }), HASH)!;
    const old = { ...registered, panorama: { data: ROCKING, review: accepted } };
    expect(gap(boundaryAt(old, [], [], 0.2), trueOutline(0.2))).toBeGreaterThan(0.02);
  });
  it("draws its halfway line the same way", () => {
    for (const t of TIMES) expect(gap(halfwayAt(camera, t), trueHalfway(t)), `at ${t} s`).toBeLessThan(1e-6);
  });
  it("is where the pitch line editor opens, not a rectangle in front of the camera", () => {
    const g = lineGround(posesOf(camera))!, start = startRect(g, camera, 5)!, here = viewRect(g, panoramaMatrixAt(g.data, 5)!)!;
    // The pitch is 60 by 40 m and the camera 10 m up: 6 by 4 camera heights.
    expect(start.right - start.left).toBeCloseTo(6, 3);
    expect(start.far - start.near).toBeCloseTo(4, 3);
    expect(Math.abs(start.right - start.left - (here.right - here.left))).toBeGreaterThan(0.5);
  });
  it("the automatic proposal is carried the same way", () => {
    const proposed = { ...ROCKING, suggested_boundary: accepted.points, pitch_outline: { method: "painted_lines" } };
    const auto = labCamera(MOTION, proposed, review({}), HASH)!;
    expect(auto.proposal).toBeDefined();
    for (const t of TIMES) expect(gap(boundaryAt(auto, [], [], t), trueOutline(t)), `at ${t} s`).toBeLessThan(1e-6);
  });
  it("says the run's registration cannot be trusted, so the page can say to set the pitch on the video", () => {
    expect(camera.unsteady).toBe(true);
    expect(labCamera(MOTION, TRUE_ATLAS, review({ pitch_panorama: accepted }), HASH)!.unsteady).toBeFalsy();
  });
});

describe("a run whose registered poses move as the camera moves", () => {
  it("keeps drawing the accepted outline through its registered poses", () => {
    const camera = labCamera(MOTION, TRUE_ATLAS, review({ pitch_panorama: accepted }), HASH)!;
    expect(camera.panorama!.data.frame_to_world).toEqual(TRUE_ATLAS.frame_to_world);
  });
});
