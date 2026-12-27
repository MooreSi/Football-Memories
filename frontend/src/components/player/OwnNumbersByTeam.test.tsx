import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { stubFetch } from "../../test/render";
import { NamedInMatches } from "./NamedInMatches";

// Spec 1840: own numbers by team, each match with its final score. Synthetic data only.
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
const RECORD2 = "b".repeat(32), BASE2 = `/_portal/api/analysed-matches/${RECORD2}`;
const scored = { ...record, match: { ...record.match, score: { ours: 5, theirs: 0 } } };
const second = { ...record, id: RECORD2, title: "261101 Hill Town vs Elm", veo_match_id: "veo-b", match: { ...record.match, team: "Hill Town", score: { ours: 1, theirs: 1 } } };
type Shown = { names?: Record<string, string>; records?: unknown[]; hint?: boolean; clubs?: string[]; scores?: Record<string, unknown> };
function show({ names = { "8": "sam  example" }, records = [record], hint = false, clubs = ["Riverside Juniors", "Hill Town"], scores = {} }: Shown = {}) {
  const calls = stubFetch({
    "/_portal/api/analysed-matches": records, ...Object.fromEntries([[`${BASE2}/jobs/${JOB}/library-analytics`, version], [`${BASE2}/media/timeline.json`, { segments: [{ job_id: JOB, match_from: 600, match_to: 800, run_from: 0, video_from: 0 }] }], [`${BASE2}/jobs/${JOB}/files/pitch_tracks.json`, tracks], [`${BASE2}/players`, { run: RUN, squad: null }], [`${BASE2}/players/squad_tracks.json`, squad]]), [`${BASE}/jobs/${JOB}/library-analytics`]: version, [`${BASE}/media/timeline.json`]: { segments: [{ job_id: JOB, match_from: 600, match_to: 800, run_from: 0, video_from: 0 }] },
    [`${BASE}/jobs/${JOB}/files/pitch_tracks.json`]: tracks, [`${BASE}/players`]: { run: RUN, squad: null }, [`${BASE}/players/squad_tracks.json`]: squad,
    "/api/scores": scores,
    "/api/match-player-names": { names, used: Object.values(names) } });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter><NamedInMatches name="Sam Example" hint={hint} clubs={clubs} /></MemoryRouter></QueryClientProvider>);
  /** Every request made and answered, the names among them. */
  const settled = async () => { await waitFor(() => expect(calls.some(c => c.includes("match-player-names"))).toBe(true)); await waitFor(() => expect(client.isFetching()).toBe(0)); };
  return { calls, settled, idle: () => waitFor(() => expect(client.isFetching()).toBe(0)) };
}
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

it("splits the matches by team, each match with its final score and result", async () => {
  show({ records: [scored, second] });
  const rj = within(await screen.findByRole("table", { name: "Riverside Juniors, match by match" }));
  const row = await rj.findByRole("row", { name: /Northgate CB/ });
  expect(within(row).getByLabelText("Riverside Juniors 5, Northgate CB 0")).toBeInTheDocument();
  expect(row).toHaveTextContent("Won");
  const hill = within(await screen.findByRole("table", { name: "Hill Town, match by match" }));
  expect(await hill.findByRole("row", { name: /Elm/ })).toHaveTextContent("Drew");
  expect(rj.queryByRole("row", { name: /Elm/ })).toBeNull();
  // The headline is both teams' together.
  await waitFor(() => expect(screen.getByRole("figure", { name: "Passes headline" })).toHaveTextContent("Passes6"));
  expect(screen.getByRole("figure", { name: "Passes headline" })).toHaveTextContent("3 a match");
});
it("shows a corrected score", async () => {
  show({ records: [scored], scores: { "veo-a": { ours: 2, theirs: 3 } } });
  const row = await screen.findByRole("row", { name: /Northgate CB/ });
  await waitFor(() => expect(within(row).getByLabelText("Riverside Juniors 2, Northgate CB 3")).toBeInTheDocument());
  expect(row).toHaveTextContent("Lost");
});
it("says so when there is no score", async () => {
  show();
  expect(await screen.findByRole("row", { name: /Northgate CB/ })).toHaveTextContent("No score");
});
