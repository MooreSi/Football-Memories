import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../test/render";
import VideoLabPage from "../../pages/VideoLabPage";
import type { SquadTracks } from "./squadNumbers";

/* App spec 1470, revision 2: the numbered players on the Lab's one player. Two parts of a match and the
 * match players run made from them (a copy of the first part); synthetic files only. */
const ONE = "a".repeat(32), TWO = "b".repeat(32), RUN = "d".repeat(32), sha = "f".repeat(64);
const ground = [1 / 60, 0, 0, 0, 1 / 40, 0, 0, 0, 1];
const geometry = { version: 1, pitch: { length_m: 60, width_m: 40 }, first_frame: 0, frames: 6000, fps: 30, follow: { width: 1920, height: 1080, ground: [ground] },
  view: { width: 4096, height: 1128, pitch_lines: [], camera_m: [0, -6, 30], focal: 1300, phi0: -0.05, theta0: 0 } };
const FIELDS = ["t", "x_m", "y_m", "view_x", "view_y", "score", "lens", "L", "a", "b", "follow_track"];
const person = (id: number, x: number, vy: number, follow: number | null, until = 601) => ({ id, kind: "person", samples: Array.from({ length: until }, (_, i) => [i / 3, x / 70, 20, x, vy, 1, 0, 117, 148, 169, follow]) });
/** Track 1 is our keeper, 2 is shirt 8, 3 is shirt 4 (far away), 9 an opponent. On the follow-cam 2 is person 12 and 9 is person 19. */
let tracks = [person(1, 100, 600, null), person(2, 500, 600, 12), person(3, 900, 60, null), person(9, 1500, 600, 19)];
const seen = (t: number) => [{ track_id: 12, time_s: t, team_id: null, role: "unknown", image_box: [0.4, 0.3, 0.45, 0.5], colour_lab: [117, 148, 169] }, { track_id: 19, time_s: t, team_id: null, role: "unknown", image_box: [0.7, 0.3, 0.75, 0.5], colour_lab: [50, 137, 97] }];
const observations = Array.from({ length: 401 }, (_, i) => seen(i / 2)).flat();
/** In each part the keeper, 8 (read for ten seconds, then carried) and 4 (read throughout). */
const piecesOf = (w: number, carriedTo: number): SquadTracks["pieces"] => [
  { id: w * 3, w, track: 1, from_s: 0, to_s: 200, a: [2, 20], b: [2, 20], keeper: true, votes: {}, reads: [] },
  { id: w * 3 + 1, w, track: 2, from_s: 0, to_s: carriedTo, a: [20, 20], b: [20, 20], keeper: false, votes: { "8": 2.7 }, reads: [[2, 8, 0.9], [5, 8, 0.9], [9, 8, 0.9]] },
  { id: w * 3 + 2, w, track: 3, from_s: 0, to_s: 200, a: [40, 20], b: [40, 20], keeper: false, votes: { "4": 2.7 }, reads: [[1, 4, 0.9], [100, 4, 0.9], [199, 4, 0.9]] },
];
const DOC: SquadTracks = { version: 1, pitch: { length_m: 60, width_m: 40 }, outfield: 2, links: [],
  windows: [{ job_id: ONE, offset_s: 600, duration_s: 200, read: true }, { job_id: TWO, offset_s: 1000, duration_s: 200, read: true }], pieces: [...piecesOf(0, 100), ...piecesOf(1, 200)] };
const PART = ["sample.mp4", "team_assignments.json", "summary.json", "veo_geometry.json", "pitch_tracks.json", "panorama_view.mp4"];

