import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../test/render";
import VideoLabPage from "../../pages/VideoLabPage";
import { geometry, PANORAMA, SHA } from "./veoGeometry.testdata";

/* Owner, 7 December 2026 (261122 RCW vs Leamington, a whole-pitch Veo run): "i've lost the ability to
 * edit the boundary on the live video ... i need to change the halfway line". The pitch line editor
 * (touchlines, goal lines, halfway line dragged on the paused follow-cam) was kept off whole-pitch runs,
 * and accepting the whole-pitch calibration also hid the per-moment boundary, so nothing was left on
 * the video. Synthetic files only; the follow-cam pans round Veo's camera (veoGeometry.testdata). */
const JOB = "d".repeat(32);
const FILES = ["sample.mp4", "team_assignments.json", "summary.json", "veo_geometry.json", "pitch_tracks.json", "panorama_view.mp4"];
const tracks = { version: 1, sample_fps: 3, fields: ["t", "x_m", "y_m", "view_x", "view_y", "score", "lens", "L", "a", "b", "follow_track"], tracks: [] };
let puts: Record<string, unknown>[] = [];
function serve(saved: Record<string, unknown> = {}) {
  puts = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith("/_portal/api/me")) return Response.json({ csrf_token: "synthetic-csrf" });
    if (url.endsWith("/samples")) return Response.json([]);
    if (init?.method === "PUT") { const body = JSON.parse(init.body as string) as Record<string, unknown>; puts.push(body); return Response.json({ ...body, revision: (body.revision as number) + 1 }); }
    const job = { id: JOB, state: "complete", progress: 1, summary: { source_sha256: SHA, sampled_frames: 4, person_detections: 0, ball_detections: 0, unique_tracklets: 0, ball_observation_coverage: 0, football_events_confirmed: 0, veo_calibration: { spec: 880, panorama_sha256: PANORAMA } }, artifacts: FILES };
    if (url.endsWith("/jobs")) return Response.json([job]);
    if (url.endsWith(`/jobs/${JOB}`)) return Response.json(job);
    if (url.endsWith("/review")) return Response.json({ revision: 1, source_sha256: SHA, events: [], identities: [], reviewed_intervals: [], review_complete: false, track_labels: [], group_labels: [], rejected_suggestions: [], ...saved });
    if (url.endsWith("team_assignments.json")) return Response.json({ image_width: 1920, image_height: 1080, observations: [] });
    if (url.endsWith("veo_geometry.json")) return Response.json(geometry);
    if (url.endsWith("pitch_tracks.json")) return Response.json(tracks);
    throw new Error(`unstubbed ${url}`);
  }));
}
beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it("offers the pitch lines on the follow-cam video of a whole-pitch Veo run, and saves the halfway line you move", async () => {
  serve(); renderWithProviders(<VideoLabPage />);
  await userEvent.click(await screen.findByRole("button", { name: "Edit pitch on video" }));
  const panel = screen.getByRole("region", { name: "Edit pitch on video" });
  const halfway = screen.getByRole("slider", { name: "Halfway line, dot 1" });
  fireEvent.keyDown(halfway, { key: "ArrowLeft" });
  expect(within(panel).getByText(/Placed: Halfway line/)).toBeInTheDocument();
  await userEvent.click(within(panel).getByRole("button", { name: "Save pitch here" }));
  await waitFor(() => expect(puts).toHaveLength(1), { timeout: 3000 });
  const marks = puts[0].pitch_keyframes as { landmarks?: { name: string; pitch: number[] }[] }[];
  expect(marks).toHaveLength(1);
  expect(marks[0].landmarks!.filter(l => l.name.startsWith("Halfway line, point")).map(l => l.pitch[0])).toEqual([0.5, 0.5]);
});

it("keeps the video's pitch editor once the whole-pitch calibration is accepted", async () => {
  const accepted = { pitch_panorama: { panorama_id: PANORAMA, points: [[0.2, 0.8], [0.8, 0.8], [0.7, 0.5], [0.3, 0.5]], halfway: null, accepted: true } };
  serve(accepted); renderWithProviders(<VideoLabPage />);
  expect(await screen.findByRole("button", { name: "Edit pitch on video" })).toBeInTheDocument();
});
