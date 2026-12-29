import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setHostedPermissions } from "../api/hostedPermissions";
import { stubFetch } from "../test/render";

vi.mock("../api/hostedFlag", () => ({ HOSTED: true }));
vi.mock("../lib/reelCards", async (original) => ({
  ...(await original<typeof import("../lib/reelCards")>()),
  recordCard: vi.fn(async () => new Blob(["webm"], { type: "video/webm" })),
  loadCrest: vi.fn(async () => null),
}));
import { recordCard } from "../lib/reelCards";
import { OpponentsPage } from "./OpponentsPage";
import { ReelStudioPage } from "./ReelStudioPage";

/* Spec 1850 (owner request 27 December 2026): a Veo match the app analysed in the Reel Studio (its own moments, and a
 * named player's), and on the Stats page. Synthetic data only. */
const H = `${window.location.origin}/helper`, RECORD = "e".repeat(32), JOB = "a".repeat(32), RUN = "d".repeat(32), BASE = `/_portal/api/analysed-matches/${RECORD}`;
const record = { id: RECORD, title: "261108 RCW vs Northgate CB", label: "Trial", veo_match_id: "veo-a", created_at: "2026-12-13T22:00:00Z",
  windows: [{ job_id: JOB, offset_s: 600, duration_s: 200, own_kit_index: 0 }], kit_runs: [], mine: true, match: { halves: [[0, 1500]], duration_s: 1500, team: "RCW", team_data: { stats: {}, events: [] } } };
const tag = (id: string, type: string, t: number, more: object = {}) => ({ id, type, team: "own", time_s: t, end_s: t, track_id: 12, evidence: "", ...more });
const version = { source_sha256: "f".repeat(64), review_revision: 1, tags: [tag("p1", "pass", 20, { end_s: 21, to_track_id: 13 }), tag("c1", "corner", 60), tag("s1", "shot", 100), tag("c2", "corner", 150, { team: "opponent" })] };
const FIELDS = ["t", "x_m", "y_m", "view_x", "view_y", "score", "lens", "L", "a", "b", "follow_track"];
const person = (id: number, x: number, follow: number) => ({ id, kind: "person", samples: Array.from({ length: 601 }, (_, i) => [i / 3, x, 20, 1, 1, 1, 0, 117, 148, 169, follow]) });
const piece = (id: number, track: number, shirt: number, x: number) => ({ id, w: 0, track, from_s: 0, to_s: 200, a: [x, 20], b: [x, 20], keeper: false, votes: { [shirt]: 18 }, reads: Array.from({ length: 20 }, (_, i) => [i * 10 + 5, shirt, 0.9]) });
const squad = { version: 1, pitch: { length_m: 60, width_m: 40 }, outfield: 2, links: [], windows: [{ job_id: JOB, offset_s: 600, duration_s: 200, read: true }], pieces: [piece(0, 2, 8, 20), piece(1, 3, 4, 40)] };
const tracks = { version: 1, sample_fps: 3, fields: FIELDS, tracks: [person(2, 20, 12), person(3, 40, 13)] };
const veoMatch = { id: "veo-a", source: "veo", title: record.title, age_group: "Unclassified", season_label: "2026/27", available: true, score: { ours: 2, theirs: 0 },
  moments: [{ id: "h1", category: "GOAL", time_s: 700, duration_s: 20 }], team_data: null };
const idle = { configured: true, state: "ready", busy: false, message: "", summary: null };
beforeEach(() => { setHostedPermissions({ hudl: false, veo: true }); vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); sessionStorage.clear(); localStorage.clear(); });

type Served = { veo?: unknown[]; names?: Record<string, string>; hudl?: unknown[] };
function show({ veo = [veoMatch], names = {}, hudl = [] }: Served = {}, at: { pathname: string; state?: unknown } = { pathname: "/clips/reel/new" }) {
  stubFetch({ [`${H}/veo/library`]: veo, [`${H}/veo/account`]: idle, [`${H}/veo/action`]: { accepted: true }, [`${H}/library`]: hudl, [`${H}/account`]: { state: "ready", busy: false, configured: true },
    "/_portal/api/analysed-matches": [record], [`${BASE}/jobs/${JOB}/library-analytics`]: version, [`${BASE}/media/timeline.json`]: { segments: [{ job_id: JOB, match_from: 600, match_to: 800, run_from: 0, video_from: 0 }] },
    [`${BASE}/jobs/${JOB}/files/pitch_tracks.json`]: tracks, [`${BASE}/players`]: { run: RUN, squad: null }, [`${BASE}/players/squad_tracks.json`]: squad,
    "/api/match-player-names": { names, used: Object.values(names) }, "/api/settings/home-teams": { hudl: null, veo: null }, "/api/notes": [], "/_portal/api/connections": { wording: "", hudl: { confirmed_at: null }, veo: { confirmed_at: "2026-12-01T00:00:00Z" } }, "/api/scores": {}, "/api/goals": {}, "/api/players": [],
    "/api/preferences": { primary_player_id: "p1" }, "/api/players/p1": { id: "p1", display_name: "Sam Example" }, "/api/matches": { total: 0, page: 1, page_size: 1, items: [] } });
  const base = vi.mocked(fetch).getMockImplementation()!;
  vi.mocked(fetch).mockImplementation(async (input, init) => String(input) === `${H}/veo/reel/cards` ? Response.json({ card_id: "card-1-xxxxxxxxxxxxxx" }) : base(input, init));
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={[at]}>
    <Routes><Route path="/clips/reel/new" element={<ReelStudioPage />} /><Route path="/opponents" element={<OpponentsPage />} /></Routes></MemoryRouter></QueryClientProvider>);
}
async function sent() {
  await userEvent.click(await screen.findByRole("button", { name: /Make highlight reel/ }));
  const post = () => vi.mocked(fetch).mock.calls.find(([u, init]) => String(u) === `${H}/veo/action` && init?.method === "POST");
  await waitFor(() => expect(post()).toBeTruthy());
  return JSON.parse(String(post()![1]!.body));
}

