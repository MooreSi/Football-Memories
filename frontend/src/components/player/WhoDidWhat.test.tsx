import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders, stubFetch } from "../../test/render";
import { WhoDidWhat } from "./WhoDidWhat";

// Spec 1540: Player Lab's per-player numbers of an analysed Veo match. Synthetic data and names only.
vi.mock("../../api/hostedFlag", () => ({ HOSTED: true }));
const RECORD = "e".repeat(32), JOB = "a".repeat(32), RUN = "d".repeat(32), BASE = `/_portal/api/analysed-matches/${RECORD}`, LAB = "/_portal/api/video-analytics";
const record = { id: RECORD, title: "261108 RJ vs Northgate CB", label: "Trial", veo_match_id: "veo-a", created_at: "2026-12-13T22:00:00Z",
  windows: [{ job_id: JOB, offset_s: 600, duration_s: 200, own_kit_index: 0 }], kit_runs: [], mine: true, match: { halves: [[0, 1500]], duration_s: 1500, team: "RJ", team_data: { stats: {}, events: [] } } };
const pass = (id: string, t: number, from: number, to: number) => ({ id, type: "pass", team: "own", time_s: t, end_s: t + 1, track_id: from, to_track_id: to, evidence: "" });
const version = { source_sha256: "f".repeat(64), review_revision: 1, tags: [pass("p1", 20, 12, 13), pass("p2", 50, 12, 13), pass("p3", 80, 12, 19), { ...pass("p4", 90, 19, 12), team: "opponent" }] };
const FIELDS = ["t", "x_m", "y_m", "view_x", "view_y", "score", "lens", "L", "a", "b", "follow_track"];
const person = (id: number, x: number, follow: number) => ({ id, kind: "person", samples: Array.from({ length: 601 }, (_, i) => [i / 3, x, 20, 1, 1, 1, 0, 117, 148, 169, follow]) });
const piece = (id: number, track: number, shirt: number, x: number) => ({ id, w: 0, track, from_s: 0, to_s: 200, a: [x, 20], b: [x, 20], keeper: false, votes: { [shirt]: 18 }, reads: Array.from({ length: 20 }, (_, i) => [i * 10 + 5, shirt, 0.9]) });
const squad = (known: boolean) => ({ version: 1, pitch: { length_m: 60, width_m: 40 }, outfield: 2, links: [], windows: [{ job_id: JOB, offset_s: 600, duration_s: 200, read: known }],
  pieces: known ? [piece(0, 2, 8, 20), piece(1, 3, 4, 40)] : [{ ...piece(0, 2, 8, 20), votes: {}, reads: [] }] });
const review = { revision: 1, source_sha256: "f".repeat(64) };
function setup({ known = true, run = true, access = true, doc = squad(known) as object } = {}) {
  const calls = stubFetch({ "/_portal/api/me": { role: "admin", stage: "full", email: "admin@example.test", labs: { player_lab: true, video_lab: access } }, "/_portal/api/analysed-matches": [record],
    [`${BASE}/jobs/${JOB}/library-analytics`]: version, [`${LAB}/jobs`]: run ? [{ id: RUN, state: "complete", created_at: "2026-12-23T09:00:00Z", artifacts: ["squad_tracks.json"] }] : [],
    [`${LAB}/jobs/${RUN}/files/squad_tracks.json`]: doc, [`${LAB}/jobs/${RUN}/review`]: review, [`${LAB}/jobs/${JOB}/files/pitch_tracks.json`]: { version: 1, sample_fps: 3, fields: FIELDS, tracks: [person(2, 20, 12), person(3, 40, 13), person(9, 50, 19)] } });
  renderWithProviders(<WhoDidWhat name="Sam Example" />);
  return calls;
}
const pick = async () => userEvent.selectOptions(await screen.findByLabelText("Analysed match"), "261108 RJ vs Northgate CB");
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

it("counts each player's passes, says how many had a known player, and opens the match at each", async () => {
  setup(); await pick();
  const eight = within(await screen.findByRole("row", { name: /^Shirt 8/ })), four = within(screen.getByRole("row", { name: /^Shirt 4/ }));
  await userEvent.click(eight.getByRole("button", { name: "Shirt 8, passes: 3, show the moments" }));
  expect(four.getByRole("button", { name: "Shirt 4, received: 2, show the moments" })).toBeInTheDocument();
  expect(screen.getByRole("row", { name: /^Player known/ })).toHaveTextContent("3 of 32 of 3");
  const moments = within(screen.getByRole("group", { name: "Shirt 8, passes" })).getAllByRole("link");
  expect(moments.map(m => m.getAttribute("href"))).toEqual([620, 650, 680].map(t => `/analysed/${RECORD}?t=${t}`));
});
it("remembers which shirt is the player being looked at", async () => {
  setup(); await pick();
  await userEvent.selectOptions(await screen.findByLabelText("Which one is Sam Example?"), "8");
  expect(screen.getByRole("row", { name: /^Shirt 8/ })).toHaveTextContent("Sam Example");
  expect(localStorage.getItem("fm.playerLab.shirts.v1")).toContain('"8"');
});
it("asks for answers instead of counting when it does not know who is who", async () => {
  setup({ known: false }); await pick();
  expect(await screen.findByText(/does not know who is who in this match yet/)).toBeInTheDocument();
  expect(screen.queryByRole("table")).toBeNull();
});
it("says so when the match has no numbered players", async () => {
  setup({ run: false }); await pick();
  expect(await screen.findByText(/no numbered players yet/)).toBeInTheDocument();
});
it("is not there for somebody without the Video Lab", async () => {
  setup({ access: false });
  await new Promise(r => setTimeout(r, 50));
  expect(screen.queryByRole("region", { name: "Who did what" })).toBeNull();
});
it("counts for a player whose shirt was never read, by their number on the video (spec 1550)", async () => {
  // Two of ours told apart by looks alone: tracks 2 and 3, on the pitch together.
  const bytes: number[] = [], album = (n: number, side: number) => { const first = bytes.length / 2, t = Array.from({ length: 180 }, (_, i) => i + 5); t.forEach((_, i) => [side, 0].forEach((v, d) => bytes.push(Math.round((v + Math.sin((i + d) * 12.9898)) * 12) & 255))); return { ...piece(n, n + 2, 8, 20 + 20 * n), votes: {}, reads: [], pics: { first, t, clear: "1".repeat(180) }, plain: [] }; };
  const pieces = [album(0, 6), album(1, -6)];
  setup({ doc: { ...squad(false), pieces, album: { dims: 2, step: 1 / 12, spread: [18, 18], data: btoa(String.fromCharCode(...bytes)) } } }); await pick();
  expect(await screen.findByRole("row", { name: /^Shirt not read \(2 on the video\)/ })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Shirt not read (2 on the video), passes: 3, show the moments" }));
  expect(screen.getAllByRole("link")).toHaveLength(3);
});
