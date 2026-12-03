import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { panoramaMatrixAt } from "./panorama";
import { PitchLineLayer } from "./PitchLineLayer";
import { lineGround, rectOfMatrix, type EditState } from "./pitchLines";
import { atlas, M_TRUE } from "./syntheticCamera.testdata";

const DATA = atlas(), G = lineGround(DATA)!, TRUE = rectOfMatrix(G, M_TRUE)!;
const state: EditState = { rect: TRUE, touched: [], dots: {} };

it("draws the five pitch lines over the video, each with its dots and its name", () => {
  render(<PitchLineLayer ground={G} pose={panoramaMatrixAt(DATA, 0)} state={state} onChange={() => undefined} />);
  expect(screen.getByRole("img", { name: "Pitch lines being edited" })).toBeInTheDocument();
  for (const name of ["Far touchline", "Near touchline", "Left goal line", "Right goal line", "Halfway line"]) {
    expect(screen.getByLabelText(`${name} being edited`)).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: `${name}, dot 1` })).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: `${name}, dot 2` })).toBeInTheDocument();
    expect(screen.getByText(name)).toBeInTheDocument();
  }
});

it("gives no dots to a line the camera is not showing", () => {
  // At 8 s the camera has panned away from the left goal line.
  render(<PitchLineLayer ground={G} pose={panoramaMatrixAt(DATA, 8)} state={state} onChange={() => undefined} />);
  expect(screen.queryByRole("slider", { name: /^Left goal line/ })).toBeNull();
  expect(screen.queryByLabelText("Left goal line being edited")).toBeNull();
  expect(screen.getByRole("slider", { name: "Far touchline, dot 1" })).toBeInTheDocument();
});

it("moves a line when its dot is nudged with the arrow keys, and counts it as placed", () => {
  const onChange = vi.fn();
  render(<PitchLineLayer ground={G} pose={panoramaMatrixAt(DATA, 0)} state={state} onChange={onChange} />);
  fireEvent.keyDown(screen.getByRole("slider", { name: "Far touchline, dot 2" }), { key: "ArrowUp" });
  expect(onChange).toHaveBeenCalledTimes(1);
  const next = onChange.mock.calls[0][0] as EditState;
  expect(next.touched).toEqual(["far"]);
  // The dot moved up the picture, so that end of the far touchline went further away and the pitch turned.
  expect(next.rect.angle).not.toBeCloseTo(TRUE.angle, 4);
  expect(next.dots.far).toHaveLength(2);
  // Other keys do nothing.
  fireEvent.keyDown(screen.getByRole("slider", { name: "Far touchline, dot 2" }), { key: "a" });
  expect(onChange).toHaveBeenCalledTimes(1);
});

it("draws nothing where the camera has no solved position", () => {
  render(<PitchLineLayer ground={G} pose={null} state={state} onChange={() => undefined} />);
  expect(screen.queryAllByRole("slider")).toEqual([]);
});
