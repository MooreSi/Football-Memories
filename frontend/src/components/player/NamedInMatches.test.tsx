import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { stubFetch } from "../../test/render";
import { NamedInMatches } from "./NamedInMatches";

// Spec 1680: My Player picks up the player you name in an analysed match's Player Stats. Synthetic data only.
vi.mock("../../api/hostedFlag", () => ({ HOSTED: true }));
const RECORD = "e".repeat(32), JOB = "a".repeat(32), RUN = "d".repeat(32), BASE = `/_portal/api/analysed-matches/${RECORD}`;
const record = { id: RECORD, title: "261108 RJ vs Northgate CB", label: "Trial", veo_match_id: "veo-a", created_at: "2026-12-13T22:00:00Z",
  windows: [{ job_id: JOB, offset_s: 600, duration_s: 200, own_kit_index: 0 }], kit_runs: [], mine: true, match: { halves: [[0, 1500]], duration_s: 1500, team: "RJ", team_data: { stats: {}, events: [] } } };
const pass = (id: string, t: number, from: number, to: number) => ({ id, type: "pass", team: "own", time_s: t, end_s: t + 1, track_id: from, to_track_id: to, evidence: "" });
const version = { source_sha256: "f".repeat(64), review_revision: 1, tags: [pass("p1", 20, 12, 13), pass("p2", 50, 12, 13), pass("p3", 80, 12, 19), { ...pass("p4", 90, 19, 12), team: "opponent" }] };
const FIELDS = ["t", "x_m", "y_m", "view_x", "view_y", "score", "lens", "L", "a", "b", "follow_track"];
const person = (id: number, x: number, follow: number) => ({ id, kind: "person", samples: Array.from({ length: 601 }, (_, i) => [i / 3, x, 20, 1, 1, 1, 0, 117, 148, 169, follow]) });
const piece = (id: number, track: number, shirt: number, x: number) => ({ id, w: 0, track, from_s: 0, to_s: 200, a: [x, 20], b: [x, 20], keeper: false, votes: { [shirt]: 18 }, reads: Array.from({ length: 20 }, (_, i) => [i * 10 + 5, shirt, 1]) });
const squad = { version: 1, pitch: { length_m: 60, width_m: 40 }, outfield: 2, links: [], windows: [{ job_id: JOB, offset_s: 600, duration_s: 200, read: true }], pieces: [piece(0, 2, 8, 20), piece(1, 3, 4, 40)] };
const tracks = { version: 1, sample_fps: 3, fields: FIELDS, tracks: [person(2, 20, 12), person(3, 40, 13)] };
const hudl = { ...record, id: "b".repeat(32), title: "261115 RJ vs Hill Town", match: { ...record.match, provider: "hudl" } };
let carriedOver: unknown;
type Shown = { names?: Record<string, string>; records?: unknown[]; hint?: boolean };
function show({ names = { "8": "sam  example" }, records = [record], hint = false }: Shown = {}) {
  const calls = stubFetch({
    "/_portal/api/analysed-matches": records, [`${BASE}/jobs/${JOB}/library-analytics`]: version, [`${BASE}/media/timeline.json`]: { segments: [{ job_id: JOB, match_from: 600, match_to: 800, run_from: 0, video_from: 0 }] },
    [`${BASE}/jobs/${JOB}/files/pitch_tracks.json`]: tracks, [`${BASE}/players`]: { run: RUN, squad: null }, [`${BASE}/players/squad_tracks.json`]: squad,
    ...(carriedOver ? { [`${BASE}/player-names`]: carriedOver } : {}),
    "/api/match-player-names": { names, used: Object.values(names) } });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter><NamedInMatches name="Sam Example" hint={hint} /></MemoryRouter></QueryClientProvider>);
  /** Every request made and answered, the names among them. */
  const settled = async () => { await waitFor(() => expect(calls.some(c => c.includes("match-player-names"))).toBe(true)); await waitFor(() => expect(client.isFetching()).toBe(0)); };
  return { calls, settled, idle: () => waitFor(() => expect(client.isFetching()).toBe(0)) };
}
const cells = (row: HTMLElement) => within(row).getAllByRole("cell").map(c => c.textContent);
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

it("shows the named player's own counts from the match's own analysis, with a link to the match", async () => {
  show();
  const panel = within(await screen.findByRole("region", { name: "Own numbers from analysed matches" }));
  const row = await panel.findByRole("row", { name: /Northgate CB/ });
  // Minutes, goals, shots, on target, assists, chances made, passes, received, crosses, into final third, ball won, saves: shirt 8 made the three passes.
  expect(cells(row)).toEqual(["3", "0", "0", "0", "0", "0", "3", "0", "0", "0", "0", "0"]);
  expect(within(row).getByRole("link", { name: /Northgate CB/ })).toHaveAttribute("href", `/analysed/${RECORD}`);
  expect(panel.getByRole("figure", { name: "Passes headline" })).toHaveTextContent("Passes3");
  expect(panel.getByRole("figure", { name: "Matches headline" })).toHaveTextContent("Matches1");
  expect(panel.getByText(/unconfirmed/)).toBeInTheDocument();
});
it("follows the name to whichever number carries it", async () => {
  show({ names: { "4": "Sam Example" } });
  const row = await screen.findByRole("row", { name: /Northgate CB/ });
  expect(cells(row)).toEqual(["3", "0", "0", "0", "0", "0", "0", "2", "0", "0", "0", "0"]); // shirt 4 received two of them
});
it("shows nothing, and never asks for the players, when the name is somebody else's", async () => {
  const { calls, settled } = show({ names: { "8": "Alex Other" } });
  await settled();
  expect(screen.queryByRole("region")).toBeNull();
  expect(calls.filter(c => c.includes("/players") || c.includes("pitch_tracks"))).toEqual([]);
});
it("says how to name the player when asked to and nobody carries the name yet", async () => {
  const { calls } = show({ names: {}, hint: true });
  const panel = within(await screen.findByRole("region", { name: "Own numbers from analysed matches" }));
  expect(panel.getByText(/Name players/)).toBeInTheDocument();
  expect(panel.getByRole("link", { name: /Northgate CB/ })).toHaveAttribute("href", `/analysed/${RECORD}`);
  expect(calls.filter(c => c.includes("/players"))).toEqual([]);
});
it("says nothing without that, or when no match has numbered players", async () => {
  const quiet = show({ names: {} });
  await quiet.settled();
  expect(screen.queryByRole("region")).toBeNull();
});
it("leaves out Hudl matches the app analysed, whose players are not numbered", async () => {
  const { calls, idle } = show({ records: [hudl], hint: true });
  await waitFor(() => expect(calls.some(c => c.includes("timeline.json"))).toBe(true));
  await idle();
  expect(screen.queryByRole("region")).toBeNull();
  expect(calls.filter(c => c.includes("match-player-names"))).toEqual([]);
});

// Spec 1780: a name carried over from another match can be on the wrong child, so the count says so.
it("says when the name on a match was carried over from another one", async () => {
  carriedOver = { names: { "8": "Sam Example" }, carried: { "8": "261101 RJ vs Hill Town" } };
  try { show({ names: {} });
    const row = await screen.findByRole("row", { name: /Northgate CB/ });
    expect(row).toHaveTextContent("Name carried over from RJ vs Hill Town, 1 November 2026");
  } finally { carriedOver = undefined; }
});
