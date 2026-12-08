import { screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import VideoLabPage from "../../pages/VideoLabPage";
import { renderWithProviders } from "../../test/render";
afterEach(() => vi.unstubAllGlobals());

// 261206 U11 v Manchester City (Hudl, 94865476): the worker made a stitched panorama but no pitch atlas
// ("Camera orientation is ambiguous"), and the Lab silently lost the pitch line editor, bird's-eye view,
// live 2D pitch and pitch analytics. Veo and Hudl runs must offer the same tools (owner, 8 December
// 2026), so a run without them says why and how to get them back.
it("says when a run has no pitch atlas, which tools that turns off, and offers the rebuild", async () => {
  const id = "a".repeat(32), hash = "b".repeat(64);
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url.endsWith("/me")) return Response.json({ csrf_token: "synthetic" });
    if (url.endsWith("/samples")) return Response.json([]);
    if (url.endsWith("/review")) return Response.json({ revision: 1, source_sha256: hash });
    if (url.endsWith("camera_motion.json")) return Response.json({ source_sha256: hash, times: [0, 1], steps: [[1, 0, 0, 0, 1, 0, 0, 0, 1]], cuts: [false] });
    if (url.endsWith("pitch_panorama.json")) return Response.json({ panorama_id: "c".repeat(64), source_sha256: hash, width: 1600, height: 600, image: "pitch_panorama.jpg", times: [0, 1], cuts: [false], frame_to_panorama: [[1, 0, 0, 0, 1, 0, 0, 0, 1], [1, 0, 0, 0, 1, 0, 0, 0, 1]], suggested_boundary: [[.1, .9], [.9, .9], [.8, .2], [.2, .2]], keyframe_times: [0, 1] });
    if (url.endsWith("team_assignments.json")) return Response.json({ image_width: 1920, image_height: 1080, observations: [] });
    const job = { id, state: "complete", progress: 1, summary: { source_sha256: hash, camera_tracking: { panorama: { status: "ready" }, atlas: { status: "unavailable", reason: "Camera orientation is ambiguous" } } }, artifacts: ["sample.mp4", "camera_motion.json", "team_assignments.json", "pitch_panorama.json", "pitch_panorama.jpg"] };
    return Response.json(url.endsWith("/jobs") ? [job] : job);
  }));
  renderWithProviders(<VideoLabPage />);
  const note = await screen.findByText(/no pitch atlas/i);
  expect(note).toHaveTextContent("Camera orientation is ambiguous");
  expect(note).toHaveTextContent(/pitch line editor, bird.s-eye view, live 2D pitch and pitch analytics/);
  expect(screen.getByRole("button", { name: "Rebuild stitched pitch" })).toBeInTheDocument();
});
