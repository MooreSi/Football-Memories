import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setHostedPermissions } from "../../api/hostedPermissions";
import AnalysedMatchPage from "../../pages/AnalysedMatchPage";
import { VeoMatchFull } from "../../pages/VeoMatchFullPage";
import { renderWithProviders, stubFetch } from "../../test/render";

// Spec 1600: the library's own match pages show our players' numbers and stats. Synthetic data only.
vi.mock("../../api/hostedFlag", () => ({ HOSTED: true }));
const RECORD = "e".repeat(32), JOB = "a".repeat(32), RUN = "d".repeat(32), BASE = `/_portal/api/analysed-matches/${RECORD}`, LAB = "/_portal/api/video-analytics", H = `${window.location.origin}/helper`;
const record = { id: RECORD, title: "261108 RJ vs Northgate CB", label: "Trial", veo_match_id: "veo-a", created_at: "2026-12-13T22:00:00Z",
  windows: [{ job_id: JOB, offset_s: 600, duration_s: 200, own_kit_index: 0 }], kit_runs: [], mine: true, match: { halves: [[0, 1500]], duration_s: 1500, team: "RJ", team_data: { stats: {}, events: [] } } };
const pass = (id: string, t: number, from: number, to: number) => ({ id, type: "pass", team: "own", time_s: t, end_s: t + 1, track_id: from, to_track_id: to, evidence: "" });
const version = { source_sha256: "f".repeat(64), review_revision: 1, tags: [pass("p1", 20, 12, 13), pass("p2", 50, 12, 13), pass("p3", 80, 12, 19), { ...pass("p4", 90, 19, 12), team: "opponent" }] };
const FIELDS = ["t", "x_m", "y_m", "view_x", "view_y", "score", "lens", "L", "a", "b", "follow_track"];
const person = (id: number, x: number, follow: number) => ({ id, kind: "person", samples: Array.from({ length: 601 }, (_, i) => [i / 3, x, 20, 1, 1, 1, 0, 117, 148, 169, follow]) });
const piece = (id: number, track: number, shirt: number, x: number) => ({ id, w: 0, track, from_s: 0, to_s: 200, a: [x, 20], b: [x, 20], keeper: false, votes: { [shirt]: 18 }, reads: Array.from({ length: 20 }, (_, i) => [i * 10 + 5, shirt, 1]) });
const squad = { version: 1, pitch: { length_m: 60, width_m: 40 }, outfield: 2, links: [], windows: [{ job_id: JOB, offset_s: 600, duration_s: 200, read: true }], pieces: [piece(0, 2, 8, 20), piece(1, 3, 4, 40)] };
const tracks = { version: 1, sample_fps: 3, fields: FIELDS, tracks: [person(2, 20, 12), person(3, 40, 13)] };
const seen = Array.from({ length: 601 }, (_, i) => [12, 13].map((id, k) => ({ track_id: id, time_s: i / 3, team_id: null, role: "player", image_box: [0.2 + k * 0.3, 0.4, 0.25 + k * 0.3, 0.6] }))).flat();
const job = { id: JOB, state: "complete", progress: 1, artifacts: ["sample.mp4", "pitch_tracks.json", "veo_geometry.json", "team_assignments.json"], sample_id: "veo-x", created_at: "2026-12-13T20:00:00Z" };
const L = 68, W = 46.7, geometry = { version: 1, pitch: { length_m: L, width_m: W }, first_frame: 0, frames: 1, fps: 30, follow: { width: 1920, height: 1080, ground: [[1 / L, 0, 0, 0, 1 / W, 0, 0, 0, 1]] }, view: { width: 4096, height: 1128, pitch_lines: [[[0, 0], [1, 1]]] } };
const veo = { id: "veo-a", source: "veo", title: record.title, age_group: "U11", season_label: "2026/27", available: true, duration_s: 1500, halves: [[0, 1500]], moments: [], team_data: { stats: {}, events: [] } };
const routes = ({ access = true, run = true } = {}) => ({
  "/_portal/api/me": { role: access ? "admin" : "user", stage: "full", email: "admin@example.test", labs: { video_lab: access } }, "/_portal/api/analysed-matches": [record],
  [`${BASE}/jobs/${JOB}/library-analytics`]: version, [`${BASE}/media/timeline.json`]: { segments: [{ job_id: JOB, match_from: 600, match_to: 800, run_from: 0, video_from: 0 }] }, [`${BASE}/jobs/${JOB}`]: job, [`${BASE}/samples`]: [],
  [`${BASE}/jobs/${JOB}/files/pitch_tracks.json`]: tracks, [`${BASE}/jobs/${JOB}/files/veo_geometry.json`]: geometry, [`${BASE}/jobs/${JOB}/files/team_assignments.json`]: { image_width: 1920, image_height: 1080, observations: seen },
  [`${BASE}/players`]: run ? { run: RUN, squad: null } : { run: null, squad: null }, ...(run ? { [`${BASE}/players/squad_tracks.json`]: squad } : {}),
  "/api/notes": [], "/api/settings/home-teams": { hudl: null, veo: null }, "/_portal/api/connections": { wording: "", hudl: { confirmed_at: null }, veo: { confirmed_at: "2026-12-01T00:00:00Z" } },
  [`${H}/veo/library`]: [veo], [`${H}/veo/account`]: { configured: true, busy: false, state: "ready", message: "", summary: null, match_id: "veo-a", stream_url: `${H}/veo/stream/tok` } });
