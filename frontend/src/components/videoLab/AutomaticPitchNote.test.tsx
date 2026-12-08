import { screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import VideoLabPage from "../../pages/VideoLabPage";
import { renderWithProviders } from "../../test/render";
afterEach(() => vi.unstubAllGlobals());

const id = "a".repeat(32), hash = "b".repeat(64), I = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const mark = { time_s: 0.5, corners: [[0.1, 0.9], [0.9, 0.9], [0.8, 0.3], [0.2, 0.3]], landmarks: [], fit_corner_indices: [] };

function serve(review: object) {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url.endsWith("/me")) return Response.json({ csrf_token: "synthetic" });
    if (url.endsWith("/samples")) return Response.json([]);
    if (url.endsWith("/review")) return Response.json({ revision: 1, source_sha256: hash, ...review });
    if (url.endsWith("camera_motion.json")) return Response.json({ source_sha256: hash, times: [0, 1], steps: [I], cuts: [false],
      pitch_calibration: { method: "painted_lines_11v11", requires_review: true, keyframes: [mark], trusted: 1, frames: 2, game: { name: "near_half", rect_m: [0, 0, 52.5, 68] } } });
    if (url.endsWith("team_assignments.json")) return Response.json({ image_width: 1920, image_height: 1080, observations: [] });
    const job = { id, state: "complete", progress: 1, summary: { source_sha256: hash }, artifacts: ["sample.mp4", "camera_motion.json", "team_assignments.json"] };
    return Response.json(url.endsWith("/jobs") ? [job] : job);
  }));
}

// Spec 1150: a Hudl run's pitch comes from the painted 11v11 lines until you place it; say so, say
// which part of the full pitch the game was taken to use, and where to correct it.
it("says the pitch was placed from the painted lines, on which part of the pitch, and offers the editor", async () => {
  serve({});
  renderWithProviders(<VideoLabPage />);
  const note = await screen.findByText(/placed automatically from the painted lines/i);
  expect(note).toHaveTextContent(/half of the full pitch nearest the camera/);
  expect(note).toHaveTextContent(/1 of 2 moments/);
  // A run with no whole-pitch picture has no line editor: the note points to the corner marks instead.
  expect(note).toHaveTextContent(/Mark pitch here/);
});

it("says nothing about it once you have placed the pitch yourself", async () => {
  serve({ pitch_keyframes: [mark] });
  renderWithProviders(<VideoLabPage />);
  await screen.findByRole("group", { name: "Moment playback" });
  expect(screen.queryByText(/placed automatically from the painted lines/i)).toBeNull();
});

// The 2D pitch draws the players at the size the video and the analytics use: the game's part of the
// painted pitch (near half of 105 x 68: 68 by 52.5 m), not the assumed 9v9 size.
it("draws the 2D pitch at the size of the game's part of the painted pitch", async () => {
  serve({});
  renderWithProviders(<VideoLabPage />);
  expect(await screen.findByRole("img", { name: /^Pitch 68 by 52\.5 metres/ })).toBeInTheDocument();
  expect(screen.queryByText(/Size not set/)).toBeNull();
  expect(screen.getByText(/Size taken from the painted lines: 68 x 52\.5 m/)).toBeInTheDocument();
});
