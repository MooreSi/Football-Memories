import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../test/render";
import type { SquadTracks } from "../components/videoLab/squadNumbers";
import PlayerTagsPage from "./PlayerTagsPage";

/* App spec 1720: Player Tags, the cut-down Video Lab for putting a library match's players right. A match shared with
 * the signed-in person (two parts, and the players worked out from them); synthetic files only. */
vi.mock("../api/hostedFlag", () => ({ HOSTED: true }));
const ONE = "a".repeat(32), TWO = "b".repeat(32), RUN = "d".repeat(32), RECORD = "e".repeat(32), HUDL = "c".repeat(32), HUDL_JOB = "9".repeat(32), sha = "f".repeat(64);
const SHARE = "/_portal/api/analysed-matches", BASE = `${SHARE}/${RECORD}`;
const ground = [1 / 60, 0, 0, 0, 1 / 40, 0, 0, 0, 1];
const geometry = { version: 1, pitch: { length_m: 60, width_m: 40 }, first_frame: 0, frames: 6000, fps: 30, follow: { width: 1920, height: 1080, ground: [ground] },
  view: { width: 4096, height: 1128, pitch_lines: [], camera_m: [0, -6, 30], focal: 1300, phi0: -0.05, theta0: 0 } };
const FIELDS = ["t", "x_m", "y_m", "view_x", "view_y", "score", "lens", "L", "a", "b", "follow_track"];
const person = (id: number, x: number, vy: number, follow: number | null) => ({ id, kind: "person", samples: Array.from({ length: 601 }, (_, i) => [i / 3, x / 70, 20, x, vy, 1, 0, 117, 148, 169, follow]) });
/** Track 1 is our keeper, 2 is shirt 8 (person 12 on the follow-cam), 3 is shirt 4, 9 an opponent. */
const tracks = [person(1, 100, 600, null), person(2, 500, 600, 12), person(3, 900, 60, null), person(9, 1500, 600, 19)];
const seen = (t: number) => [{ track_id: 12, time_s: t, team_id: null, role: "unknown", image_box: [0.4, 0.3, 0.45, 0.5], colour_lab: [117, 148, 169] }, { track_id: 19, time_s: t, team_id: null, role: "unknown", image_box: [0.7, 0.3, 0.75, 0.5], colour_lab: [50, 137, 97] }];
const observations = Array.from({ length: 401 }, (_, i) => seen(i / 2)).flat();
const piecesOf = (w: number, carriedTo: number): SquadTracks["pieces"] => [
  { id: w * 3, w, track: 1, from_s: 0, to_s: 200, a: [2, 20], b: [2, 20], keeper: true, votes: {}, reads: [] },
  { id: w * 3 + 1, w, track: 2, from_s: 0, to_s: carriedTo, a: [20, 20], b: [20, 20], keeper: false, votes: { "8": 2.7 }, reads: [[2, 8, 0.9], [5, 8, 0.9], [9, 8, 0.9]] },
  { id: w * 3 + 2, w, track: 3, from_s: 0, to_s: 200, a: [40, 20], b: [40, 20], keeper: false, votes: { "4": 2.7 }, reads: [[1, 4, 0.9], [100, 4, 0.9], [199, 4, 0.9]] },
];
const DOC: SquadTracks = { version: 1, pitch: { length_m: 60, width_m: 40 }, outfield: 2, links: [],
  windows: [{ job_id: ONE, offset_s: 600, duration_s: 200, read: true }, { job_id: TWO, offset_s: 1000, duration_s: 200, read: true }], pieces: [...piecesOf(0, 100), ...piecesOf(1, 200)] };
const PART = ["sample.mp4", "team_assignments.json", "summary.json", "veo_geometry.json", "pitch_tracks.json", "panorama_view.mp4"];
const veo = { id: RECORD, title: "261207 RCW vs Synthetic", label: "Trial", veo_match_id: "veo-a", created_at: "2026-12-13T22:00:00Z", mine: false, shared_by: "The Admin", kit_runs: [],
  windows: [{ job_id: ONE, offset_s: 600, duration_s: 200, own_kit_index: 0 }, { job_id: TWO, offset_s: 1000, duration_s: 200, own_kit_index: 0 }],
  match: { halves: [[600, 1200]], duration_s: 1500, team: "RCW", team_data: { stats: {}, events: [] } } };
const hudl = { ...veo, id: HUDL, title: "261201 RCW vs Hudl Town", windows: [{ job_id: HUDL_JOB, offset_s: 0, duration_s: 200, own_kit_index: 0 }], match: { ...veo.match, provider: "hudl" } };