type Saved = { squad?: { marks: { job_id: string; track: number; player: string | null }[]; tags: { player: string; tag: number }[] }; track_labels: unknown[]; revision: number };
let puts: { id: string; body: Saved }[] = [], doc: SquadTracks = DOC;
const played = vi.fn(), paused = vi.fn();
function serve(open: string, { withRun = true, mode = "match-identities" } = {}) {
  puts = [];
  const reviews = new Map<string, unknown>();
  const job = (id: string) => ({ id, state: "complete", progress: 1, match_title: "RCW vs Synthetic", created_at: id === RUN ? "2026-12-23T09:00:00Z" : "2026-12-14T09:00:00Z", ...(id === RUN ? { mode } : {}),
    summary: { source_sha256: sha, sampled_frames: 4, person_detections: 8, ball_detections: 0, unique_tracklets: 2, ball_observation_coverage: 0, football_events_confirmed: 0 }, artifacts: id === RUN ? [...PART, "squad_tracks.json"] : PART });
  const jobs = [open, ...[RUN, ONE, TWO].filter(id => id !== open)].filter(id => withRun || id !== RUN).map(job);
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith("/_portal/api/me")) return Response.json({ csrf_token: "synthetic-csrf" });
    const id = /\/jobs\/([a-f0-9]{32})/.exec(url)?.[1] ?? "";
    if (init?.method === "PUT") { const body = JSON.parse(init.body as string) as Saved; puts.push({ id, body }); const next = { ...body, revision: body.revision + 1 }; reviews.set(id, next); return Response.json(next); }
    if (url.endsWith("/samples")) return Response.json([]);
    if (url.endsWith("/jobs")) return Response.json(jobs);
    if (id && url.endsWith(id)) return Response.json(job(id));
    if (url.endsWith("/review")) return Response.json(reviews.get(id) ?? { revision: 1, source_sha256: sha, events: [], identities: [], reviewed_intervals: [], review_complete: false, track_labels: [], group_labels: [], rejected_suggestions: [] });
    if (url.endsWith("team_assignments.json")) return Response.json({ image_width: 1920, image_height: 1080, observations });
    if (url.endsWith("veo_geometry.json")) return Response.json(geometry);
    if (url.endsWith("pitch_tracks.json")) return Response.json({ version: 1, sample_fps: 3, fields: FIELDS, tracks });
    if (url.endsWith("squad_tracks.json")) return Response.json(doc);
    return new Response("", { status: 404 });
  }));
  return renderWithProviders(<VideoLabPage />);
}
beforeEach(() => {
  localStorage.clear(); played.mockReset(); paused.mockReset(); doc = DOC;
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (this: HTMLMediaElement) { played(this.currentTime); return Promise.resolve(); });
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => { paused(); });
  vi.spyOn(HTMLMediaElement.prototype, "readyState", "get").mockReturnValue(4);
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const panel = () => screen.findByRole("region", { name: "Numbered players" });
const film = () => document.querySelector("video")!;
const start = async () => userEvent.click(await within(await panel()).findByRole("button", { name: /^Answer/ }));
const asked = () => screen.findByRole("group", { name: "Who is this?" });
const at = (t: number) => { film().currentTime = t; fireEvent.timeUpdate(film()); };

it("puts the tags on the main player, on both views of a part, with no second video", async () => {
  serve(ONE); await panel();
  expect(document.querySelectorAll("video")).toHaveLength(1);
  expect(film().getAttribute("src")).toContain(`${ONE}/files/sample.mp4`);
  at(5);
  expect(await screen.findByLabelText("Number 8, sure")).toBeInTheDocument(); // shirt 8, the only one of ours on the follow-cam
  expect(screen.queryByLabelText("Number GK, sure")).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Whole pitch" }));
  for (const n of ["GK", 4, 8]) expect(await screen.findByLabelText(`Number ${n}, sure`)).toBeInTheDocument();
  expect(document.querySelectorAll("video")).toHaveLength(1);
  at(60);
  expect(await screen.findByLabelText("Number 8, not sure")).toBeInTheDocument();
});

it("leaves the player where it is until you choose to answer", async () => {
  serve(ONE); await panel();
  await screen.findByLabelText("Number 8, sure");
  expect(screen.queryByRole("group", { name: "Who is this?" })).toBeNull();
  expect(film().currentTime).toBe(0);
});

