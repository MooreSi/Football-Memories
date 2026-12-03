import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Point } from "./landmarks";
import { panoramaMatrixAt } from "./panorama";
import { PitchLineLayer } from "./PitchLineLayer";
import { lineGround, planMap, rectOfMatrix, toPlan, type EditState, type Plan } from "./pitchLines";
import { atlas, M_TRUE, truth } from "./syntheticCamera.testdata";

/* Owner, 3 December 2026 (261108 U11 v Stoke, 5:15): "i cannot pull the near touchline backwards to
 * the white cones ... moving the green dots rotates the green line, i also need to be able to
 * resize/change the penalty box and it hasn't added one". Synthetic camera, 60 x 40 m pitch. */
const DATA = atlas(), G = lineGround(DATA)!, TRUE = rectOfMatrix(G, M_TRUE)!;
const state: EditState = { rect: TRUE, touched: [], dots: {} };
const FA = { depth: 9 / 60, width: 16 / 40 };
const layer = (s: EditState, at: number, onChange: (next: EditState) => void) => {
  render(<PitchLineLayer ground={G} pose={panoramaMatrixAt(DATA, at)} state={s} onChange={onChange} box={FA} />);
  const svg = screen.getByRole("img", { name: "Pitch lines being edited" });
  svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1600, height: 900, right: 1600, bottom: 900, x: 0, y: 0, toJSON: () => ({}) });
};
const plan = (at: number, p: Point) => toPlan(G, panoramaMatrixAt(DATA, at)!, p)!;
const minus = (a: Plan, b: Plan): Plan => [a[0] - b[0], a[1] - b[1]];
const pitchOf = (s: EditState, p: Plan) => { const m = planMap(s)!, q = [0, 3, 6].map(r => m[r] * p[0] + m[r + 1] * p[1] + m[r + 2]); return [q[0] / q[2], q[1] / q[2]]; };

beforeEach(() => { Object.assign(Element.prototype, { setPointerCapture: () => undefined, hasPointerCapture: () => true }); });
afterEach(() => { vi.restoreAllMocks(); });

describe("moving a whole line", () => {
  it("pulls the near touchline back without turning it: grabbed anywhere along it, it follows the pointer", () => {
    const onChange = vi.fn();
    layer(state, 0, onChange);
    const line = screen.getByRole("button", { name: "Move the near touchline without turning it" });
    // Grab the near touchline at its middle and pull it a twentieth of the width onto the pitch.
    const from = truth(0, [0.5, 0]), to = truth(0, [0.5, 0.05]);
    fireEvent.pointerDown(line, { clientX: from[0] * 1600, clientY: from[1] * 900, pointerId: 1 });
    fireEvent.pointerMove(line, { clientX: to[0] * 1600, clientY: to[1] * 900, pointerId: 1 });
    const next = onChange.mock.calls.at(-1)![0] as EditState;
    expect(next.touched).toEqual(["near"]);
    // Both dots moved by the same step on the ground: the line kept its direction.
    const was = screen.getAllByRole("slider", { name: /^Near touchline, dot/ }).map(d => plan(0, [Number(d.getAttribute("cx")) / 1600, Number(d.getAttribute("cy")) / 900]));
    const step = minus(plan(0, to), plan(0, from));
    next.dots.near!.forEach((d, i) => { expect(d[0]).toBeCloseTo(was[i][0] + step[0], 6); expect(d[1]).toBeCloseTo(was[i][1] + step[1], 6); });
    // The real line a twentieth of the width in is now the near touchline, all along it.
    for (const u of [0.1, 0.5, 0.9]) expect(pitchOf(next, plan(0, truth(0, [u, 0.05])))[1]).toBeCloseTo(0, 6);
  });
  it("moves with the arrow keys too", () => {
    const onChange = vi.fn();
    layer(state, 0, onChange);
    fireEvent.keyDown(screen.getByRole("button", { name: "Move the far touchline without turning it" }), { key: "ArrowUp" });
    const next = onChange.mock.calls.at(-1)![0] as EditState;
    expect(next.touched).toEqual(["far"]);
    // Further away, the same direction on the ground.
    const [a, b] = next.dots.far!, dir = Math.atan2(b[1] - a[1], b[0] - a[0]);
    expect(Math.abs(Math.sin(dir - TRUE.angle))).toBeLessThan(1e-9);
    expect(pitchOf(next, plan(0, truth(0, [0.5, 1])))[1]).toBeLessThan(1);
  });
});

describe("penalty boxes in the editor", () => {
  it("draws both boxes where the camera sees them, at the size given, with front corners to drag", () => {
    layer(state, 8, () => undefined);
    // At 8 s the camera has panned right: the right box is in the picture, the left one is not.
    expect(screen.getAllByLabelText("Right penalty box outline").length).toBeGreaterThan(0);
    expect(screen.queryByLabelText("Left penalty box outline")).toBeNull();
    const corner = screen.getByRole("button", { name: "Resize the penalty boxes from the Right box, near front corner" });
    const [x, y] = [Number(corner.getAttribute("x")) + 10, Number(corner.getAttribute("y")) + 10], at = truth(8, [1 - FA.depth, (1 - FA.width) / 2]);
    expect(x / 1600).toBeCloseTo(at[0], 6);
    expect(y / 900).toBeCloseTo(at[1], 6);
  });
  it("sizes both boxes from where a front corner is dropped", () => {
    const onChange = vi.fn();
    layer(state, 8, onChange);
    const corner = screen.getByRole("button", { name: "Resize the penalty boxes from the Right box, near front corner" });
    const to = truth(8, [0.8, 0.25]);
    fireEvent.pointerDown(corner, { clientX: Number(corner.getAttribute("x")) + 10, clientY: Number(corner.getAttribute("y")) + 10, pointerId: 1 });
    fireEvent.pointerMove(corner, { clientX: to[0] * 1600, clientY: to[1] * 900, pointerId: 1 });
    const next = onChange.mock.calls.at(-1)![0] as EditState;
    expect(next.box!.depth).toBeCloseTo(0.2, 6);
    expect(next.box!.width).toBeCloseTo(0.5, 6);
    // The lines are untouched.
    expect(next.rect).toEqual(state.rect);
    expect(next.touched).toEqual([]);
  });
  it("draws the size you set rather than the one given", () => {
    layer({ ...state, box: { depth: 0.2, width: 0.5 } }, 8, () => undefined);
    const corner = screen.getByRole("button", { name: "Resize the penalty boxes from the Right box, near front corner" }), at = truth(8, [0.8, 0.25]);
    expect((Number(corner.getAttribute("x")) + 10) / 1600).toBeCloseTo(at[0], 6);
  });
});
