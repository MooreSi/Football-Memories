import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../test/render";
import VideoLabPage from "../../pages/VideoLabPage";
import type { Panorama } from "./panorama";
import type { CameraMotion } from "./pitch";
import { HASH, rockingAtlas, sampled } from "./syntheticCamera.testdata";

/* The pitch line editor on the Video Lab page (owner, 3 December 2026, 261108 U11 v Stoke): placed on the
 * full-size picture, with buttons of its own to step the video and check the lines hold as the camera moves, and on a
 * run whose registered camera poses rock against its measured motion a plain word that the pitch must be
 * set on the video. Synthetic camera sampled five times a second for 8 s; no network. */
const JOB = "a".repeat(32);
const TIMES = Array.from({ length: 41 }, (_, i) => Math.round(i * 20) / 100);
const { data: TRUE_ATLAS, motion: MOTION } = sampled(TIMES);

function serve(atlas: Panorama, motion: CameraMotion) {
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith("/_portal/api/me")) return Response.json({ csrf_token: "synthetic-csrf" });
    if (url.endsWith("/samples")) return Response.json([]);
    if (init?.method === "PUT") { const body = JSON.parse(init.body as string) as Record<string, unknown>; return Response.json({ ...body, revision: (body.revision as number) + 1 }); }
    if (init?.method === "POST") throw new Error(`unexpected POST ${url}`);
    if (url.endsWith("/review")) return Response.json({ revision: 1, source_sha256: HASH, events: [], identities: [], reviewed_intervals: [], review_complete: false });
    if (url.endsWith("camera_motion.json")) return Response.json(motion);
    if (url.endsWith("pitch_atlas.json")) return Response.json(atlas);
    if (url.endsWith("team_assignments.json")) return Response.json({ image_width: 1920, image_height: 1080, observations: [{ track_id: 2, time_s: 0, team_id: null, role: "unknown", image_box: [0.4, 0.5, 0.45, 0.7] }] });
    const job = { id: JOB, state: "complete", progress: 1, summary: { source_sha256: HASH, sampled_frames: 41, person_detections: 3, ball_detections: 0, unique_tracklets: 3, ball_observation_coverage: 0, football_events_confirmed: 0 }, artifacts: ["sample.mp4", "camera_motion.json", "team_assignments.json", "pitch_atlas.json", "pitch_atlas.jpg"] };
    if (url.endsWith("/jobs")) return Response.json([job]);
    if (url.endsWith(`/jobs/${JOB}`)) return Response.json(job);
    throw new Error(`unstubbed ${url}`);
  }));
}
beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it("has buttons in the editor that step the video, since the browser's own controls are put away", async () => {
  serve(TRUE_ATLAS, MOTION); renderWithProviders(<VideoLabPage />);
  await userEvent.click(await screen.findByRole("button", { name: "Edit pitch on video" }));
  const panel = screen.getByRole("region", { name: "Edit pitch on video" }), player = screen.getByLabelText("Match video") as HTMLVideoElement;
  await userEvent.click(within(panel).getByRole("button", { name: "Forward 2 s" }));
  expect(player.currentTime).toBeCloseTo(2, 6);
  await userEvent.click(within(panel).getByRole("button", { name: "Back 0.2 s" }));
  expect(player.currentTime).toBeCloseTo(1.8, 6);
  expect(within(panel).getByText("0:01.8")).toBeInTheDocument();
  await userEvent.click(within(panel).getByRole("button", { name: "Forward 0.2 s" }));
  await userEvent.click(within(panel).getByRole("button", { name: "Back 2 s" }));
  await userEvent.click(within(panel).getByRole("button", { name: "Back 2 s" }));
  // Never before the start of the clip, nor past its last camera sample.
  expect(player.currentTime).toBe(0);
  for (let i = 0; i < 5; i++) await userEvent.click(within(panel).getByRole("button", { name: "Forward 2 s" }));
  expect(player.currentTime).toBeCloseTo(8, 6);
});

it("on a run whose camera poses rock, says to set the pitch on the video, with the button to do it", async () => {
  serve(rockingAtlas(0.08, TRUE_ATLAS), MOTION); renderWithProviders(<VideoLabPage />);
  const note = await screen.findByText(/set the pitch on the video/i);
  expect(note).toHaveTextContent(/painted lines/i);
  await userEvent.click(within(note.closest("[role=status]")! as HTMLElement).getByRole("button", { name: "Edit pitch on video" }));
  expect(screen.getByRole("region", { name: "Edit pitch on video" })).toBeInTheDocument();
});

it("says nothing of the kind on a run whose camera poses move as the camera moves", async () => {
  serve(TRUE_ATLAS, MOTION); renderWithProviders(<VideoLabPage />);
  await screen.findByRole("button", { name: "Edit pitch on video" });
  expect(screen.queryByText(/set the pitch on the video/i)).toBeNull();
});
