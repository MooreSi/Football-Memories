import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../test/render";
import VideoLabPage from "../../pages/VideoLabPage";
import { splitMarks } from "./boxShapes";
import type { PitchKeyframe } from "./pitch";
import { atlas, HASH, motion, truth } from "./syntheticCamera.testdata";
import { geometry, PANORAMA, SHA } from "./veoGeometry.testdata";

/* Spec 1480: the penalty boxes on the player of every run, and fitting each one on its own without
 * touching what places the pitch. Synthetic files only; no network. */
const JOB = "e".repeat(32);
type Run = { hash: string; artifacts: string[]; summary?: object; files: Record<string, unknown> };
const people = { image_width: 1920, image_height: 1080, observations: [] };
const fitted: PitchKeyframe[] = [0, 4, 8].map(t => ({ time_s: t, corners: ([[0, 0], [1, 0], [1, 1], [0, 1]] as [number, number][]).map(p => truth(t, p)) }));
/** A Hudl run whose pitch the worker fitted to the painted lines. */
const HUDL: Run = { hash: HASH, artifacts: ["sample.mp4", "camera_motion.json", "team_assignments.json", "pitch_atlas.json", "pitch_atlas.jpg"],
  files: { "camera_motion.json": { ...motion(), pitch_calibration: { method: "painted_lines", keyframes: fitted, trusted: 3, frames: 3 } }, "pitch_atlas.json": atlas(), "team_assignments.json": people } };
/** The same with no whole-pitch picture. */
const HUDL_PLAIN: Run = { ...HUDL, artifacts: ["sample.mp4", "camera_motion.json", "team_assignments.json"] };
const VEO: Run = { hash: SHA, artifacts: ["sample.mp4", "team_assignments.json", "summary.json", "veo_geometry.json", "pitch_tracks.json", "panorama_view.mp4"], summary: { veo_calibration: { spec: 880, panorama_sha256: PANORAMA } },
  files: { "veo_geometry.json": geometry, "team_assignments.json": people, "pitch_tracks.json": { version: 1, sample_fps: 3, fields: ["t", "x_m", "y_m", "view_x", "view_y", "score", "lens", "L", "a", "b", "follow_track"], tracks: [] } } };
let puts: { pitch_keyframes: PitchKeyframe[] }[] = [];
function serve(run: Run, saved: Record<string, unknown> = {}) {
  puts = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith("/_portal/api/me")) return Response.json({ csrf_token: "synthetic-csrf" });
    if (url.endsWith("/samples")) return Response.json([]);
    if (init?.method === "PUT") { const body = JSON.parse(init.body as string) as { revision: number; pitch_keyframes: PitchKeyframe[] }; puts.push(body); return Response.json({ ...body, revision: body.revision + 1 }); }
    const job = { id: JOB, state: "complete", progress: 1, summary: { source_sha256: run.hash, sampled_frames: 3, person_detections: 0, ball_detections: 0, unique_tracklets: 0, ball_observation_coverage: 0, football_events_confirmed: 0, ...run.summary }, artifacts: run.artifacts };
    if (url.endsWith("/jobs")) return Response.json([job]);
    if (url.endsWith(`/jobs/${JOB}`)) return Response.json(job);
    if (url.endsWith("/review")) return Response.json({ revision: 1, source_sha256: run.hash, events: [], identities: [], reviewed_intervals: [], review_complete: false, ...saved });
    const file = Object.keys(run.files).find(name => url.endsWith(name));
    if (file) return Response.json(run.files[file]);
    throw new Error(`unstubbed ${url}`);
  }));
}
beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const open = async () => { await userEvent.click(await screen.findByRole("button", { name: "Adjust penalty boxes" })); return screen.getByRole("region", { name: "Adjust penalty boxes" }); };
const corner = () => screen.getAllByRole("button", { name: /^(Left|Right) box, (near|far) front corner$/ })[0];

it.each([["a Hudl run fitted to the painted lines", HUDL], ["a Hudl run with no whole-pitch picture", HUDL_PLAIN], ["a whole-pitch Veo run", VEO]] as const)("draws both penalty boxes on %s, with nothing marked", async (_, run) => {
  serve(run); renderWithProviders(<VideoLabPage />);
  await waitFor(() => expect(screen.getAllByLabelText("Penalty box line").length).toBeGreaterThanOrEqual(3));
  expect(screen.getByRole("button", { name: "Adjust penalty boxes" })).toBeInTheDocument();
});

