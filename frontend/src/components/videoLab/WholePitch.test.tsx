import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../test/render";
import VideoLabPage from "../../pages/VideoLabPage";

/* Spec 880 Video Lab: a whole-pitch Veo run, synthetic files only. The follow-cam shows person 2
 * (labelled ours); the panorama also sees pitch track 7 (linked to person 2), pitch track 8 in the
 * opponent's taught kit colour and never on the follow-cam, and pitch track 9 in no taught kit. */
const JOB = "b".repeat(32), sha = "f".repeat(64), L = 68, W = 46.7;
const WHOLE = ["sample.mp4", "team_assignments.json", "summary.json", "veo_geometry.json", "pitch_tracks.json", "track_links.json", "calibration_check.json", "panorama_view.mp4"];
const PANORAMA = "c".repeat(64);
const veoCalibration = { spec: 880, panorama_sha256: PANORAMA, camera_check: { corners_px: 1.48, median_px: 0.71, max_px: 1.27 }, people_on_pitch: { median: 22 }, links: { linked_share_on_pitch: 0.96 } };
const ground = [1 / L, 0, 0, 0, 1 / W, 0, 0, 0, 1];
// The whole-pitch view as the worker describes it (spec 880 contract): RCW vs Leamington's real numbers.
const CAMERA = [1.5283, -4.8765, -26.6478], THETA0 = -1.56360147, PHI0 = 0.03624457, FOCAL = 1310.056381;
const view = { width: 4096, height: 1128, projection: "equirectangular", camera_m: CAMERA, theta0: THETA0, phi0: PHI0, focal: FOCAL, pitch_lines: [[[100, 900], [4000, 900]]] };
const geometry = { version: 1, pitch: { length_m: L, width_m: W }, first_frame: 0, frames: 300, fps: 30, follow: { width: 1920, height: 1080, ground: Array.from({ length: 300 }, () => ground) }, view };
/** Where a pitch point is in the whole-pitch view, as fractions (the worker's veo_view.py). */
const inView = ([x, y]: number[]) => { const d = [x - L / 2 - CAMERA[0], -CAMERA[1], y - W / 2 - CAMERA[2]]; return [(Math.atan2(d[0], d[2]) - THETA0) * FOCAL / 4096, (Math.atan2(d[1], Math.hypot(d[0], d[2])) - PHI0) * FOCAL / 1128]; };
const FIELDS = ["t", "x_m", "y_m", "view_x", "view_y", "score", "lens", "L", "a", "b", "follow_track"];
const sample = (t: number, x: number, y: number, lab: number[], follow: number | null) => [t, x, y, 60 * x, 1128 - 20 * y, 0.9, 0, ...lab, follow];
const YELLOW = [120, 150, 175], PURPLE = [50, 137, 97], GREY = [90, 128, 128];
const tracks = { version: 1, sample_fps: 3, fields: FIELDS, tracks: [
  { id: 7, kind: "person", samples: [0, 1, 2, 3].map(t => sample(t, 30, 20, YELLOW, 2)) },
  { id: 8, kind: "person", samples: [0, 1, 2, 3].map(t => sample(t, 55, 30, PURPLE, null)) },
  { id: 9, kind: "person", samples: [0, 1, 2, 3].map(t => sample(t, 10, 40, GREY, null)) },
] };
// The follow-cam: person 2 (ours) and opponent person 3, so both kits are taught here.
const observations = [0, 1, 2, 3].flatMap(t => [
  { track_id: 2, time_s: t, team_id: null, role: "unknown", image_box: [0.43, 0.3, 0.45, 0.43], colour_lab: YELLOW },
  { track_id: 3, time_s: t, team_id: null, role: "unknown", image_box: [0.6, 0.4, 0.62, 0.55], colour_lab: PURPLE },
]);

