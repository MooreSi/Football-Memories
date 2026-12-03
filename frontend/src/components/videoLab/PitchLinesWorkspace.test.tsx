import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../test/render";
import VideoLabPage from "../../pages/VideoLabPage";
import { grass, segment } from "./markingSnap.testdata";
import { panoramaMatrixAt } from "./panorama";
import { lineGround, lineMark, rectOfMatrix, toPlan, type EditState } from "./pitchLines";
import { atlas, HASH, M_TRUE, motion, truth } from "./syntheticCamera.testdata";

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

it("sizes the penalty boxes on the video and saves them with the pitch, to reopen as set", async () => {
  serve(); renderWithProviders(<VideoLabPage />);
  await userEvent.click(await screen.findByRole("button", { name: "Edit pitch on video" }));
  const panel = screen.getByRole("region", { name: "Edit pitch on video" });
  // Until you size them the boxes are the FA box for the pitch.
  expect(within(panel).getByText(/the FA size for this pitch/)).toBeInTheDocument();
  const corners = screen.getAllByRole("button", { name: /^Resize the penalty boxes from the (Left|Right) box, (near|far) front corner$/ });
  expect(corners.length).toBeGreaterThan(0);
  // Pull a front corner a little towards the middle of the pitch: both boxes grow deeper.
  const corner = corners[0], left = /Left box/.test(corner.getAttribute("aria-label")!);
  fireEvent.keyDown(corner, { key: left ? "ArrowRight" : "ArrowLeft", shiftKey: true });
  expect(within(panel).getByText(/as you set them/)).toBeInTheDocument();
  await userEvent.click(within(panel).getByRole("button", { name: "Save pitch here" }));
  await waitFor(() => expect(puts).toHaveLength(1), { timeout: 3000 });
  const [mark] = puts[0].pitch_keyframes as Mark[];
  const saved = mark.landmarks!.filter(l => /^(Left|Right) box, (near|far) front corner$/.test(l.name));
  expect(saved).toHaveLength(1);
  expect(mark.landmarks!.length).toBeLessThanOrEqual(28);
  // Reopened, the editor shows the boxes as you set them.
  stored = { pitch_keyframes: puts[0].pitch_keyframes };
  await userEvent.click(await screen.findByRole("button", { name: "Edit pitch on video" }));
  expect(within(screen.getByRole("region", { name: "Edit pitch on video" })).getByText(/as you set them/)).toBeInTheDocument();
  // And can go back to the FA size.
  await userEvent.click(screen.getByRole("button", { name: "Use the FA size" }));
  expect(within(screen.getByRole("region", { name: "Edit pitch on video" })).queryByRole("button", { name: "Use the FA size" })).toBeNull();
});

/* Spec 1040, "Snap lines to the markings": the paused frame is read from the video (a canvas, stubbed
 * here with a synthetic frame: the true pitch painted white on grass where the camera sees it at 0 s). */
const PIC_W = 1920, PIC_H = 1080;
function paintedFrame() {
  const f = grass(PIC_W, PIC_H), seen = (p: [number, number]) => { const [x, y] = truth(0, p); return [x * PIC_W, y * PIC_H] as [number, number]; };
  for (const [a, b] of [[[0, 1], [1, 1]], [[0, 0], [1, 0]], [[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0.5, 0], [0.5, 1]]] as [number, number][][]) segment(f, seen(a), seen(b), 5);
  return f;
}
/** A pitch saved at 0 s with every line a little off its paint. */
function savedOff() {
  const D = atlas(), G = lineGround(D)!, pose = panoramaMatrixAt(D, 0)!, at = (u: number, v: number) => toPlan(G, pose, truth(0, [u, v]))!;
  const s: EditState = { rect: rectOfMatrix(G, M_TRUE)!, touched: ["far", "near", "left", "right"], dots: { far: [at(0.3, 1.04), at(0.7, 1.04)], near: [at(0.3, -0.04), at(0.7, -0.04)], left: [at(0.03, 0.3), at(0.03, 0.7)], right: [at(0.98, 0.3), at(0.98, 0.7)] } };
  return lineMark(G, 0, s)!;
}
function readableVideo(read: () => ImageData | never) {
  vi.spyOn(HTMLVideoElement.prototype, "videoWidth", "get").mockReturnValue(PIC_W);
  vi.spyOn(HTMLVideoElement.prototype, "videoHeight", "get").mockReturnValue(PIC_H);
  vi.spyOn(HTMLMediaElement.prototype, "readyState", "get").mockReturnValue(4);
  const context = { drawImage: vi.fn(), getImageData: vi.fn(read) };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as unknown as CanvasRenderingContext2D);
  return context;
}
const dot = (name: string) => screen.getByRole("slider", { name }).getAttribute("aria-valuetext");

