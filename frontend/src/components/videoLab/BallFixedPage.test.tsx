import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../test/render";
import VideoLabPage from "../../pages/VideoLabPage";

/* Spec 1520 on the page: a whole-pitch Veo run whose chains keep finding a sign. The switch
 * (DROP_FIXED) is on as shipped (owner, 24 December 2026); both answers are checked here. Synthetic files only. */
const drop = vi.hoisted(() => ({ on: false }));
vi.mock("./ballFixed", async load => ({ ...await load<typeof import("./ballFixed")>(), get DROP_FIXED() { return drop.on; } }));

const JOB = "a".repeat(32), sha = "e".repeat(64), L = 68, W = 46.7;
const FILES = ["sample.mp4", "team_assignments.json", "summary.json", "veo_geometry.json", "pitch_tracks.json", "ball_chains.json", "panorama_view.mp4"];
const ground = [1 / L, 0, 0, 0, 1 / W, 0, 0, 0, 1];
const view = { width: 4096, height: 1128, projection: "equirectangular", camera_m: [1.5283, -4.8765, -26.6478], theta0: -1.56360147, phi0: 0.03624457, focal: 1310.056381, pitch_lines: [] };
const geometry = { version: 1, pitch: { length_m: L, width_m: W }, first_frame: 0, frames: 420, fps: 1, follow: { width: 1920, height: 1080, ground: Array.from({ length: 420 }, () => ground) }, view };
const FIELDS = ["t", "x_m", "y_m", "view_x", "view_y", "score", "lens", "L", "a", "b", "follow_track"];
const tracks = { version: 1, sample_fps: 1, fields: FIELDS, tracks: [{ id: 7, kind: "person", samples: [0, 1, 2, 3].map(t => [t, 30, 20, 1800, 300, 0.9, 0, 120, 150, 175, 2]) }] };
const STEP = 1 / 7.5;
const chain = (id: number, t0: number, n: number, at: (i: number) => [number, number]) => ({ id, shot: 0, points: Array.from({ length: n }, (_, i) => {
  const [x, y] = at(i); return [t0 + i * STEP, x, y, 30 / 1920, 30 / 1080, 0.8, x, y]; }) });
// The sign shows a "ball" for 4 s in every 20; the ball rolls once, at 50 s.
const chains = { version: 1, step_s: STEP, chains: [chain(1, 50, 30, i => [.2 + i * .01, .6]), ...Array.from({ length: 20 }, (_, k) => chain(100 + k, k * 20, 30, () => [.5, .3]))] };
const extra: ReturnType<typeof chain>[] = []; // a test's own chains
// Our player stands by the sign from 200 s: that is when today's reading takes it for the match ball.
const observations = [0, 1, 2, 3, 200, 201, 202, 203, 204].map(t => ({ track_id: 2, time_s: t, team_id: null, role: "unknown", image_box: [0.49, 0.18, 0.51, 0.31], colour_lab: [120, 150, 175] }));

beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url.endsWith("/_portal/api/me")) return Response.json({ csrf_token: "synthetic-csrf" });
    if (url.endsWith("/samples")) return Response.json([]);
    const job = { id: JOB, state: "complete", progress: 1, summary: { source_sha256: sha, sampled_frames: 4, person_detections: 4, ball_detections: 32, unique_tracklets: 1, ball_observation_coverage: 0.5, football_events_confirmed: 0 }, artifacts: FILES };
    if (url.endsWith("/jobs")) return Response.json([job]);
    if (url.endsWith(`/jobs/${JOB}`)) return Response.json(job);
    if (url.endsWith("/review")) return Response.json({ revision: 1, source_sha256: sha, track_labels: [{ track_id: 2, team: "own", role: "player" }] });
    if (url.endsWith("team_assignments.json")) return Response.json({ image_width: 1920, image_height: 1080, observations });
    if (url.endsWith("veo_geometry.json")) return Response.json(geometry);
    if (url.endsWith("pitch_tracks.json")) return Response.json(tracks);
    if (url.endsWith("ball_chains.json")) return Response.json({ ...chains, chains: [...chains.chains, ...extra] });
    throw new Error(`unstubbed ${url}`);
  }));
});
afterEach(() => { drop.on = false; extra.length = 0; vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const player = () => document.querySelector("video")!;
const seek = (t: number) => { player().currentTime = t; player().dispatchEvent(new Event("timeupdate")); };
const ball = () => screen.queryByRole("img", { name: "Ball" });
const open = async () => {
  renderWithProviders(<VideoLabPage />);
  await screen.findByRole("group", { name: "Video view" });
  await waitFor(() => expect(player().getAttribute("src")).toMatch(/sample\.mp4$/));
  seek(52); await waitFor(() => expect(ball()).toBeInTheDocument()); // the rolling ball
  seek(70); await waitFor(() => expect(ball()).not.toBeInTheDocument()); // nothing seen here
};

it("ships with the switch on", async () => {
  expect((await vi.importActual<typeof import("./ballFixed")>("./ballFixed")).DROP_FIXED).toBe(true);
});

it("shows a ball on the sign with the switch off", async () => {
  await open();
  seek(202); await waitFor(() => expect(ball()).toBeInTheDocument());
});

it("shows no ball on the sign with the switch on, and still the rolling ball", async () => {
  drop.on = true; await open();
  seek(202); await new Promise(done => setTimeout(done, 200)); expect(ball()).not.toBeInTheDocument();
  seek(52); await waitFor(() => expect(ball()).toBeInTheDocument());
});

it("shows a ball seen for a moment between two stretches of its path (spec 1300)", async () => {
  drop.on = true;
  // The ball rolls on from 58 s; between, at 56 s, it is seen twice: too few to be read as a chain.
  extra.push(chain(2, 58, 30, i => [.52 + i * .01, .6]), chain(3, 56, 2, i => [.51 + i * .001, .6]));
  await open();
  seek(56.05); await waitFor(() => expect(ball()).toBeInTheDocument());
  seek(55); await waitFor(() => expect(ball()).not.toBeInTheDocument());
});
