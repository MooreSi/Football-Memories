import { fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AnalyticsTag } from "./analyticsTags";
import { LabVideo } from "./LabVideo";
import type { Assignments } from "./labTypes";
import { panoramaMatrixAt } from "./panorama";
import { PitchLineLayer } from "./PitchLineLayer";
import { lineGround, rectOfMatrix, toImage, type EditState } from "./pitchLines";
import { atlas, M_TRUE, TIMES } from "./syntheticCamera.testdata";

/* Owner, 3 December 2026 (261108 U11 v Stoke): "when editing the pitch on the video you can't do it as it
 * makes the video screen smaller". The lines are placed on the picture at its full size, with nothing
 * else laid over it: no browser controls along the bottom, no call pills top right. Synthetic camera. */
const DATA = atlas(), G = lineGround(DATA)!, TRUE = rectOfMatrix(G, M_TRUE)!;
const state: EditState = { rect: TRUE, touched: [], dots: {} };
const ASSIGNMENTS: Assignments = { image_width: 1920, image_height: 1080, observations: [] };
const TAGS: AnalyticsTag[] = [{ id: "analytics-possession-own-0", type: "possession", team: "own", time_s: 0, end_s: 10, track_id: null, evidence: "" }];
const video = (lines: boolean) => render(<LabVideo src="clip.mp4" videoRef={createRef<HTMLVideoElement>()} at={1} onTime={() => undefined} assignments={ASSIGNMENTS} teams={new Map()} selected={null} onSelect={() => undefined} showBoxes
  live={{ analytics: TAGS, graphics: true }} lines={lines ? { ground: G, state, onChange: () => undefined } : null} />);

describe("the video while the pitch lines are edited", () => {
  it("stays at full size, with the browser's controls and the call pills off the picture", () => {
    video(true);
    const player = screen.getByLabelText("Match video");
    expect(player.parentElement!.style.transform).toBe("");
    expect(player).not.toHaveAttribute("controls");
    expect(screen.queryByRole("group", { name: "Live analytics" })).toBeNull();
    expect(screen.getByRole("img", { name: "Pitch lines being edited" })).toBeInTheDocument();
  });
  it("has its controls and pills back when the editor is closed", () => {
    video(false);
    expect(screen.getByLabelText("Match video")).toHaveAttribute("controls");
    expect(screen.getByRole("group", { name: "Live analytics" })).toBeInTheDocument();
  });
});

describe("the dots", () => {
  it("are all inside the picture at every moment, so every one can be seen and picked up", () => {
    for (const t of TIMES) {
      const view = render(<PitchLineLayer ground={G} pose={panoramaMatrixAt(DATA, t)} state={state} onChange={() => undefined} />);
      for (const dot of screen.queryAllByRole("slider")) {
        const [across, down] = (dot.getAttribute("aria-valuetext") ?? "").match(/-?\d+/g)!.map(Number);
        expect(across, `${dot.getAttribute("aria-label")} at ${t} s`).toBeGreaterThanOrEqual(0);
        expect(across).toBeLessThanOrEqual(100);
        expect(down, `${dot.getAttribute("aria-label")} at ${t} s`).toBeGreaterThanOrEqual(0);
        expect(down).toBeLessThanOrEqual(100);
      }
      view.unmount();
    }
  });
  it("a line just off the picture has none, so it is offered to be brought into view", () => {
    // At 8 s the camera has panned right and zoomed in: the left goal line is off the picture.
    render(<PitchLineLayer ground={G} pose={panoramaMatrixAt(DATA, 8)} state={state} onChange={() => undefined} />);
    expect(screen.queryByRole("slider", { name: /^Left goal line/ })).toBeNull();
  });
});

describe("dragging a dot", () => {
  beforeEach(() => {
    Object.assign(Element.prototype, { setPointerCapture: () => undefined, hasPointerCapture: () => true });
  });
  afterEach(() => { vi.restoreAllMocks(); });
  it("drops it exactly under the pointer: the layer is the picture, edge to edge", () => {
    const onChange = vi.fn(), pose = panoramaMatrixAt(DATA, 0)!;
    render(<PitchLineLayer ground={G} pose={pose} state={state} onChange={onChange} />);
    const layer = screen.getByRole("img", { name: "Pitch lines being edited" });
    layer.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1600, height: 900, right: 1600, bottom: 900, x: 0, y: 0, toJSON: () => ({}) });
    const dot = screen.getByRole("slider", { name: "Far touchline, dot 1" });
    fireEvent.pointerDown(dot, { clientX: 0, clientY: 0, pointerId: 1 });
    fireEvent.pointerMove(dot, { clientX: 0.3 * 1600, clientY: 0.35 * 900, pointerId: 1 });
    expect(onChange).toHaveBeenCalled();
    const next = onChange.mock.calls[onChange.mock.calls.length - 1][0] as EditState;
    const [x, y] = toImage(G, pose, next.dots.far![0])!;
    expect(x).toBeCloseTo(0.3, 6);
    expect(y).toBeCloseTo(0.35, 6);
  });
});
