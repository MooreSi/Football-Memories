import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import { describe, expect, it } from "vitest";
import type { BallPoint } from "./ball";
import type { WholeSighting } from "./ballWhole";
import { LabVideo } from "./LabVideo";
import type { Assignments } from "./labTypes";
import { WholePitchVideo } from "./WholePitchVideo";
import { geometry } from "./veoGeometry.testdata";

/* Spec 1250: the ball from both Veo views, drawn. Synthetic: one person in the picture, a follow-cam
 * ball until 2 s and from 5 s, and the whole pitch's sightings in between; no footage. */
const ASSIGNMENTS: Assignments = { image_width: 1920, image_height: 1080, observations: [0, 1, 2, 3, 4, 5].map(t => ({ track_id: 3, time_s: t, team_id: null, role: "unknown", image_box: [0.2, 0.5, 0.25, 0.7] })) };
const PATH: BallPoint[] = [0, 1, 2, 5, 6].map(t => ({ time_s: t, x: 0.5, y: 0.6, r: 0.005 }));
const sighting = (time_s: number, u: number, v: number): WholeSighting => ({ time_s, x_m: 30, y_m: 20, view_x: 1000, view_y: 500, u, v, inFrame: u >= 0 && u <= 1 && v >= 0 && v <= 1 });
const WHOLE = { sfps: 3, sightings: [sighting(3, 0.6, 0.55), sighting(4, 1.8, 0.5)] };

function follow(at: number, whole: typeof WHOLE | null = WHOLE) {
  return render(<LabVideo src="clip.mp4" videoRef={createRef<HTMLVideoElement>()} at={at} onTime={() => undefined} assignments={ASSIGNMENTS} teams={new Map()} selected={null} onSelect={() => undefined} showBoxes ball={PATH} whole={whole ?? undefined} />);
}

describe("the follow-cam view (spec 1250)", () => {
  it("draws a whole-pitch sighting in the picture where the follow-cam has no ball, named as one", () => {
    follow(3);
    const ball = screen.getByRole("img", { name: "Ball seen on the whole pitch" });
    expect(ball.querySelector("circle")?.getAttribute("cx")).toBe(String(0.6 * 1920));
    expect(screen.queryByRole("img", { name: "Ball" })).toBeNull();
  });
  it("points to a whole-pitch sighting off the picture from its edge", () => {
    follow(4);
    const edge = screen.getByRole("img", { name: "Ball off the picture: seen on the whole pitch" });
    const x = Number(edge.querySelector("circle")?.getAttribute("cx"));
    expect(x).toBeGreaterThan(1920 * 0.9);
    expect(x).toBeLessThanOrEqual(1920);
    expect(edge.textContent).toMatch(/whole pitch/i);
  });
  it("draws the follow-cam's own ball where it has one, and no whole-pitch mark", () => {
    follow(1);
    expect(screen.getByRole("img", { name: "Ball" })).toBeTruthy();
    expect(screen.queryByRole("img", { name: /seen on the whole pitch/ })).toBeNull();
  });
  it("draws the whole-pitch sighting in place of a ball the Lab only carries at a player's feet", () => {
    render(<LabVideo src="clip.mp4" videoRef={createRef<HTMLVideoElement>()} at={3} onTime={() => undefined} assignments={ASSIGNMENTS} teams={new Map()} selected={null} onSelect={() => undefined} showBoxes
      ball={[...PATH.slice(0, 3), { time_s: 3, x: 0.22, y: 0.7, r: 0.005, carried: true }, ...PATH.slice(3)]} whole={WHOLE} />);
    expect(screen.getByRole("img", { name: "Ball seen on the whole pitch" })).toBeTruthy();
    expect(screen.queryByRole("img", { name: "Ball" })).toBeNull();
  });
  it("draws nothing in the gap on a run without whole-pitch balls", () => {
    follow(3, null);
    expect(screen.queryByRole("img", { name: /^Ball/ })).toBeNull();
  });
});

describe("the whole-pitch view (spec 1250)", () => {
  const show = (ball: { x: number; y: number; whole: boolean } | null) => render(<WholePitchVideo src="view.mp4" videoRef={createRef<HTMLVideoElement>()} at={3} onTime={() => undefined} view={geometry.view} people={[]}
    infoAt={() => ({ basis: null })} followOf={() => null} selected={null} onSelect={() => undefined} ballAt={() => ball} />);
  it("draws the ball where the follow-cam saw it", () => {
    show({ x: 1200, y: 400, whole: false });
    const ball = screen.getByRole("img", { name: "Ball" });
    expect(ball.querySelector("circle")?.getAttribute("cx")).toBe("1200");
  });
  it("names a ball only the whole pitch saw", () => {
    show({ x: 1200, y: 400, whole: true });
    expect(screen.getByRole("img", { name: "Ball seen on the whole pitch" })).toBeTruthy();
  });
  it("draws no ball when neither view has one", () => {
    show(null);
    expect(screen.queryByRole("img", { name: /^Ball/ })).toBeNull();
  });
});
