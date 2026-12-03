import { expect, it } from "vitest";
import { buildCamera, outlineAt, type CameraMotion } from "./pitch";

/** App spec 1010: the worker writes `locked_steps` beside the measured `steps`, the same camera
 * motion kept on the painted pitch lines. The Lab's camera follows them when they are there. */
const shift = (dx: number) => [1, 0, dx, 0, 1, 0, 0, 0, 1];
const CORNERS: [number, number][] = [[0.1, 0.9], [0.9, 0.9], [0.8, 0.3], [0.2, 0.3]];
const measured: CameraMotion = { times: [0, 1, 2, 3], steps: [shift(-0.1), shift(-0.1), shift(-0.1)], cuts: [false, false, false] };
const withLocked = (locked: number[][]) => ({ ...measured, locked_steps: locked }) as CameraMotion;

it("carries a pitch mark with the locked steps when the run has them", () => {
  const camera = buildCamera(withLocked([shift(-0.12), shift(-0.1), shift(-0.08)]));
  const mark = [{ time_s: 0, corners: CORNERS }];
  expect(outlineAt(camera, mark, 1)![0][0]).toBeCloseTo(-0.02);
  expect(outlineAt(camera, mark, 3)![0][0]).toBeCloseTo(-0.2);
  expect(outlineAt(camera, mark, 2)![0][0]).toBeCloseTo(-0.12);
});

it("keeps the measured steps without locked steps, or when their count does not match", () => {
  const mark = [{ time_s: 0, corners: CORNERS }];
  expect(outlineAt(buildCamera(measured), mark, 1)![0][0]).toBeCloseTo(0);
  const short = buildCamera(withLocked([shift(-0.12), shift(-0.1)]));
  expect(outlineAt(short, mark, 1)![0][0]).toBeCloseTo(0);
  const broken = buildCamera(withLocked([shift(-0.12), [1, 0], shift(-0.1)]));
  expect(outlineAt(broken, mark, 1)![0][0]).toBeCloseTo(0);
});

it("still starts again at a cut", () => {
  const cut: CameraMotion = { ...measured, cuts: [false, true, false] };
  const camera = buildCamera({ ...cut, locked_steps: [shift(-0.12), [1, 0, 0, 0, 1, 0, 0, 0, 1], shift(-0.08)] } as CameraMotion);
  expect(camera.segment).toEqual([0, 0, 1, 1]);
  expect(outlineAt(camera, [{ time_s: 0, corners: CORNERS }], 1)![0][0]).toBeCloseTo(-0.02);
  expect(outlineAt(camera, [{ time_s: 0, corners: CORNERS }], 2.5)).toBeNull();
});