let puts: Record<string, unknown>[] = [];
function serve(artifacts = WHOLE, saved: Record<string, unknown> = {}, run: Record<string, unknown> = {}) {
  puts = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith("/_portal/api/me")) return Response.json({ csrf_token: "synthetic-csrf" });
    if (url.endsWith("/samples")) return Response.json([]);
    if (init?.method === "PUT") { const body = JSON.parse(init.body as string) as Record<string, unknown>; puts.push(body); return Response.json({ ...body, revision: (body.revision as number) + 1 }); }
    const job = { id: JOB, state: "complete", progress: 1, summary: { source_sha256: sha, sampled_frames: 4, person_detections: 8, ball_detections: 0, unique_tracklets: 2, ball_observation_coverage: 0, football_events_confirmed: 0, veo_calibration: veoCalibration }, artifacts, ...run };
    if (url.endsWith("veo_tags.json")) return Response.json({ events: [], highlights: [] });
    if (url.endsWith("/jobs")) return Response.json([job]);
    if (url.endsWith(`/jobs/${JOB}`)) return Response.json(job);
    if (url.endsWith("/review")) return Response.json({ revision: 1, source_sha256: sha, events: [], identities: [], reviewed_intervals: [], review_complete: false, track_labels: [{ track_id: 2, team: "own", role: "player" }, { track_id: 3, team: "opponent", role: "player" }], group_labels: [], rejected_suggestions: [], ...saved });
    if (url.endsWith("team_assignments.json")) return Response.json({ image_width: 1920, image_height: 1080, observations });
    if (url.endsWith("veo_geometry.json")) return Response.json(geometry);
    if (url.endsWith("pitch_tracks.json")) return Response.json(tracks);
    if (url.endsWith("track_links.json")) return Response.json({ version: 1, within_m: 1, links: [{ track_id: 2, pitch_track: 7, shared: 4, agree: 1 }] });
    if (url.endsWith("calibration_check.json")) return Response.json({ corners_px: 1.48, median_px: 0.71, max_px: 1.27, path_checks: [] });
    throw new Error(`unstubbed ${url}`);
  }));
}

beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it("draws everyone the whole-pitch camera sees, with teams from the follow-cam link or the kit you taught", async () => {
  serve(); renderWithProviders(<VideoLabPage />);
  const map = await screen.findByRole("region", { name: "Pitch map" });
  await waitFor(() => expect(within(map).getAllByRole("button", { name: /on the pitch|along/ }).length).toBe(3));
  expect(within(map).getByRole("button", { name: /^Our team player at 30 m along, 20 m in/ })).toBeInTheDocument();
  // never on the follow-cam: its team is a guess from its kit colour, said so
  expect(within(map).getByRole("button", { name: /^Opponent player \(from kit colour\) at 55 m along, 30 m in/ })).toBeInTheDocument();
  expect(within(map).getByRole("button", { name: /^Unassigned person at 10 m along, 40 m in/ })).toBeInTheDocument();
  expect(within(map).queryByRole("combobox", { name: "Pitch size" })).not.toBeInTheDocument();
  expect(within(map).getByText(/Veo's own calibration/)).toBeInTheDocument();
});

// App spec 910 (owner, 29 Nov 2026: manual adjustment is always needed) replaces spec 880's "editors
// hidden" line: every pitch calibration tool stays, built from Veo's whole-pitch view, never by
// rebuilding the camera from the follow-cam.
it("keeps every pitch calibration tool, built from Veo's whole-pitch view", async () => {
  serve(); renderWithProviders(<VideoLabPage />);
  const review = await screen.findByRole("region", { name: "Stitched pitch review" });
  expect(within(review).getByRole("heading", { name: "Whole-pitch calibration" })).toBeInTheDocument();
  expect(within(review).getByText(/Veo's fixed whole-pitch camera/)).toBeInTheDocument();
  expect(within(review).getByRole("img", { name: "Bird’s-eye pitch" })).toBeInTheDocument();
  expect(within(review).getByText("Veo's calibration · metres")).toBeInTheDocument();
  for (const name of ["Edit linked boundary", "Correct goal ground contacts", "Mark physical pitch corners", "Edit halfway line"]) expect(within(review).getByRole("button", { name })).toBeInTheDocument();
  for (const name of ["Pitch outline", "Editable pitch boundary"]) expect(screen.getByRole("region", { name })).toBeInTheDocument();
  expect(within(screen.getByRole("region", { name: "Pitch outline" })).getByRole("button", { name: "Mark pitch here" })).toBeInTheDocument();
  // Nothing on a Veo run rebuilds the camera from the follow-cam.
  for (const name of [/Rebuild/, /Build stitched pitch/, /Prepare pitch outline/, /Update camera tracking/]) expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
  expect(screen.queryByText("This run uses Veo's own pitch calibration.")).not.toBeInTheDocument();
  const check = screen.getByRole("region", { name: "Pre-analysis check" });
  expect(within(check).getByText("Pitch: Veo calibration")).toBeInTheDocument();
});

it("saves the accepted calibration against the run's whole-pitch view, starting from Veo's pitch", async () => {
  serve(); renderWithProviders(<VideoLabPage />);
  const review = await screen.findByRole("region", { name: "Stitched pitch review" });
  await userEvent.click(within(review).getByRole("button", { name: "Accept pitch calibration" }));
  await waitFor(() => expect(puts.some(p => p.pitch_panorama)).toBe(true), { timeout: 3000 });
  const saved = puts.find(p => p.pitch_panorama)!.pitch_panorama as { panorama_id: string; points: number[][]; halfway: number[][]; accepted: boolean };
  expect(saved.panorama_id).toBe(PANORAMA);
  expect(saved.accepted).toBe(true);
  // Veo's corners, near-left round to far-left, where the worker draws them on the view.
  [[0, 0], [L, 0], [L, W], [0, W]].map(inView).forEach((p, i) => { expect(saved.points[i][0]).toBeCloseTo(p[0], 6); expect(saved.points[i][1]).toBeCloseTo(p[1], 6); });
  expect(saved.halfway.flat().every(n => n >= 0 && n <= 1)).toBe(true);
});

it("starts the corner handles on Veo's own corners", async () => {
  serve(); renderWithProviders(<VideoLabPage />);
  const review = await screen.findByRole("region", { name: "Stitched pitch review" });
  await userEvent.click(within(review).getByRole("button", { name: "Mark physical pitch corners" }));
  const pct = (n: number) => Math.round(n * 100);
  ["Near-left corner", "Near-right corner", "Far-right corner", "Far-left corner"].forEach((name, i) => {
    const [x, y] = inView([[0, 0], [L, 0], [L, W], [0, W]][i]);
    expect(within(review).getByRole("slider", { name })).toHaveAttribute("aria-valuetext", `${pct(x)}% across, ${pct(y)}% down`);
  });
});

it("starts the goal contacts on Veo's goal lines, a goal's width apart", async () => {
  serve(); renderWithProviders(<VideoLabPage />);
  const review = await screen.findByRole("region", { name: "Stitched pitch review" });
  await userEvent.click(within(review).getByRole("button", { name: "Correct goal ground contacts" }));
  const pct = (n: number) => Math.round(n * 100);
  // Left goal near post, far post; right goal far post, near post (the order the editor asks for).
  [[0, W / 2 - 2.5], [0, W / 2 + 2.5], [L, W / 2 + 2.5], [L, W / 2 - 2.5]].map(inView).forEach(([x, y], i) => {
    expect(within(review).getByRole("slider", { name: `Boundary point ${i + 1}` })).toHaveAttribute("aria-valuetext", `${pct(x)}% across, ${pct(y)}% down`);
  });
});

it("zooms the whole-pitch picture for precise placement, handles the same size on screen", async () => {
  serve(); renderWithProviders(<VideoLabPage />);
  const review = await screen.findByRole("region", { name: "Stitched pitch review" });
  const button = (name: string) => within(review).getByRole("button", { name });
  expect(button("Zoom out")).toBeDisabled();
  expect(within(review).getByRole("group", { name: "Pitch picture, 1× zoom" })).toHaveStyle({ width: "100%" });
  await userEvent.click(button("Mark physical pitch corners"));
  const handle = () => within(review).getByRole("slider", { name: "Near-left corner" });
  const rx = Number(handle().getAttribute("rx"));
  await userEvent.click(button("Zoom in")); await userEvent.click(button("Zoom in"));
  expect(within(review).getByRole("group", { name: "Pitch picture, 4× zoom" })).toHaveStyle({ width: "400%" });
  expect(Number(handle().getAttribute("rx"))).toBeCloseTo(rx / 4, 9);
  // Arrow keys nudge four times finer at 4×.
  const x = Number(handle().getAttribute("cx"));
  handle().focus(); await userEvent.keyboard("{ArrowRight}");
  expect(Number(handle().getAttribute("cx")) - x).toBeCloseTo(0.001, 9);
  await userEvent.click(button("Zoom in"));
  expect(button("Zoom in")).toBeDisabled();
  await userEvent.click(button("Fit"));
  expect(within(review).getByRole("group", { name: "Pitch picture, 1× zoom" })).toBeInTheDocument();
  // The boundary handles shrink the same way.
  await userEvent.click(button("Edit linked boundary")); await userEvent.click(button("Zoom in"));
  const point = within(review).getAllByRole("slider", { name: "Boundary point 2" })[0];
  expect(Number(point.getAttribute("rx"))).toBeCloseTo(0.0035, 9);
});

it("places everyone in metres from the corners you confirm, at the size you choose", async () => {
  const corners = [[2, 0], [L - 2, 0], [L - 2, W], [2, W]].map(inView);
  serve(WHOLE, { pitch_size: { length_m: L - 4, width_m: W }, pitch_panorama: { panorama_id: PANORAMA, points: corners, corners, accepted: true } });
  renderWithProviders(<VideoLabPage />);
  const map = await screen.findByRole("region", { name: "Pitch map" });
  // Pitch track 7 is at 30 m on Veo's pitch, 28 m from your left goal line.
  expect(await within(map).findByRole("button", { name: /^Our team player at 28 m along, 20 m in/ })).toBeInTheDocument();
  expect(within(map).getByRole("combobox", { name: "Pitch size" })).toBeInTheDocument();
  expect(within(map).getByText(/your pitch corners/)).toBeInTheDocument();
  // The bird's-eye stays on Veo's metric plan (it does not jump), with your corners drawn on it.
  const review = screen.getByRole("region", { name: "Stitched pitch review" });
  expect(within(review).getByText("Veo's calibration · metres")).toBeInTheDocument();
  expect(within(review).getByLabelText("Near-left corner")).toBeInTheDocument();
});

it("switches between the follow-cam and the whole pitch at the same moment", async () => {
  serve(); renderWithProviders(<VideoLabPage />);
  const view = await screen.findByRole("group", { name: "Video view" });
  const player = () => document.querySelector("video")!;
  await waitFor(() => expect(player().getAttribute("src")).toMatch(/sample\.mp4$/));
  player().currentTime = 2.5;
  player().dispatchEvent(new Event("timeupdate"));
  await userEvent.click(within(view).getByRole("button", { name: "Whole pitch" }));
  await waitFor(() => expect(player().getAttribute("src")).toMatch(/panorama_view\.mp4$/));
  player().dispatchEvent(new Event("loadedmetadata"));
  expect(player().currentTime).toBeCloseTo(2.5, 3);
  expect(screen.getByRole("img", { name: /Whole pitch: 3 people/ })).toBeInTheDocument();
  await userEvent.click(within(view).getByRole("button", { name: "Follow-cam" }));
  await waitFor(() => expect(player().getAttribute("src")).toMatch(/sample\.mp4$/));
});

it("offers no whole-pitch view on a run without it", async () => {
  serve(["sample.mp4", "team_assignments.json", "summary.json"]); renderWithProviders(<VideoLabPage />);
  await screen.findByRole("region", { name: "Pre-analysis check" });
  expect(screen.queryByRole("group", { name: "Video view" })).not.toBeInTheDocument();
  expect(screen.queryByText("This run uses Veo's own pitch calibration.")).not.toBeInTheDocument();
});

// Owner, 29 Nov 2026: NL vs Boldmere was analysed without the Whole pitch tick, and nothing said so;
// the run just had no toggle, which read as the toggle disappearing.
it("says a Veo run analysed without the whole pitch is follow-cam only, in the run list and above the video", async () => {
  const followSummary = { source_sha256: sha, sampled_frames: 4, person_detections: 8, ball_detections: 0, unique_tracklets: 2, ball_observation_coverage: 0, football_events_confirmed: 0 };
  serve(["sample.mp4", "team_assignments.json", "summary.json", "veo_tags.json"], {}, { sample_id: `veo-${JOB}`, summary: followSummary });
  renderWithProviders(<VideoLabPage />);
  const picker = await screen.findByRole("combobox", { name: "Analysis run" });
  expect(within(picker).getByRole("option", { name: / · follow-cam only · bbbbbbbb · complete$/ })).toBeInTheDocument();
  const results = await screen.findByRole("region", { name: "Analysis results" });
  const note = await within(results).findByText(/^Follow-cam only\./);
  // It says how to get the whole pitch next time.
  expect(note.closest("p")).toHaveTextContent(/Whole pitch \(Veo panorama\)/);
  expect(screen.queryByRole("group", { name: "Video view" })).not.toBeInTheDocument();
});

it("names a whole-pitch run in the run list and adds no follow-cam note", async () => {
  serve(WHOLE, {}, { sample_id: `veo-${JOB}` }); renderWithProviders(<VideoLabPage />);
  const picker = await screen.findByRole("combobox", { name: "Analysis run" });
  expect(within(picker).getByRole("option", { name: / · whole pitch · bbbbbbbb · complete$/ })).toBeInTheDocument();
  await screen.findByRole("group", { name: "Video view" });
  expect(screen.queryByText(/^Follow-cam only\./)).not.toBeInTheDocument();
});