type Sent = { url: string; method: string; body: Record<string, unknown>; token: string | null };
let sent: Sent[] = [], asked: string[] = [];
function serve({ records = [veo] as unknown[], refuse = 0, players = true, moments = false } = {}) {
  sent = []; asked = [];
  let revision = 7, squad: unknown = null;
  const summary = { source_sha256: sha, sampled_frames: 4, person_detections: 8, ball_detections: 0, unique_tracklets: 2, ball_observation_coverage: 0, football_events_confirmed: 0 };
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input), path = url.split("?")[0], method = init?.method ?? "GET";
    asked.push(url);
    if (path.endsWith("/_portal/api/me")) return Response.json({ csrf_token: "synthetic-csrf", role: "user", stage: "full", email: "lambro@example.test", player_tags: true });
    if (method !== "GET") {
      const body = JSON.parse(init!.body as string) as Record<string, unknown>;
      sent.push({ url: path, method, body, token: new Headers(init!.headers).get("X-CSRF-Token") });
      if (path === "/api/match-player-names") return Response.json({ names: { [body.player as string]: body.name }, used: [body.name] });
      if (path === `${BASE}/player-names`) return Response.json({ names: body.names });
      if (path !== `${BASE}/players/squad`) return new Response("{}", { status: 404 });
      if (refuse) return new Response("{}", { status: refuse });
      revision = (body.revision as number) + 1; squad = body.squad;
      return Response.json({ run: RUN, revision, squad });
    }
    if (path === SHARE) return Response.json(records);
    if (path === "/api/match-player-names") return Response.json({ names: {}, used: [] });
    if (path === "/api/preferences") return Response.json({ primary_player_id: null });
    if (path.endsWith("/player-names")) return Response.json({ names: {} });
    if (path === `${BASE}/player-positions`) return Response.json({ positions: {}, settled: {} });
    if (path.endsWith("/samples")) return Response.json([]);
    if (path === `${BASE}/players/squad`) return Response.json(players ? { run: RUN, revision, squad } : { run: null, revision: 0, squad: null });
    if (path === `${BASE}/players/squad_tracks.json`) return Response.json(DOC);
    if (path === `${BASE}/players`) return Response.json({ run: RUN, squad });
    const id = /\/jobs\/([a-f0-9]{32})/.exec(path)?.[1] ?? "";
    if (id && path.endsWith(id)) return Response.json({ id, state: "complete", progress: 1, match_title: "RCW vs Synthetic", sample_id: id === HUDL_JOB ? `hudl-${id}` : `veo-${id}`, summary, artifacts: id === HUDL_JOB ? ["sample.mp4", "team_assignments.json", "summary.json"] : PART });
    if (moments && path.endsWith("match_moments.json")) return Response.json(momentsOf(id === ONE ? [50] : [40, 140]));
    if (path.endsWith("/review")) return Response.json({ revision: 1, source_sha256: sha, events: [], identities: [], reviewed_intervals: [], review_complete: false, track_labels: [], group_labels: [], rejected_suggestions: [] });
    if (path.endsWith("team_assignments.json")) return Response.json({ image_width: 1920, image_height: 1080, observations });
    if (path.endsWith("veo_geometry.json")) return Response.json(geometry);
    if (path.endsWith("pitch_tracks.json")) return Response.json({ version: 1, sample_fps: 3, fields: FIELDS, tracks });
    return new Response("", { status: 404 });
  }));
  return renderWithProviders(<PlayerTagsPage />);
}
beforeEach(() => {
  localStorage.clear();
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
  vi.spyOn(HTMLMediaElement.prototype, "readyState", "get").mockReturnValue(4);
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const momentsOf = (corners: number[]) => ({ version: 1, label_origin: "synthetic", model_sha256: null, kits_ab: [[148, 169], [137, 97]], own_ref_ab: null,
  moments: corners.map(t => ({ type: "CORNER KICK", side: "own", time_s: t, source_time_s: t, score: 0.95, rule: null, label_origin: "synthetic", confirmed: false })) });

const panel = () => screen.findByRole("region", { name: "Numbered players" });
const film = () => document.querySelector("video")!;
const question = () => screen.findByRole("group", { name: "Who is this?" });
const answerFirst = async () => {
  await userEvent.click(await within(await panel()).findByRole("button", { name: /^Answer/ }));
  await userEvent.click(within(await question()).getByRole("button", { name: "Shirt 8, as tagged" }));
};
const squadPuts = () => sent.filter(s => s.url === `${BASE}/players/squad`);

const bar = () => screen.findByRole("slider", { name: "Match time" }) as Promise<HTMLInputElement>;
/** Lets go of the match bar at a match time. */
const seekTo = async (t: number) => { const s = await bar(); fireEvent.change(s, { target: { value: String(t) } }); fireEvent.pointerUp(s); };

/* Spec 1850 (owner, 27 December 2026): "you shouldn't show Parts … provide the full game". These tests used to pin the
 * part buttons and "2 parts" in the list; the owner has reversed that. */
it("offers only the library's matches, by name and date, with no parts and nothing to analyse, queue or delete", async () => {
  serve({ records: [veo, hudl] });
  const match = await screen.findByLabelText("Match");
  expect(within(match).getAllByRole("option").map(o => o.textContent)).toEqual([expect.stringContaining("RCW vs Synthetic"), expect.stringContaining("RCW vs Hudl Town")]);
  await panel();
  expect(match.textContent).not.toMatch(/Trial|part/i);
  expect(document.body.textContent).not.toMatch(/\bparts?\b/i);
  expect(screen.queryByRole("group", { name: "Parts of the match" })).toBeNull();
  for (const name of [/Delete/, /Analyse/, /Edit pitch/, /Mark pitch/, /Refresh/, /Build match players/, /Read shirt numbers/, /Download/]) expect(screen.queryByRole("button", { name })).toBeNull();
  expect(screen.queryByText(/Download results/)).toBeNull();
  // Nothing of the Video Lab's own is asked for: no run list, no run's labels to write to.
  expect(asked.some(url => url.includes("/video-analytics"))).toBe(false);
  expect(asked.some(url => url.includes("/_admin/"))).toBe(false);
});

it("tells two analyses of one match apart by their label", async () => {
  serve({ records: [veo, { ...veo, id: HUDL, label: "Second" }] });
  const match = await screen.findByLabelText("Match");
  expect(within(match).getAllByRole("option").map(o => o.textContent)).toEqual([expect.stringContaining("Trial"), expect.stringContaining("Second")]);
});

it("moves over the whole match on one bar, half-time included", async () => {
  serve(); await panel();
  const s = await bar();
  expect([s.min, s.max]).toEqual(["600", "1200"]);
  expect(film().controls).toBe(false); // the browser's own bar only knows the film it is on
  await seekTo(650);
  await waitFor(() => expect(film().currentTime).toBe(50));
  expect(film().getAttribute("src")).toContain(ONE);
  await seekTo(1100);
  await waitFor(() => expect(film().getAttribute("src")).toContain(TWO));
  await waitFor(() => expect(film().currentTime).toBe(100));
  await waitFor(async () => expect((await bar()).value).toBe("1100"));
  await seekTo(900); // nothing was filmed for analysis between 800 and 1000
  await waitFor(() => expect(film().currentTime).toBe(0));
  expect(film().getAttribute("src")).toContain(TWO);
});

it("plays on through the match by itself, in the same view and at the same speed", async () => {
  serve(); await panel();
  await userEvent.click(await screen.findByRole("button", { name: "Whole pitch" }));
  await userEvent.click(screen.getByRole("button", { name: "Half speed" }));
  await waitFor(() => expect(film().getAttribute("src")).toContain("panorama_view.mp4"));
  film().currentTime = 190; fireEvent.timeUpdate(film());
  // The next stretch is fetched before it is needed.
  await waitFor(() => expect(asked.some(url => url.includes(`${TWO}/files/pitch_tracks.json`))).toBe(true));
  expect(document.querySelectorAll("video")).toHaveLength(1);
  vi.mocked(HTMLMediaElement.prototype.play).mockClear();
  fireEvent.ended(film());
  await waitFor(() => expect(film().getAttribute("src")).toBe(`${BASE}/jobs/${TWO}/files/panorama_view.mp4`));
  await waitFor(() => expect(HTMLMediaElement.prototype.play).toHaveBeenCalled());
  expect(film().currentTime).toBe(0);
  expect(film().playbackRate).toBe(0.5);
  fireEvent.ended(film()); // full time
  expect(film().getAttribute("src")).toContain(TWO);
});

it("lists the players by the number that shows on the video, and tells the match's time on the map", async () => {
  serve(); await panel();
  const list = await screen.findByRole("region", { name: "Players" });
  const badges = () => within(list).getAllByRole("listitem").map(li => li.querySelector("[aria-hidden]")!.textContent);
  expect(badges()).toEqual(["GK", "4", "8"]);
  await userEvent.click(within(await panel()).getByRole("button", { name: "Tags from 1" }));
  expect(badges()).toEqual(["1", "2", "3"]);
  await seekTo(1100);
  expect(await within(await screen.findByRole("region", { name: "Pitch map" })).findByText(/^18:20/)).toBeInTheDocument();
});

it("waits for a name being typed before it plays on", async () => {
  serve(); await panel();
  const box = await within(await screen.findByRole("region", { name: "Players" })).findByLabelText("Name for 3, shirt 8");
  await userEvent.type(box, "Sam");
  fireEvent.ended(film());
  expect(film().getAttribute("src")).toContain(ONE);
  expect(box).toHaveValue("Sam");
  await userEvent.tab();
  await waitFor(() => expect(film().getAttribute("src")).toContain(TWO));
});

it("counts the pitch analytics over the whole match, whichever moment is showing", async () => {
  serve({ moments: true }); await panel();
  const table = async () => within(await screen.findByRole("table", { name: "Pitch analytics by team" })).getByRole("row", { name: /^Corners/ });
  await waitFor(async () => expect(await table()).toHaveTextContent("Corners30")); // one in the first stretch, two in the second
  expect(screen.getByText(/over the whole match/)).toBeInTheDocument();
  await seekTo(1100);
  await waitFor(() => expect(film().getAttribute("src")).toContain(TWO));
  expect(await table()).toHaveTextContent("Corners30");
});

it("asks about the whole match, one unsure moment after another", async () => {
  serve(); 
  const n = await panel();
  await userEvent.click(await within(n).findByRole("button", { name: /^(Answer|Check)/ }));
  await question();
  for (let i = 0; i < 12 && film().getAttribute("src")!.includes(ONE); i++) await userEvent.click(within(await question()).getByRole("button", { name: "Can't tell" }));
  // Those of the first stretch done with, it goes to the next by itself, and does not come back to the skipped.
  if (within(await panel()).queryByRole("group", { name: "Who is this?" })) expect(film().getAttribute("src")).toContain(TWO);
  expect(within(await panel()).queryByRole("group", { name: "Other parts of the match" })).toBeNull();
  expect((await panel()).textContent).not.toMatch(/\bparts?\b/i);
});

it("plays the match on the follow-cam or the whole pitch, with the numbers on our players and the 2D pitch", async () => {
  serve(); await panel();
  expect(document.querySelectorAll("video")).toHaveLength(1);
  expect(film().getAttribute("src")).toBe(`${BASE}/jobs/${ONE}/files/sample.mp4`);
  film().currentTime = 5; fireEvent.timeUpdate(film());
  expect(await screen.findByLabelText("Number 8, sure")).toBeInTheDocument(); // the shirt's number, by default
  await userEvent.click(screen.getByRole("button", { name: "Whole pitch" }));
  await waitFor(() => expect(film().getAttribute("src")).toBe(`${BASE}/jobs/${ONE}/files/panorama_view.mp4`));
  for (const n of ["GK", 4, 8]) expect(await screen.findByLabelText(`Number ${n}, sure`)).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Pitch map" })).toBeInTheDocument();
  // Later in the match plays in the same player.
  await seekTo(1050);
  await waitFor(() => expect(film().getAttribute("src")).toContain(`${TWO}/files/`));
});

it("saves an answer through the match, never to a run, and says when it is in", async () => {
  serve(); await answerFirst();
  await waitFor(() => expect(squadPuts()).toHaveLength(1), { timeout: 3000 });
  const put = squadPuts()[0];
  expect(put.method).toBe("PUT");
  expect(put.token).toBe("synthetic-csrf");
  expect(put.body.run).toBe(RUN);
  expect(put.body.revision).toBe(7);
  const squad = put.body.squad as { marks: unknown[]; tags: unknown[] };
  expect(squad.marks).toEqual([expect.objectContaining({ job_id: ONE, track: 2, player: "8" })]);
  expect(squad.tags).toEqual(expect.arrayContaining([{ player: "4", tag: 2 }, { player: "8", tag: 3 }]));
  expect(JSON.stringify(put.body)).not.toMatch(/name/i); // numbers only
  expect(await screen.findByText(/Saved\. The match page and Player Stats now use/)).toBeInTheDocument();
  // No other write was made: no run's labels, no library version.
  expect(sent.filter(s => s.url !== `${BASE}/players/squad`)).toEqual([]);
  // The same answers carry into the rest of the match.
  await seekTo(1050);
  await waitFor(() => expect(film().getAttribute("src")).toContain(`${TWO}/files/`));
  expect(await panel()).toHaveTextContent("1 answered");
  await userEvent.click(within(await panel()).getByRole("button", { name: "Undo last answer" }));
  await waitFor(() => expect(squadPuts()).toHaveLength(2), { timeout: 3000 });
  expect(squadPuts()[1].body.revision).toBe(8);
  expect((squadPuts()[1].body.squad as { marks: unknown[] }).marks).toEqual([]);
});

it("says to reload when the numbers were changed somewhere else, and sends nothing more", async () => {
  serve({ refuse: 409 }); await answerFirst();
  expect(await screen.findByText(/changed somewhere else/, {}, { timeout: 3000 })).toBeInTheDocument(); // the save waits a moment for more changes
  expect(screen.queryByText(/Saved\. The match page/)).toBeNull();
  expect(screen.getByRole("status", { name: "Your changes" })).toHaveTextContent("Not saved.");
  expect(squadPuts()).toHaveLength(1);
});

it("names a numbered player when you leave its box, and saves nothing for a box left as it was", async () => {
  serve(); await panel();
  const list = await screen.findByRole("region", { name: "Players" });
  const box = await within(list).findByLabelText("Name for 3, shirt 8"); // a box with suggestions
  await userEvent.click(box); await userEvent.tab();
  expect(sent).toEqual([]);
  await userEvent.type(box, "Sam Example"); await userEvent.tab();
  await waitFor(() => expect(sent).toHaveLength(2));
  expect(sent[0]).toMatchObject({ url: "/api/match-player-names", method: "PUT", body: { match_id: `analysed-${RECORD}`, player: "8", name: "Sam Example" } });
  // Spec 1760 (owner decision 041): the name goes to the match too, whoever typed it. This used to assert that nothing was sent.
  expect(sent[1]).toEqual({ url: `${BASE}/player-names`, method: "PUT", token: "synthetic-csrf", body: { names: { "8": "Sam Example" }, remove: [] } });
  expect(await within(list).findByText("Name saved.")).toBeInTheDocument();
  expect(within(list).getByText("goalkeeper")).toBeInTheDocument();
});

it("slows the video down and steps it five seconds", async () => {
  serve(); await panel();
  film().currentTime = 20; fireEvent.timeUpdate(film());
  await userEvent.click(screen.getByRole("button", { name: "Back 5 seconds" }));
  expect(film().currentTime).toBe(15);
  await userEvent.click(screen.getByRole("button", { name: "Forward 5 seconds" }));
  expect(film().currentTime).toBe(20);
  await userEvent.click(screen.getByRole("button", { name: "Half speed" }));
  expect(film().playbackRate).toBe(0.5);
  expect(screen.getByRole("button", { name: "Half speed" })).toHaveAttribute("aria-pressed", "true");
  await userEvent.click(screen.getByRole("button", { name: "Normal speed" }));
  expect(film().playbackRate).toBe(1);
});

it("works out who the goals and shots went to only when asked", async () => {
  serve(); await panel();
  const library = () => asked.filter(url => url === `${BASE}/players`);
  expect(library()).toHaveLength(0);
  await userEvent.click(screen.getByRole("button", { name: "Goals and shots to check" }));
  await waitFor(() => expect(library()).toHaveLength(1));
  expect(await screen.findByText(/No goals or shots of ours were found in this match/)).toBeInTheDocument();
});

it("works out positions and ratings only when asked (spec 2550)", async () => {
  serve(); await panel();
  const library = () => asked.filter(url => url === `${BASE}/players`), positions = () => asked.filter(url => url === `${BASE}/player-positions`);
  expect(library()).toHaveLength(0);
  expect(positions()).toHaveLength(0);
  await userEvent.click(screen.getByRole("button", { name: "Positions and ratings" }));
  await waitFor(() => expect(library()).toHaveLength(1));
  await waitFor(() => expect(positions()).toHaveLength(1));
});

it("says why a Hudl match has nothing to tag", async () => {
  serve({ records: [hudl] });
  expect(await screen.findByText(/Hudl footage has no whole-pitch view/)).toBeInTheDocument();
  expect(screen.queryByRole("region", { name: "Numbered players" })).toBeNull();
  expect(asked.some(url => url.includes(`${HUDL}/players/squad`))).toBe(false);
});

it("says so when a match's players were never worked out", async () => {
  serve({ players: false });
  expect(await screen.findByText(/players have not been numbered yet/)).toBeInTheDocument();
  expect(screen.queryByRole("region", { name: "Numbered players" })).toBeNull();
});

it("says so when the library has no analysed match", async () => {
  serve({ records: [] });
  expect(await screen.findByText(/no analysed matches in your library/i)).toBeInTheDocument();
  expect(screen.queryByLabelText("Match")).toBeNull();
});