it("offers the match as the app analysed it beside its Veo one, and cuts its moments from the Veo video", async () => {
  show();
  const box = await screen.findByRole("group", { name: "Matches" });
  await userEvent.click(await within(box).findByRole("checkbox", { name: /Northgate CB, app analytics/ }));
  expect(within(box).getAllByRole("checkbox")).toHaveLength(2);
  await userEvent.click(within(screen.getByRole("group", { name: "Moments" })).getByRole("button", { name: /RCW CORNER/ }));
  await userEvent.click(screen.getByRole("button", { name: /Style the reel/ }));
  expect(await screen.findByText(/1 moments? from 1 match/)).toBeInTheDocument();
  const body = await sent();
  expect(body).toMatchObject({ action: "reel", match_id: "veo-a", moment_ids: [] });
  // The corner is 60 s into a part that starts at 600 s: from just before it is taken.
  expect(body.clips).toEqual([{ id: "aaaaaaaa-c1", category: "RCW CORNER", time_s: 657, duration_s: 7 }]);
  expect(vi.mocked(recordCard).mock.calls.map(c => c[0]).find(c => c.kind === "match")).toMatchObject({ home: "Racing Club Warwick", away: "Northgate CB" });
});

// Spec 2100 (owner request 29 December 2026): games from a drop-down, then their moments, players, or both.
const matchMenu = async () => within(await screen.findByRole("group", { name: "Matches" })).getByText("Choose matches").closest("details")!;
it("picks Veo matches from a drop-down that stays open for several and closes when done", async () => {
  show();
  const menu = await matchMenu();
  expect(menu.open).toBe(false);
  await userEvent.click(within(menu).getByText("Choose matches"));
  expect(menu.open).toBe(true);
  await userEvent.click(within(menu).getByRole("checkbox", { name: /^RCW vs Northgate CB 8/ }));
  expect(menu.open).toBe(true);
  await userEvent.click(within(menu).getByRole("checkbox", { name: /app analytics/ }));
  expect(menu.querySelector("summary")).toHaveTextContent("2 matches");
  await userEvent.click(within(menu).getByRole("button", { name: "Done" }));
  expect(menu.open).toBe(false);
  await userEvent.click(screen.getByRole("button", { name: "Remove RCW vs Northgate CB, app analytics" }));
  expect(menu.querySelector("summary")).toHaveTextContent("RCW vs Northgate CB, 8 November 2026");
  await userEvent.click(menu.querySelector("summary")!);
  await userEvent.keyboard("{Escape}");
  expect(menu.open).toBe(false);
  await userEvent.click(menu.querySelector("summary")!);
  await userEvent.click(screen.getByText("Review"));
  expect(menu.open).toBe(false);
});

it("lists the players of a picked Veo match, by name or shirt, and cuts what one of them did", async () => {
  show({ names: { "8": "Alex Sample" } });
  const players = await screen.findByRole("group", { name: "Players" });
  expect(within(players).getByText(/Choose a match first/)).toBeInTheDocument();
  const box = screen.getByRole("group", { name: "Matches" });
  await userEvent.click(await within(box).findByRole("checkbox", { name: /^RCW vs Northgate CB 8/ })); // the plain Veo one
  await userEvent.click(await within(players).findByRole("button", { name: /^Alex Sample/ }));
  expect(within(players).queryByRole("button", { name: /^Shirt 8/ })).toBeNull();
  await userEvent.click(within(screen.getByRole("group", { name: "Moments" })).getByRole("button", { name: /^Passes 1|^Passes1/ }));
  expect(screen.getByText("Alex Sample: passes, 1 match")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: /Style the reel/ }));
  const body = await sent();
  expect(body).toMatchObject({ action: "reel", match_id: "veo-a", moment_ids: [], name: "Alex Sample: passes, 1 match" });
  expect(body.clips).toMatchObject([{ id: "aaaaaaaa-p1", time_s: 617, duration_s: 8 }]);
});