it("asks this part's questions on the main player and saves the answer to the match players run", async () => {
  serve(ONE); await start();
  const ask = await asked();
  expect(ask).toHaveTextContent("1:21"); // unsure for this long in the first part, though the second has a longer one
  await waitFor(() => expect(film().getAttribute("src")).toContain(`${ONE}/files/panorama_view.mp4`));
  await waitFor(() => expect(film().currentTime).toBeGreaterThan(90));
  expect(film().controls).toBe(false); // close up: the browser's own bar would be off the picture
  await userEvent.click(screen.getByRole("button", { name: "Show whole pitch" }));
  expect(film().controls).toBe(true);
  await userEvent.click(within(ask).getByRole("button", { name: "3 (shirt 8), as tagged" }));
  await waitFor(() => expect(puts).toHaveLength(1), { timeout: 3000 });
  expect(puts[0].id).toBe(RUN);
  expect(puts[0].body.squad!.marks).toEqual([expect.objectContaining({ job_id: ONE, track: 2, player: "8" })]);
  expect(puts[0].body.squad!.tags).toEqual(expect.arrayContaining([{ player: "4", tag: 2 }, { player: "8", tag: 3 }]));
  expect(screen.queryByRole("group", { name: "Who is this?" })).toBeNull();
  expect(await panel()).toHaveTextContent("Nothing left to ask in this part");
  await userEvent.click(screen.getByRole("button", { name: "Undo last answer" }));
  expect(await asked()).toBeInTheDocument();
});

