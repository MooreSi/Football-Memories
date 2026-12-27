import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setHostedPermissions } from "../../api/hostedPermissions";
import AnalysedMatchPage from "../../pages/AnalysedMatchPage";
import { renderWithProviders, stubFetch } from "../../test/render";

// Spec 1870 (owner, 27 Dec 2026): the analysed match's rail lists the players above the game moments, as a Hudl match's
// does, by name or else shirt number, and follows the numbers and names as they change. Synthetic data only.
vi.mock("../../api/hostedFlag", () => ({ HOSTED: true }));
const RECORD = "e".repeat(32), JOB = "a".repeat(32), BASE = `/_portal/api/analysed-matches/${RECORD}`;
const record = { id: RECORD, title: "261108 RJ vs Northgate CB", label: "Trial", veo_match_id: "veo-a", created_at: "2026-12-13T22:00:00Z",
  windows: [{ job_id: JOB, offset_s: 600, duration_s: 200, own_kit_index: 0 }], kit_runs: [], mine: true, match: { halves: [[0, 1500]], duration_s: 1500, team: "RJ", team_data: { stats: {}, events: [] } } };
const tag = (id: string, type: string, t: number, from: number | null, to?: number) => ({ id, type, team: "own", time_s: t, end_s: t + 1, track_id: from, ...(to ? { to_track_id: to } : {}), evidence: "" });
const version = { source_sha256: "f".repeat(64), review_revision: 1, tags: [tag("p1", "pass", 20, 12, 13), tag("p2", "pass", 50, 12, 13), tag("w1", "ball_won", 70, 13), tag("c1", "corner", 90, null)] };
const FIELDS = ["t", "x_m", "y_m", "view_x", "view_y", "score", "lens", "L", "a", "b", "follow_track"];
const person = (id: number, x: number, follow: number) => ({ id, kind: "person", samples: Array.from({ length: 601 }, (_, i) => [i / 3, x, 20, 1, 1, 1, 0, 117, 148, 169, follow]) });
const piece = (id: number, track: number, shirt: number, x: number) => ({ id, w: 0, track, from_s: 0, to_s: 200, a: [x, 20], b: [x, 20], keeper: false, votes: { [shirt]: 18 }, reads: Array.from({ length: 20 }, (_, i) => [i * 10 + 5, shirt, 1]) });
const squad = (first: number) => ({ version: 1, pitch: { length_m: 60, width_m: 40 }, outfield: 2, links: [], windows: [{ job_id: JOB, offset_s: 600, duration_s: 200, read: true }], pieces: [piece(0, 2, first, 20), piece(1, 3, 4, 40)] });
const answers = { run: "d".repeat(32), first: 8, names: { 4: "Sam" } as Record<string, string> };
const page = () => { stubFetch({
  "/_portal/api/me": { role: "user", stage: "full", email: "a@example.test", labs: { video_lab: false } }, "/_portal/api/analysed-matches": [record],
  [`${BASE}/jobs/${JOB}/library-analytics`]: version, [`${BASE}/media/timeline.json`]: { segments: [{ job_id: JOB, match_from: 600, match_to: 800, run_from: 0, video_from: 0 }] },
  [`${BASE}/jobs/${JOB}`]: { id: JOB, state: "complete", progress: 1, artifacts: ["sample.mp4"], sample_id: "veo-x", created_at: "2026-12-13T20:00:00Z" }, [`${BASE}/samples`]: [],
  [`${BASE}/jobs/${JOB}/files/pitch_tracks.json`]: { version: 1, sample_fps: 3, fields: FIELDS, tracks: [person(2, 20, 12), person(3, 40, 13)] },
  get [`${BASE}/players`]() { return { run: answers.run, squad: null }; }, get [`${BASE}/players/squad_tracks.json`]() { return squad(answers.first); },
  get [`${BASE}/player-names`]() { return { names: answers.names, seen_by: [], carried: {}, alike: [], doubted: {}, elsewhere: [] }; },
  "/api/match-player-names": { names: {}, used: [] }, "/api/notes": [], "/api/settings/home-teams": { hudl: null, veo: null } });
  return renderWithProviders(<Routes><Route path="/analysed/:id" element={<AnalysedMatchPage />} /></Routes>, `/analysed/${RECORD}`); };
const rail_ = (name: string) => screen.findByRole("navigation", { name: "Analytics kinds in the match" }).then(nav => within(nav).findByRole("button", { name: new RegExp(`^${name}`) }));
const rail = () => within(screen.getByRole("navigation", { name: "Analytics kinds in the match" }));
beforeEach(() => { setHostedPermissions({ hudl: false, veo: true }); Object.assign(answers, { run: "d".repeat(32), first: 8, names: { 4: "Sam" } }); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); localStorage.clear(); });

it("lists the players above the moments, by name and else by shirt", async () => {
  page();
  await rail_("Sam");
  const players = within(rail().getByRole("group", { name: "Players" }));
  expect(players.getAllByRole("button").map(b => b.textContent)).toEqual(["Sam41", "Shirt 82"]);
  const groups = rail().getAllByRole("group").map(g => g.getAttribute("aria-label"));
  expect(groups).toEqual(["Players", "Moments"]);
});
it("shows a picked player's moments only, counts the kinds by them, and lets a kind narrow them", async () => {
  page();
  await userEvent.click(await rail_("Shirt 8"));
  const list = within(screen.getByRole("list", { name: "App analytics moments" }));
  expect(list.getAllByRole("listitem")).toHaveLength(2);
  expect(rail().getByRole("button", { name: /our pass/i })).toHaveTextContent("2");
  expect(rail().queryByRole("button", { name: /our corner/i })).toBeNull();
  await userEvent.click(await rail_("Sam"));
  await userEvent.click(rail().getByRole("button", { name: /our ball won/i }));
  expect(list.getAllByRole("listitem")).toHaveLength(1);
  await userEvent.click(rail().getByRole("button", { name: /all analytics/i }));
  expect(list.getAllByRole("listitem")).toHaveLength(4);
});
it("follows a name typed elsewhere and a new players run while the page is open", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  page();
  await rail_("Shirt 8");
  Object.assign(answers, { run: "c".repeat(32), first: 11, names: { 4: "Alex" } });
  await act(async () => { await vi.advanceTimersByTimeAsync(61_000); });
  await waitFor(async () => { expect(await rail_("Shirt 11")).toBeInTheDocument(); expect(await rail_("Alex")).toBeInTheDocument(); });
  expect(screen.queryByRole("button", { name: /^Shirt 8/ })).toBeNull();
});
