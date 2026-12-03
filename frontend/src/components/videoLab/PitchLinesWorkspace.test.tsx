import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../test/render";
import VideoLabPage from "../../pages/VideoLabPage";
import { atlas, HASH, motion } from "./syntheticCamera.testdata";

// Editing the pitch lines on the video player and saving them as a pitch mark. Synthetic camera; no network.
const JOB = "a".repeat(32);
let puts: Record<string, unknown>[] = [];
let cutAfter: number | undefined;
let stored: Record<string, unknown> = {};

function serve() {
  puts = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith("/_portal/api/me")) return Response.json({ csrf_token: "synthetic-csrf" });
    if (url.endsWith("/samples")) return Response.json([]);
    if (init?.method === "PUT") { const body = JSON.parse(init.body as string) as Record<string, unknown>; puts.push(body); return Response.json({ ...body, revision: (body.revision as number) + 1 }); }
    if (init?.method === "POST") throw new Error(`unexpected POST ${url}`);
    if (url.endsWith("/review")) return Response.json({ revision: 1, source_sha256: HASH, events: [], identities: [], reviewed_intervals: [], review_complete: false, ...stored });
    if (url.endsWith("camera_motion.json")) return Response.json(motion(cutAfter));
    if (url.endsWith("pitch_atlas.json")) return Response.json(atlas(cutAfter === undefined ? [] : [0]));
    if (url.endsWith("team_assignments.json")) return Response.json({ image_width: 1920, image_height: 1080, observations: [{ track_id: 2, time_s: 0, team_id: null, role: "unknown", image_box: [0.4, 0.5, 0.45, 0.7] }] });
    const job = { id: JOB, state: "complete", progress: 1, summary: { source_sha256: HASH, sampled_frames: 3, person_detections: 3, ball_detections: 0, unique_tracklets: 3, ball_observation_coverage: 0, football_events_confirmed: 0 }, artifacts: ["sample.mp4", "camera_motion.json", "team_assignments.json", "pitch_atlas.json", "pitch_atlas.jpg"] };
    if (url.endsWith("/jobs")) return Response.json([job]);
    if (url.endsWith(`/jobs/${JOB}`)) return Response.json(job);
    throw new Error(`unstubbed ${url}`);
  }));
}
beforeEach(() => {
  cutAfter = undefined; stored = {};
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

type Mark = { time_s: number; corners: number[][]; fit_corner_indices?: number[]; landmarks?: { name: string; pitch: number[]; image: number[] }[] };

it("opens the pitch lines on the video player, and saves the lines you move as a pitch mark", async () => {
  serve(); renderWithProviders(<VideoLabPage />);
  await userEvent.click(await screen.findByRole("button", { name: "Edit pitch on video" }));
  const panel = screen.getByRole("region", { name: "Edit pitch on video" });
  expect(within(panel).getByText(/drag them onto the painted line/i)).toBeInTheDocument();
  // Nothing places the pitch yet, so the lines start in front of the camera, every one within reach.
  expect(screen.getAllByRole("slider").length).toBe(10);
  fireEvent.keyDown(screen.getByRole("slider", { name: "Halfway line, dot 1" }), { key: "ArrowLeft" });
  expect(within(panel).getByText(/Placed: Halfway line/)).toBeInTheDocument();
  await userEvent.click(within(panel).getByRole("button", { name: "Save pitch here" }));
  await waitFor(() => expect(puts).toHaveLength(1), { timeout: 3000 });
  const marks = puts[0].pitch_keyframes as Mark[];
  expect(marks).toHaveLength(1);
  expect(marks[0].time_s).toBe(0);
  expect(marks[0].fit_corner_indices).toEqual([]);
  // Points that pin the pitch (four at least; every spread point around the picture when there are more).
  expect(marks[0].landmarks!.filter(l => /^Pitch fit \d+$/.test(l.name)).length).toBeGreaterThanOrEqual(4);
  expect(marks[0].landmarks!.length).toBeLessThanOrEqual(28);
  expect(marks[0].landmarks!.filter(l => l.name.startsWith("Halfway line, point")).map(l => l.pitch[0])).toEqual([0.5, 0.5]);
  // The editor closes and the saved pitch is drawn on the video from the mark.
  expect(screen.queryByRole("region", { name: "Edit pitch on video" })).toBeNull();
  await waitFor(() => expect(screen.getAllByLabelText("Pitch outline").some(el => el.tagName.toLowerCase() === "polygon")).toBe(true));
  expect(screen.getByLabelText("Halfway line")).toBeInTheDocument();
});

it("cancel leaves the review untouched", async () => {
  serve(); renderWithProviders(<VideoLabPage />);
  await userEvent.click(await screen.findByRole("button", { name: "Edit pitch on video" }));
  fireEvent.keyDown(screen.getByRole("slider", { name: "Far touchline, dot 1" }), { key: "ArrowDown" });
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryAllByRole("slider")).toEqual([]);
  expect(screen.getByRole("button", { name: "Edit pitch on video" })).toBeInTheDocument();
  expect(puts).toEqual([]);
});

it("starts again in this view when asked", async () => {
  serve(); renderWithProviders(<VideoLabPage />);
  await userEvent.click(await screen.findByRole("button", { name: "Edit pitch on video" }));
  const panel = screen.getByRole("region", { name: "Edit pitch on video" });
  fireEvent.keyDown(screen.getByRole("slider", { name: "Far touchline, dot 1" }), { key: "ArrowDown" });
  expect(within(panel).getByText(/Placed: Far touchline/)).toBeInTheDocument();
  await userEvent.click(within(panel).getByRole("button", { name: "Start again in this view" }));
  expect(within(panel).queryByText(/Placed:/)).toBeNull();
});

it("says so where the camera's position is not solved, instead of opening", async () => {
  // A cut after the first sample: its unsolved pose cannot be carried from the next shot.
  cutAfter = 0;
  serve(); renderWithProviders(<VideoLabPage />);
  await userEvent.click(await screen.findByRole("button", { name: "Edit pitch on video" }));
  expect(await screen.findByText(/camera's position is not solved at this moment/i)).toBeInTheDocument();
  expect(screen.queryAllByRole("slider")).toEqual([]);
});

it("is not offered on a run with no solved camera positions", async () => {
  serve();
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url.endsWith("/_portal/api/me")) return Response.json({ csrf_token: "synthetic-csrf" });
    if (url.endsWith("/samples")) return Response.json([]);
    if (url.endsWith("/review")) return Response.json({ revision: 1, source_sha256: HASH, events: [], identities: [], reviewed_intervals: [], review_complete: false });
    if (url.endsWith("team_assignments.json")) return Response.json({ image_width: 1920, image_height: 1080, observations: [] });
    const job = { id: JOB, state: "complete", progress: 1, summary: { source_sha256: HASH, sampled_frames: 3, person_detections: 3, ball_detections: 0, unique_tracklets: 3, ball_observation_coverage: 0, football_events_confirmed: 0 }, artifacts: ["sample.mp4", "team_assignments.json"] };
    if (url.endsWith("/jobs")) return Response.json([job]);
    if (url.endsWith(`/jobs/${JOB}`)) return Response.json(job);
    throw new Error(`unstubbed ${url}`);
  }));
  renderWithProviders(<VideoLabPage />);
  await screen.findByLabelText("Moment playback");
  expect(screen.queryByRole("button", { name: "Edit pitch on video" })).toBeNull();
});