it("rings the one asked about on the follow-cam too, for a closer look", async () => {
  serve(ONE); await start(); await asked();
  await waitFor(() => expect(film().currentTime).toBeGreaterThan(90));
  expect(screen.getByLabelText("The player asked about")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Follow-cam" }));
  await waitFor(() => expect(film().getAttribute("src")).toContain("sample.mp4"));
  expect(await screen.findByLabelText("The player asked about")).toBeInTheDocument();
  await userEvent.click(within(await asked()).getByRole("button", { name: "Close up" })); // back to the enlarged whole pitch
  await waitFor(() => expect(film().getAttribute("src")).toContain("panorama_view.mp4"));
  expect(film().controls).toBe(false);
});

it("opens another part in the same player, at its question", async () => {
  const scrolled = vi.fn(); Element.prototype.scrollIntoView = scrolled;
  serve(ONE);
  await userEvent.click(await within(await panel()).findByRole("button", { name: /^16:40.*1 unsure/ }));
  await waitFor(() => expect(film()?.getAttribute("src")).toContain(`${TWO}/files/panorama_view.mp4`));
  expect(await asked()).toHaveTextContent("3:01");
  await waitFor(() => expect(film().currentTime).toBeGreaterThan(190));
  expect(document.querySelectorAll("video")).toHaveLength(1);
  expect(scrolled).toHaveBeenCalledTimes(1); // the page is rebuilt for the part: the player is brought back into sight
});

it("plays the moment and stops at it", async () => {
  serve(ONE); await start(); await asked();
  await waitFor(() => expect(film().currentTime).toBeGreaterThan(90));
  const moment = film().currentTime;
  await userEvent.click(screen.getByRole("button", { name: "Play the moment" }));
  expect(played).toHaveBeenLastCalledWith(expect.closeTo(moment - 4, 0));
  paused.mockClear(); at(moment - 1); expect(paused).not.toHaveBeenCalled();
  at(moment + 0.2); await waitFor(() => expect(paused).toHaveBeenCalled());
  expect(film().currentTime).toBeCloseTo(moment, 1);
});

it("waits where the person is tracked, when the tracker missed them at the moment asked about", async () => {
  const whole = tracks; tracks = [whole[0], person(2, 500, 600, 12, 271), ...whole.slice(2)]; // to 90 s
  serve(ONE); await start(); await asked();
  await waitFor(() => expect(film().currentTime).toBeCloseTo(90, 1));
  tracks = whole;
});

it("says who one of ours is tagged as when you click them, beside the usual selection; not for an opponent", async () => {
  serve(ONE); await panel(); await screen.findByLabelText("Number 8, sure");
  fireEvent.click(screen.getByRole("button", { name: /^Person 19:/ }));
  expect(screen.queryByRole("group", { name: "Who is this?" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /^Person 12:/ }));
  expect(await asked()).toHaveTextContent("Tagged 3 (shirt 8)");
  expect(screen.getByRole("button", { name: "Our player" })).toBeInTheDocument(); // the Lab's own labels, as before
  await userEvent.click(within(await asked()).getByRole("button", { name: "Not one of ours" }));
  await waitFor(() => expect(puts).toHaveLength(1), { timeout: 3000 });
  expect(puts[0].body.squad!.marks).toEqual([expect.objectContaining({ track: 2, player: null })]);
});

it("lets you add somebody whose number was never read", async () => {
  serve(ONE); await start();
  await userEvent.click(within(await asked()).getByRole("button", { name: "Another player of ours" }));
  await waitFor(() => expect(puts).toHaveLength(1), { timeout: 3000 });
  expect(puts[0].body.squad!.marks[0].player).toBe("x1");
});

it("does not offer somebody who is certainly elsewhere at that moment", async () => {
  serve(ONE); await start();
  expect(within(await asked()).queryByRole("button", { name: /shirt 4/ })).toBeNull();
});

it("shows shirt numbers, the app's own numbers instead, or nothing on the video", async () => {
  // Owner, 27 Dec 2026: "read shirt numbers by default and default when playing in video lab and player tags".
  serve(ONE); const p = await panel(); await screen.findByLabelText("Number 8, sure");
  expect(within(p).getByRole("button", { name: "Shirt numbers" })).toHaveAttribute("aria-pressed", "true");
  await userEvent.click(within(p).getByRole("button", { name: "Tags from 1" }));
  expect(await screen.findByLabelText("Number 3, sure")).toBeInTheDocument();
  await userEvent.click(within(p).getByRole("button", { name: "Shirt numbers" }));
  expect(await screen.findByLabelText("Number 8, sure")).toBeInTheDocument();
  await userEvent.click(within(p).getByRole("button", { name: "Off" }));
  await waitFor(() => expect(screen.queryByLabelText(/^Number \w+, /)).toBeNull());
});

it("on the match players run says it is a copy of the first part, and keeps one review between the two", async () => {
  serve(RUN); const p = await panel(); await screen.findByLabelText("Number 8, sure");
  expect(p).toHaveTextContent("a copy of the match's first part");
  await start();
  await userEvent.click(within(await asked()).getByRole("button", { name: "3 (shirt 8), as tagged" }));
  // Opened before the save was due: the part must still have the answer.
  await userEvent.click(screen.getByRole("button", { name: "Open the first part" }));
  await waitFor(() => expect(film()?.getAttribute("src")).toContain(ONE));
  expect(await panel()).toHaveTextContent("1 answered");
  expect(puts.map(x => x.id)).toEqual([RUN]);
});

it("is not there on a run no match players run covers", async () => {
  serve(ONE, { withRun: false });
  await screen.findByRole("region", { name: "Pitch map" });
  expect(screen.queryByRole("region", { name: "Numbered players" })).toBeNull();
});

it("says so when the numbers could not be read for this kit", async () => {
  doc = { ...DOC, windows: DOC.windows.map(w => ({ ...w, read: false })), pieces: DOC.pieces.map(p => ({ ...p, votes: {}, reads: [] })) };
  serve(ONE);
  expect(await screen.findByText(/could not be read/)).toBeInTheDocument();
});

/** The same match with no shirt number read: three players told apart only by an album of looks (spec 1500). */
function unread(): SquadTracks {
  const bytes: number[] = [], look: Record<number, number[]> = { 2: [6, 0], 3: [-6, 0] };
  const pieces = DOC.pieces.map(p => {
    if (p.keeper) return p;
    const t = Array.from({ length: 180 }, (_, i) => p.from_s + (i + 1) * (p.to_s - p.from_s) / 182), first = bytes.length / 2;
    t.forEach((_, i) => look[p.track].forEach((v, d) => bytes.push(Math.round((v + Math.sin((i + d) * 12.9898)) * 12) & 255)));
    return { ...p, votes: {}, reads: [], pics: { first, t, clear: "1".repeat(t.length) }, plain: t.filter((_, i) => i % 10 === 5) };
  });
  return { ...DOC, pieces, windows: DOC.windows.map(w => ({ ...w, read: false })), album: { dims: 2, step: 1 / 12, spread: [18, 18], data: btoa(String.fromCharCode(...bytes)) } };
}

it("numbers our players by itself when no shirt number can be read, and asks nothing", async () => {
  // Spec 1550, at the owner's request: they do not know who is who, and need not. Until then this asked.
  doc = unread(); serve(ONE);
  const box = await panel();
  expect(box).toHaveTextContent("Nothing needs answering");
  expect(within(box).queryByRole("button", { name: /Show the app who is who|^Answer/ })).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Whole pitch" })); at(5);
  // Owner, 30 December 2026 (decision 045): "show none until read". Until then the app's own numbers stood in here, in
  // the badge a shirt number has. Now nothing is drawn, the panel says why, and the app's own numbers are a choice.
  await screen.findByRole("img", { name: /^Whole pitch: [1-9]\d* people$/ }); // the players are drawn, with no number
  expect(screen.queryByLabelText(/^Number \d/)).toBeNull();
  expect(within(box).getByRole("note")).toHaveTextContent("No shirt number of ours has been read in this match yet, so no numbers are shown on the video");
  expect(within(box).getByRole("button", { name: "Shirt numbers" })).toBeDisabled();
  expect(within(box).getByRole("button", { name: "Tags from 1" })).toHaveAttribute("aria-pressed", "false");
  await userEvent.click(within(box).getByRole("button", { name: "Tags from 1" }));
  for (const n of [1, 2, 3]) expect(await screen.findByLabelText(`Number ${n}, sure`)).toBeInTheDocument();
  expect(within(box).queryByRole("note")).toBeNull();
  await userEvent.click(within(box).getByText("When each player was on the pitch"));
  expect(within(box).getByRole("cell", { name: "2 (shirt not read)" })).toBeInTheDocument();
});

it("takes a typed shirt number for a player you click, and uses it for them everywhere", async () => {
  doc = unread(); serve(ONE); await panel();
  // Decision 045: no number is drawn in a match with no shirt read, and a click still says who somebody is.
  fireEvent.click(await screen.findByRole("button", { name: /^Person 12:/ }));
  expect(screen.queryByLabelText(/^Number \d/)).toBeNull();
  const ask = await asked(), before = /Tagged (\d) /.exec(ask.textContent!)![1], set = within(ask).getByRole("button", { name: "Set number" }), typed = () => screen.getByLabelText("Their shirt number");
  expect(set).toBeDisabled();
  await userEvent.type(typed(), "0"); expect(set).toBeDisabled();
  await userEvent.clear(typed()); await userEvent.type(typed(), "14"); await userEvent.click(set);
  await waitFor(() => expect(puts).toHaveLength(1), { timeout: 3000 });
  expect(puts[0].body.squad!.marks).toEqual([expect.objectContaining({ job_id: ONE, player: "14" })]);
  await userEvent.click(within(await panel()).getByText("When each player was on the pitch"));
  expect(within(await panel()).getByRole("cell", { name: `${before} (shirt 14)` })).toBeInTheDocument();
  expect(within(await panel()).getAllByRole("cell", { name: /shirt not read/ })).toHaveLength(1);
  expect(await screen.findByLabelText("Number 14, sure")).toBeInTheDocument(); // one shirt known: shirt numbers are shown
});

it("says to build match players again when the run is too old for the app to number players itself", async () => {
  doc = { ...DOC, windows: DOC.windows.map(w => ({ ...w, read: false })) }; serve(ONE);
  expect(await panel()).toHaveTextContent("Build match players again and the app will number our players by itself");
});

it("lets you say it is our goalkeeper", async () => {
  serve(ONE); await start();
  await userEvent.click(within(await asked()).getByRole("button", { name: "1 (goalkeeper)" }));
  await waitFor(() => expect(puts).toHaveLength(1), { timeout: 3000 });
  expect(puts[0].body.squad!.marks[0].player).toBe("gk");
  expect(await screen.findByText(/1 answered/)).toBeInTheDocument();
});