it.each([["Hudl", HUDL], ["Hudl with no whole-pitch picture", HUDL_PLAIN], ["Veo", VEO]] as const)("fits one box on a %s run and saves only that box", async (_, run) => {
  serve(run); renderWithProviders(<VideoLabPage />);
  const panel = await open(), handle = corner(), side = handle.getAttribute("aria-label")!.startsWith("Left") ? "Left" : "Right";
  expect(within(panel).getByRole("button", { name: "Save boxes here" })).toBeDisabled();
  fireEvent.keyDown(handle, { key: "ArrowDown", shiftKey: true });
  await userEvent.click(within(panel).getByRole("button", { name: "Save boxes here" }));
  await waitFor(() => expect(puts).toHaveLength(1), { timeout: 3000 });
  const { marks, shapes } = splitMarks(puts[0].pitch_keyframes);
  // Nothing in the review places the pitch, so whatever placed it still does.
  expect(marks).toEqual([]);
  expect(shapes).toHaveLength(1);
  expect(Object.keys(shapes[0].quads)).toEqual([side]);
  expect(screen.queryByRole("region", { name: "Adjust penalty boxes" })).toBeNull();
  if (run !== VEO) expect(screen.getByText(/placed automatically from the painted lines/)).toBeInTheDocument();
  // The moment is listed, and removing it puts the box back.
  await userEvent.click(await screen.findByRole("button", { name: /^Remove the box set at 0:00/ }));
  await waitFor(() => expect(puts).toHaveLength(2), { timeout: 3000 });
  expect(puts[1].pitch_keyframes).toEqual([]);
});

it("undoes, copies the other end and goes back to the FA size", async () => {
  serve(HUDL); renderWithProviders(<VideoLabPage />);
  const panel = await open(), size = () => within(panel).getByText(/^Right box:/).textContent, was = size();
  await userEvent.click(within(panel).getByRole("button", { name: "Undo" })).catch(() => undefined);
  const right = screen.getAllByRole("button", { name: /^Right box, (near|far) front corner$/ })[0];
  fireEvent.keyDown(right, { key: "ArrowLeft", shiftKey: true });
  const changed = size();
  expect(changed).not.toBe(was);
  await userEvent.click(within(panel).getByRole("button", { name: "Copy the right box to the left end" }));
  expect(within(panel).getByText(/^Left box:/).textContent!.replace("Left", "Right")).toBe(changed);
  await userEvent.click(within(panel).getByRole("button", { name: "Use the FA size for the right box" }));
  expect(size()!.replace(/, .*/, "")).toBe(was!.replace(/, .*/, ""));
  await userEvent.click(within(panel).getByRole("button", { name: "Undo" }));
  expect(size()).toBe(changed);
  await userEvent.click(within(panel).getByRole("button", { name: "Cancel" }));
  expect(puts).toEqual([]);
});

it("keeps a box you shaped when the pitch lines are edited after it", async () => {
  serve(HUDL); renderWithProviders(<VideoLabPage />);
  await open();
  fireEvent.keyDown(screen.getAllByRole("button", { name: /^Right box, (near|far) front corner$/ })[0], { key: "ArrowLeft", shiftKey: true });
  await userEvent.click(screen.getByRole("button", { name: "Save boxes here" }));
  await waitFor(() => expect(puts).toHaveLength(1), { timeout: 3000 });
  await userEvent.click(screen.getAllByRole("button", { name: "Edit pitch on video" })[0]);
  // The shaped end is not offered as one of the two equal boxes there.
  expect(screen.queryAllByRole("button", { name: /^Resize the penalty boxes from the Right box/ })).toEqual([]);
  fireEvent.keyDown(screen.getByRole("slider", { name: "Halfway line, dot 1" }), { key: "ArrowLeft" });
  await userEvent.click(screen.getByRole("button", { name: "Save pitch here" }));
  await waitFor(() => expect(puts).toHaveLength(2), { timeout: 3000 });
  const { marks, shapes } = splitMarks(puts[1].pitch_keyframes);
  expect(marks).toHaveLength(1);
  // The review keeps one mark a moment, so the box is a millisecond from the pitch mark, and otherwise as it was.
  const [before] = splitMarks(puts[0].pitch_keyframes).shapes;
  expect(shapes).toEqual([{ ...before, time_s: 0.001 }]);
});

it("says why there are no boxes where only a boundary is known", async () => {
  serve({ ...HUDL_PLAIN, files: { ...HUDL_PLAIN.files, "camera_motion.json": motion() } }, { pitch_boundaries: [{ time_s: 0, points: [[0.1, 0.9], [0.9, 0.9], [0.5, 0.3]] }] });
  renderWithProviders(<VideoLabPage />);
  expect(await screen.findByText(/No penalty boxes are drawn/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Adjust penalty boxes" })).toBeNull();
});

it("says so in a shot nothing places the pitch in, and only there", async () => {
  // The camera cuts after 4 s; the only fitted moment is before it, and a boundary is known after it.
  serve({ ...HUDL_PLAIN, files: { ...HUDL_PLAIN.files, "camera_motion.json": { ...motion(4), pitch_calibration: { method: "painted_lines", keyframes: fitted.slice(0, 1) } } } }, { pitch_boundaries: [{ time_s: 7, points: [[0.1, 0.9], [0.9, 0.9], [0.5, 0.3]] }] });
  renderWithProviders(<VideoLabPage />);
  await waitFor(() => expect(screen.getAllByLabelText("Penalty box line").length).toBeGreaterThanOrEqual(3));
  expect(screen.queryByText(/No penalty boxes are drawn/)).toBeNull();
  const video = screen.getByLabelText("Match video") as HTMLVideoElement;
  video.currentTime = 7; fireEvent.timeUpdate(video);
  expect(await screen.findByText(/No penalty boxes are drawn at this moment/)).toBeInTheDocument();
  expect(screen.queryAllByLabelText("Penalty box line")).toEqual([]);
});