const analysed = (options = {}) => { const calls = stubFetch(routes(options)); renderWithProviders(<Routes><Route path="/analysed/:id" element={<AnalysedMatchPage />} /></Routes>, `/analysed/${RECORD}`); return calls; };
const stats = async () => { await userEvent.click(await screen.findByRole("tab", { name: "Player Stats" })); return within(screen.getByRole("region", { name: "Player Stats" })); };
beforeEach(() => setHostedPermissions({ hudl: false, veo: true }));
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

it("lists our players by number, with their minutes and counts, and plays a moment on the page", async () => {
  analysed();
  const panel = await stats(), row = await panel.findByRole("row", { name: /^3 · shirt 8/ });
  expect(within(row).getAllByRole("cell").map(c => c.textContent)).toEqual(["3", "0", "0", "0", "0", "0", "3", "0", "0", "0", "0", "0"]); // spec 1630: goals to chances made before, balls won and saves after
  expect(panel.getByRole("row", { name: /^2 · shirt 4/ })).toBeInTheDocument();
  await userEvent.click(within(row).getByRole("button", { name: "3 · shirt 8, passes: 3, show the moments" }));
  const video = document.querySelector("video")!;
  Object.defineProperty(video, "readyState", { value: 4 });
  await userEvent.click(panel.getByRole("button", { name: "Play 10:50" }));
  expect(video.currentTime).toBe(47); // 650 s of the match, three seconds early, in a video that starts at 600 s
});
it("draws the numbers on the match video, and takes them off with the graphics", async () => {
  analysed();
  // The shirt's own number, by default (owner, 27 Dec 2026); the app's own, 3 and 2, only where somebody chose them.
  expect(await screen.findByRole("img", { name: "Number 8, sure" })).toBeInTheDocument();
  expect(screen.getByRole("img", { name: "Number 4, sure" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Match graphics" }));
  expect(screen.queryByRole("img", { name: /^Number/ })).toBeNull();
});
it("draws the app's own numbers for somebody who chose them", async () => {
  localStorage.setItem("fm-player-numbers-shown", "tags");
  analysed();
  expect(await screen.findByRole("img", { name: "Number 3, sure" })).toBeInTheDocument();
  expect(screen.getByRole("img", { name: "Number 2, sure" })).toBeInTheDocument();
});
/** The same match with no shirt read: the two are told apart only by an album of looks, as a kit the reader cannot read yet is. */
function unread() {
  const bytes: number[] = [], look: Record<number, number[]> = { 2: [6, 0], 3: [-6, 0] };
  const pieces = squad.pieces.map(p => {
    const t = Array.from({ length: 180 }, (_, i) => p.from_s + (i + 1) * (p.to_s - p.from_s) / 182), first = bytes.length / 2;
    t.forEach((_, i) => look[p.track].forEach((v, d) => bytes.push(Math.round((v + Math.sin((i + d) * 12.9898)) * 12) & 255)));
    return { ...p, votes: {}, reads: [], pics: { first, t, clear: "1".repeat(t.length) }, plain: t.filter((_, i) => i % 10 === 5) };
  });
  return { ...squad, pieces, windows: squad.windows.map(w => ({ ...w, read: false })), album: { dims: 2, step: 1 / 12, spread: [18, 18], data: btoa(String.fromCharCode(...bytes)) } };
}
const analysedUnread = () => { stubFetch({ ...routes(), [`${BASE}/players/squad_tracks.json`]: unread() }); renderWithProviders(<Routes><Route path="/analysed/:id" element={<AnalysedMatchPage />} /></Routes>, `/analysed/${RECORD}`); };
it("still draws the app's own numbers for somebody who chose them, where no shirt of ours was read", async () => {
  localStorage.setItem("fm-player-numbers-shown", "tags");
  analysedUnread();
  expect(await screen.findByRole("img", { name: "Number 2, sure" })).toBeInTheDocument();
  expect(screen.getByRole("img", { name: "Number 3, sure" })).toBeInTheDocument();
});
it("draws no number on the match video where no shirt of ours was read, and says why", async () => {
  // Owner decision 045, 30 December 2026: "show none until read". The app's own numbers stood in until then, and at
  // Sutton United shirt 5 ran about with a 2 over it. The test above shows these two are there to be numbered.
  analysedUnread();
  expect(await screen.findByRole("note")).toHaveTextContent("No shirt number has been read in this match yet, so no numbers are shown over our players");
  await new Promise(done => setTimeout(done, 400)); // as long as the numbers take to be drawn in the test above
  expect(screen.queryByRole("img", { name: /^Number/ })).toBeNull();
});
it("names the player beside a moment it is sure of", async () => {
  analysed();
  const moments = screen.findByRole("list", { name: "App analytics moments" });
  expect(await within(await moments).findAllByText("3 · shirt 8")).toHaveLength(3); // three passes
});
it("has the same stats on the match's Veo page, playing that page's video", async () => {
  stubFetch(routes()); renderWithProviders(<VeoMatchFull id="veo-a" />);
  const panel = await stats();
  expect(await panel.findByRole("row", { name: /^3 · shirt 8/ })).toBeInTheDocument();
});
// Spec 1620 (owner, 24 Dec 2026: "Make it available for Lambro to see in his library"): the share is enough.
it("shows the numbers and stats to somebody the match is shared with, and asks for no Video Lab file", async () => {
  const calls = analysed({ access: false }), panel = await stats();
  expect(await panel.findByRole("row", { name: /^3 · shirt 8/ })).toBeInTheDocument();
  expect(await screen.findByRole("img", { name: "Number 8, sure" })).toBeInTheDocument();
  expect(calls.filter(c => c.includes(LAB))).toEqual([]);
});
it("keeps the old panel when the match has no numbered players", async () => {
  analysed({ run: false });
  expect((await stats()).getByText(/does not provide named player stats/)).toBeInTheDocument();
});
