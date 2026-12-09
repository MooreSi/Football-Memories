import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import VideoLabPage from "../../pages/VideoLabPage";
import { renderWithProviders } from "../../test/render";
import { MatchProfilePanel } from "./MatchProfile";

afterEach(() => vi.unstubAllGlobals());

const profile = (style: string, correction: string | null, reason: string) => ({
  match_profile: {
    version: 1, style, age_group: "U11",
    measures: { width: 1920, height: 1080, fps: 24.58, frames: 14748, camera: { style, still_share: 0.7, median_step_px: 0.06, points: 40, lost: 0 } },
    settings: { correction, person_m: 1.5 },
    reasons: { correction: reason, person_m: "1.5 m for every age group" },
  },
});

it("shows what was measured before the run and which settings it chose, with the reasons", () => {
  render(<MatchProfilePanel summary={profile("fixed", null, "the camera is fixed: not yet shown to help")} />);
  const panel = screen.getByLabelText("Match profile");
  expect(panel).toHaveTextContent("1920 × 1080");
  expect(panel).toHaveTextContent("24.6 fps");
  expect(panel).toHaveTextContent("Fixed camera");
  expect(panel).toHaveTextContent("still on 70% of steps");
  expect(panel).toHaveTextContent("U11");
  expect(panel).toHaveTextContent("Trained correction: off");
  expect(panel).toHaveTextContent("the camera is fixed: not yet shown to help");
  expect(panel).toHaveTextContent("Person height: 1.5 m");
});

it("names the correction a moving-camera run used", () => {
  render(<MatchProfilePanel summary={profile("moving", "correct-1150h", "the camera is moving")} />);
  expect(screen.getByLabelText("Match profile")).toHaveTextContent("Trained correction: on (correct-1150h)");
  expect(screen.getByLabelText("Match profile")).toHaveTextContent("Moving camera");
});

it("shows nothing for a run made before profiles, or a malformed one", () => {
  const { container } = render(<><MatchProfilePanel summary={{}} /><MatchProfilePanel summary={{ match_profile: { style: 3 } }} /><MatchProfilePanel summary={null} /></>);
  expect(container).toBeEmptyDOMElement();
});

it("the Video Lab shows a finished run's match profile", async () => {
  const summary = { sampled_frames: 10, person_detections: 1, ball_detections: 1, unique_tracklets: 1, ball_observation_coverage: 0.5, football_events_confirmed: 0, ...profile("moving", "correct-1150h", "the camera is moving") };
  const job = { id: "b".repeat(32), state: "complete", progress: 1, artifacts: ["summary.json"], summary };
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url.endsWith("/me")) return Response.json({ csrf_token: "synthetic" });
    if (url.endsWith("/samples")) return Response.json([]);
    return Response.json(url.endsWith("/jobs") ? [job] : job);
  }));
  renderWithProviders(<VideoLabPage />);
  expect(await screen.findByLabelText("Match profile")).toHaveTextContent("Trained correction: on (correct-1150h)");
});
