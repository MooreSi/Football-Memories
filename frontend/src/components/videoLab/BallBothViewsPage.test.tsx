import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../test/render";
import VideoLabPage from "../../pages/VideoLabPage";

/* Spec 1250 on the page: a whole-pitch Veo run whose follow-cam ball chains stop for a second and a
 * half while the whole pitch sees the ball roll on. Synthetic files only (the layout of WholePitch.test.tsx):
 * Veo's follow-cam homography is a plain scale, so a picture point is (x / L, y / W). */
const JOB = "d".repeat(32), sha = "e".repeat(64), L = 68, W = 46.7;
const FILES = ["sample.mp4", "team_assignments.json", "summary.json", "veo_geometry.json", "pitch_tracks.json", "ball_chains.json", "panorama_view.mp4"];
const ground = [1 / L, 0, 0, 0, 1 / W, 0, 0, 0, 1];
const view = { width: 4096, height: 1128, projection: "equirectangular", camera_m: [1.5283, -4.8765, -26.6478], theta0: -1.56360147, phi0: 0.03624457, focal: 1310.056381, pitch_lines: [] };
const geometry = { version: 1, pitch: { length_m: L, width_m: W }, first_frame: 0, frames: 300, fps: 30, follow: { width: 1920, height: 1080, ground: Array.from({ length: 300 }, () => ground) }, view };
const FIELDS = ["t", "x_m", "y_m", "view_x", "view_y", "score", "lens", "L", "a", "b", "follow_track"];
const tracks = { version: 1, sample_fps: 3, fields: FIELDS, tracks: [
  { id: 7, kind: "person", samples: [0, 1, 2, 3].map(t => [t, 30, 20, 1800, 300, 0.9, 0, 120, 150, 175, 2]) },
  // The ball rolling on through the follow-cam's gap, 1.5 m a third of a second.
  { id: 20, kind: "ball", samples: [4, 5, 6].map(k => [k / 3, 30 + (k - 4) * 1.5, 20, 1900, 320, 0.6, 0, null, null, null, null]) },
] };
const STEP = 1 / 15;
/** A follow-cam chain rolling along y = 20 m from x0 metres, 0.3 m a step. */
const chain = (id: number, t0: number, n: number, x0: number) => ({ id, shot: 0, points: Array.from({ length: n }, (_, i) => {
  const x = (x0 + i * 0.3) / L, y = 20 / W;
  return [t0 + i * STEP, x, y, 30 / 1920, 30 / 1080, 0.7, x, y];
}) });
const chains = { version: 1, step_s: STEP, chains: [chain(1, 0, 16, 23), chain(2, 2.5, 16, 34)] };
const observations = [0, 1, 2, 3].map(t => ({ track_id: 2, time_s: t, team_id: null, role: "unknown", image_box: [0.43, 0.3, 0.45, 0.43], colour_lab: [120, 150, 175] }));

function serve() {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url.endsWith("/_portal/api/me")) return Response.json({ csrf_token: "synthetic-csrf" });
    if (url.endsWith("/samples")) return Response.json([]);
    const job = { id: JOB, state: "complete", progress: 1, summary: { source_sha256: sha, sampled_frames: 4, person_detections: 4, ball_detections: 32, unique_tracklets: 1, ball_observation_coverage: 0.5, football_events_confirmed: 0 }, artifacts: FILES };
    if (url.endsWith("/jobs")) return Response.json([job]);
    if (url.endsWith(`/jobs/${JOB}`)) return Response.json(job);
    if (url.endsWith("/review")) return Response.json({ revision: 1, source_sha256: sha, events: [], identities: [], reviewed_intervals: [], review_complete: false, track_labels: [{ track_id: 2, team: "own", role: "player" }], group_labels: [], rejected_suggestions: [] });
    if (url.endsWith("team_assignments.json")) return Response.json({ image_width: 1920, image_height: 1080, observations });
    if (url.endsWith("veo_geometry.json")) return Response.json(geometry);
    if (url.endsWith("pitch_tracks.json")) return Response.json(tracks);
    if (url.endsWith("ball_chains.json")) return Response.json(chains);
    throw new Error(`unstubbed ${url}`);
  }));
}

beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const player = () => document.querySelector("video")!;
const seek = (t: number) => { player().currentTime = t; player().dispatchEvent(new Event("timeupdate")); };

it("shows the whole pitch's ball in the follow-cam's gap, on the follow-cam and on the whole-pitch view", async () => {
  serve(); renderWithProviders(<VideoLabPage />);
  const view = await screen.findByRole("group", { name: "Video view" });
  await waitFor(() => expect(player().getAttribute("src")).toMatch(/sample\.mp4$/));
  seek(0.5);
  expect(await screen.findByRole("img", { name: "Ball" })).toBeInTheDocument();
  seek(5 / 3);
  expect(await screen.findByRole("img", { name: "Ball seen on the whole pitch" })).toBeInTheDocument();
  await userEvent.click(within(view).getByRole("button", { name: "Whole pitch" }));
  await waitFor(() => expect(player().getAttribute("src")).toMatch(/panorama_view\.mp4$/));
  player().dispatchEvent(new Event("loadedmetadata"));
  expect(await screen.findByRole("img", { name: "Ball seen on the whole pitch" })).toBeInTheDocument();
  seek(0.5);
  expect(await screen.findByRole("img", { name: "Ball" })).toBeInTheDocument();
});