it("lists a shirt nobody has named by its number", async () => {
  show();
  await userEvent.click(await within(await screen.findByRole("group", { name: "Matches" })).findByRole("checkbox", { name: /app analytics/ }));
  expect(await within(screen.getByRole("group", { name: "Players" })).findByRole("button", { name: /^Shirt 8/ })).toBeInTheDocument();
});

it("takes none of a match's moments and then the ones ticked, or all of them again", async () => {
  show();
  await userEvent.click(await within(await screen.findByRole("group", { name: "Matches" })).findByRole("checkbox", { name: /app analytics/ }));
  const review = within(screen.getByRole("region", { name: "Moments in this reel" })), boxes = () => review.getAllByRole("checkbox") as HTMLInputElement[];
  await userEvent.click(review.getByRole("button", { name: /^None of/ }));
  expect(boxes().some((b) => b.checked)).toBe(false);
  expect(screen.getByRole("button", { name: /Style the reel/ })).toBeDisabled();
  await userEvent.click(boxes()[0]);
  expect(screen.getByRole("status", { name: "Reel summary" })).toHaveTextContent(/^1 moment/);
  await userEvent.click(review.getByRole("button", { name: /^All of/ }));
  expect(boxes().every((b) => b.checked)).toBe(true);
});

it("makes a player reel from one game picked by name", async () => {
  show({ names: { "8": "sam example" } });
  const reel = within(await screen.findByRole("region", { name: "Player reel" }));
  await reel.findByText(/from the last game .* played/i);
  await userEvent.selectOptions(reel.getByRole("combobox", { name: "Games" }), "RCW vs Northgate CB, 8 November 2026");
  await userEvent.selectOptions(reel.getByRole("combobox", { name: "Moment" }), "passes");
  expect(reel.getByText(/1 passe? from RCW vs Northgate CB, 8 November 2026/i)).toBeInTheDocument();
  await userEvent.click(reel.getByRole("button", { name: /Open in Reel Studio/ }));
  expect((await sent()).name).toBe("sam example: passes, RCW vs Northgate CB, 8 November 2026");
});

it("leaves out an analysed match whose Veo video is not in the library", async () => {
  show({ veo: [{ ...veoMatch, id: "veo-other", title: "261101 RCW vs Southgate" }] });
  const box = await screen.findByRole("group", { name: "Matches" });
  await within(box).findByRole("checkbox", { name: /Southgate/ });
  await waitFor(() => expect(vi.mocked(fetch).mock.calls.some(([u]) => String(u).endsWith("timeline.json"))).toBe(true));
  expect(within(box).queryByRole("checkbox", { name: /app analytics/ })).toBeNull();
});

it("makes a player reel from a Veo match that names the player", async () => {
  show({ names: { "8": "sam example" } });
  const reel = within(await screen.findByRole("region", { name: "Player reel" }));
  expect(await reel.findByText(/from the last game .* played/i)).toBeInTheDocument();
  await userEvent.selectOptions(reel.getByRole("combobox", { name: "Moment" }), "passes");
  expect(reel.getByText(/1 passe? from the last game/i)).toBeInTheDocument();
  await userEvent.click(reel.getByRole("button", { name: /Open in Reel Studio/ }));
  expect(await screen.findByText(/1 moments? from 1 match/)).toBeInTheDocument();
  const body = await sent();
  expect(body.clips).toMatchObject([{ id: "aaaaaaaa-p1", time_s: 617, duration_s: 8 }]);
  expect(body.name).toBe("sam example: passes, last 5 games");
});

it("says how to name a player nobody has named in a Veo match", async () => {
  show();
  const reel = within(await screen.findByRole("region", { name: "Player reel" }));
  expect(await reel.findByText(/Sam Example is not named in a Veo match the app has analysed yet/)).toBeInTheDocument();
  expect(reel.getByRole("link", { name: "Player Stats" })).toHaveAttribute("href", `/analysed/analysed-${RECORD}`);
});

it("shows an analysed game's full stats on the Stats page, territory and all", async () => {
  show({}, { pathname: "/opponents" });
  await userEvent.click(await screen.findByText("Northgate CB", { selector: "span" }));
  await userEvent.click(screen.getByRole("button", { name: /261108 RCW vs Northgate CB/ }));
  const stats = await screen.findByRole("group", { name: "Key match stats" });
  expect(within(stats).getByRole("img", { name: /^Corners: .* 1, Northgate CB 1$/ })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Play 261108/ })).toHaveAttribute("href", `/analysed/analysed-${RECORD}`);
});