it("snaps every line in the picture onto its painted line, and saves them there", async () => {
  const f = paintedFrame();
  readableVideo(() => ({ data: f.data, width: f.width, height: f.height }) as unknown as ImageData);
  stored = { pitch_keyframes: [savedOff()] };
  serve(); renderWithProviders(<VideoLabPage />);
  await userEvent.click(await screen.findByRole("button", { name: "Edit pitch on video" }));
  const panel = screen.getByRole("region", { name: "Edit pitch on video" });
  await userEvent.click(within(panel).getByRole("button", { name: "Snap lines to the markings" }));
  const report = within(panel).getByRole("list", { name: "Lines snapped" });
  for (const name of ["Far touchline", "Near touchline", "Left goal line", "Right goal line"]) expect(within(report).getByText(new RegExp(`^${name}: onto the painted line, moved \\d+ px`))).toBeInTheDocument();
  await userEvent.click(within(panel).getByRole("button", { name: "Save pitch here" }));
  await waitFor(() => expect(puts).toHaveLength(1), { timeout: 3000 });
  const [mark] = puts[0].pitch_keyframes as Mark[];
  // The saved touchlines lie on their paint: level lines across the picture at 0 s.
  const yOf = (u: number, v: number) => truth(0, [u, v])[1];
  for (const [line, v] of [["Far touchline", 1], ["Near touchline", 0]] as [string, number][]) {
    const points = mark.landmarks!.filter(l => l.name.startsWith(`${line}, point`));
    expect(points.length).toBe(2);
    for (const l of points) expect(Math.abs(l.image[1] - yOf(0.5, v)) * PIC_H, line).toBeLessThan(1.5);
  }
});

it("puts one snapped line back, or undoes the snap", async () => {
  const f = paintedFrame();
  readableVideo(() => ({ data: f.data, width: f.width, height: f.height }) as unknown as ImageData);
  stored = { pitch_keyframes: [savedOff()] };
  serve(); renderWithProviders(<VideoLabPage />);
  await userEvent.click(await screen.findByRole("button", { name: "Edit pitch on video" }));
  const panel = screen.getByRole("region", { name: "Edit pitch on video" });
  const before = { near: dot("Near touchline, dot 1"), far: dot("Far touchline, dot 1") };
  await userEvent.click(within(panel).getByRole("button", { name: "Snap lines to the markings" }));
  const snapped = { near: dot("Near touchline, dot 1"), far: dot("Far touchline, dot 1") };
  expect(snapped.near).not.toBe(before.near);
  expect(snapped.far).not.toBe(before.far);
  await userEvent.click(within(panel).getByRole("button", { name: "Put the near touchline back" }));
  expect(dot("Near touchline, dot 1")).toBe(before.near);
  expect(dot("Far touchline, dot 1")).toBe(snapped.far);
  expect(within(panel).getByText(/^Near touchline: kept where it was/)).toBeInTheDocument();
  await userEvent.click(within(panel).getByRole("button", { name: "Undo snap" }));
  expect(dot("Near touchline, dot 1")).toBe(before.near);
  expect(dot("Far touchline, dot 1")).toBe(before.far);
  expect(within(panel).queryByRole("list", { name: "Lines snapped" })).toBeNull();
});

it("says so, and changes nothing, when the video's picture cannot be read", async () => {
  readableVideo(() => { throw new DOMException("The canvas has been tainted by cross-origin data.", "SecurityError"); });
  stored = { pitch_keyframes: [savedOff()] };
  serve(); renderWithProviders(<VideoLabPage />);
  await userEvent.click(await screen.findByRole("button", { name: "Edit pitch on video" }));
  const panel = screen.getByRole("region", { name: "Edit pitch on video" });
  const before = dot("Near touchline, dot 1");
  await userEvent.click(within(panel).getByRole("button", { name: "Snap lines to the markings" }));
  expect(within(panel).getByRole("status")).toHaveTextContent(/cannot read the video's picture here/i);
  expect(dot("Near touchline, dot 1")).toBe(before);
});
