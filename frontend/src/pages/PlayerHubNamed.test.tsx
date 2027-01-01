import { screen, within } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { setHostedPermissions } from "../api/hostedPermissions";
import type { PlayerProfile } from "../api/types";
import { renderWithProviders, stubFetch } from "../test/render";
import { PlayerHubPage } from "./PlayerHubPage";

// Spec 1680: the hub shows the player's own numbers from analysed matches that carry their name. Synthetic data only.
vi.mock("../api/hostedFlag", () => ({ HOSTED: true }));
const RECORD = "e".repeat(32), JOB = "a".repeat(32), RUN = "d".repeat(32), BASE = `/_portal/api/analysed-matches/${RECORD}`, H = `${window.location.origin}/helper`;
const record = { id: RECORD, title: "261108 RJ vs Northgate CB", label: "Trial", veo_match_id: "veo-a", created_at: "2026-12-13T22:00:00Z",
  windows: [{ job_id: JOB, offset_s: 600, duration_s: 200, own_kit_index: 0 }], kit_runs: [], mine: false, shared_by: "Pat Owner", match: { halves: [[0, 1500]], duration_s: 1500, team: "RJ", team_data: { stats: {}, events: [] } } };
const pass = (id: string, t: number, from: number, to: number) => ({ id, type: "pass", team: "own", time_s: t, end_s: t + 1, track_id: from, to_track_id: to, evidence: "" });
const version = { source_sha256: "f".repeat(64), review_revision: 1, tags: [pass("p1", 20, 12, 13), pass("p2", 50, 12, 13), pass("p3", 80, 12, 19)] };
const FIELDS = ["t", "x_m", "y_m", "view_x", "view_y", "score", "lens", "L", "a", "b", "follow_track"];
const person = (id: number, x: number, follow: number) => ({ id, kind: "person", samples: Array.from({ length: 601 }, (_, i) => [i / 3, x, 20, 1, 1, 1, 0, 117, 148, 169, follow]) });
const piece = (id: number, track: number, shirt: number, x: number) => ({ id, w: 0, track, from_s: 0, to_s: 200, a: [x, 20], b: [x, 20], keeper: false, votes: { [shirt]: 18 }, reads: Array.from({ length: 20 }, (_, i) => [i * 10 + 5, shirt, 1]) });
const squad = { version: 1, pitch: { length_m: 60, width_m: 40 }, outfield: 2, links: [], windows: [{ job_id: JOB, offset_s: 600, duration_s: 200, read: true }], pieces: [piece(0, 2, 8, 20), piece(1, 3, 4, 40)] };
const tracks = { version: 1, sample_fps: 3, fields: FIELDS, tracks: [person(2, 20, 12), person(3, 40, 13)] };
const profile: PlayerProfile = {
  id: 5, display_name: "Sam Example", shirt_number: "8", position: "Midfielder", club_name: "Riverside Juniors", card_style: "gold", photo_url: null,
  is_primary: true, totals: { matches: 0, moments: 0, unwatched: 0, favourites: 0 }, categories: [], teams: [], per_match: [], teammates: [],
  first_match_date: null, latest_match_date: null,
};
/** `theirs`: the names the match's owner shows this library (spec 1640). */
function renderHub(theirs: Record<string, string>, more: Record<string, unknown> = {}) {
  stubFetch({ ...more,
    "/api/players/5": profile, "/api/players/5/moments": { total: 0, items: [] }, "/api/scores": {}, "/api/settings/home-teams": { hudl: null, veo: null },
    [`${H}/library`]: [], [`${H}/veo/library`]: [{ id: "veo-a", source: "veo", title: record.title, age_group: "U11", season_label: "2026/27", available: true }],
    "/_portal/api/analysed-matches": [record], [`${BASE}/jobs/${JOB}/library-analytics`]: version, [`${BASE}/media/timeline.json`]: { segments: [{ job_id: JOB, match_from: 600, match_to: 800, run_from: 0, video_from: 0 }] },
    [`${BASE}/jobs/${JOB}/files/pitch_tracks.json`]: tracks, [`${BASE}/players`]: { run: RUN, squad: null }, [`${BASE}/players/squad_tracks.json`]: squad,
    "/api/match-player-names": { names: {}, used: [] }, [`${BASE}/player-names`]: { names: theirs },
  });
  return renderWithProviders(<Routes><Route path="/player/:id" element={<PlayerHubPage />} /></Routes>, "/player/5");
}
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

it("puts the player's own numbers above the team's on a library with only Veo, from a name its owner gave", async () => {
  setHostedPermissions({ hudl: false, veo: true });
  renderHub({ "8": "Sam Example" });
  const own = await screen.findByRole("region", { name: "Own numbers from analysed matches" });
  const row = await within(own).findByRole("row", { name: /Northgate CB/ });
  expect(within(row).getAllByRole("cell").map(c => c.textContent)).toEqual(["3", "0", "0", "0", "0", "0", "3", "0", "0", "0", "0", "0"]);
  const team = screen.getByRole("region", { name: "Team matches on Veo" });
  expect(own.compareDocumentPosition(team) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});
// Spec 2580 (owner, 1 January 2027): "move the player's match ratings above the player's own numbers". Read as the
// server kept them, for an account with Player Tags.
it("puts the match ratings above the player's own numbers for an account with Player Tags", async () => {
  setHostedPermissions({ hudl: false, veo: true });
  const kept = { format: 7, questions: [], players: { "8": { stretches: [{ from_s: 0, position: "midfielder" }], chosen: true, seconds: 200, games: [] } } };
  // Spec 2600: every match's ratings in one request, read from the gateway's database.
  renderHub({ "8": "Sam Example" }, { "/_portal/api/me": { role: "user", stage: "full", email: "lambro@example.test", player_tags: true },
    "/_portal/api/analysed-matches/ratings": { matches: { [RECORD]: { current: true, overdue: false, ratings: kept } } } });
  const rated = await screen.findByRole("region", { name: "Match ratings over all games" });
  await within(rated).findByRole("button", { name: /vs Northgate CB/ });
  const own = await screen.findByRole("region", { name: "Own numbers from analysed matches" });
  expect(rated.compareDocumentPosition(own) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  const calls = vi.mocked(fetch).mock.calls.map(([u]) => String(u));
  expect(calls.filter(u => u.includes("/ratings"))).toEqual([`/_portal/api/analysed-matches/ratings?ids=${RECORD}`]);
});
it("says a match the ratings answer leaves out could not be worked out, instead of waiting for it", async () => {
  setHostedPermissions({ hudl: false, veo: true });
  renderHub({ "8": "Sam Example" }, { "/_portal/api/me": { role: "user", stage: "full", email: "lambro@example.test", player_tags: true },
    "/_portal/api/analysed-matches/ratings": { matches: {} } });
  const rated = await screen.findByRole("region", { name: "Match ratings over all games" });
  expect(await within(rated).findByText(/could not be worked out/)).toBeInTheDocument();
});
it("says how to name the player there when nobody carries the name", async () => {
  setHostedPermissions({ hudl: false, veo: true });
  renderHub({ "8": "Alex Other" });
  const own = within(await screen.findByRole("region", { name: "Own numbers from analysed matches" }));
  expect(own.getByText(/Nothing is counted for Sam alone yet/)).toBeInTheDocument();
  expect(own.queryByRole("table")).toBeNull();
});
it("shows the numbers on a hub with Hudl too, but no how-to", async () => {
  setHostedPermissions({ hudl: true, veo: true });
  renderHub({ "8": "Sam Example" });
  expect(await screen.findByRole("row", { name: /Northgate CB/ })).toBeInTheDocument();
});
it("keeps a hub with Hudl as it was when nobody carries the name", async () => {
  setHostedPermissions({ hudl: true, veo: true });
  const { container } = renderHub({ "8": "Alex Other" });
  await screen.findByRole("heading", { name: "Sam Example" });
  await vi.waitFor(() => expect(container.querySelector(".profile-top")).not.toBeNull());
  await new Promise(r => setTimeout(r, 300));
  expect(screen.queryByRole("region", { name: "Own numbers from analysed matches" })).toBeNull();
});

// Spec 1730: the same numbers on the player card of a library with only Veo.
const ownOnCard = () => within(screen.getByRole("figure", { name: "Sam Example player card" })).queryByRole("list", { name: "Own numbers" });
it("puts the player's own numbers on the card of a library with only Veo", async () => {
  setHostedPermissions({ hudl: false, veo: true });
  renderHub({ "8": "Sam Example" });
  await screen.findByRole("row", { name: /Northgate CB/ });
  const card = screen.getByRole("figure", { name: "Sam Example player card" });
  expect(within(ownOnCard()!).getAllByRole("listitem").map(li => li.textContent)).toEqual(["0Goals", "0Shots", "0Assists", "3Passes", "0Chances", "0Ball won"]);
  expect(card).toHaveTextContent("Own numbers from 1 analysed match");
  expect(card).toHaveTextContent("Team totals from Veo");
});
it("leaves the card with the team's totals alone when nobody carries the name", async () => {
  setHostedPermissions({ hudl: false, veo: true });
  renderHub({ "8": "Alex Other" });
  await screen.findByText(/Nothing is counted for Sam alone yet/);
  expect(ownOnCard()).toBeNull();
});
it("leaves a card of Hudl tag counts as it was", async () => {
  setHostedPermissions({ hudl: true, veo: true });
  renderHub({ "8": "Sam Example" });
  await screen.findByRole("row", { name: /Northgate CB/ });
  expect(ownOnCard()).toBeNull();
  expect(screen.getByRole("figure", { name: "Sam Example player card" })).toHaveTextContent("Tag counts, not ratings");
});

// Spec 1920: the panels Hudl's tags fill are filled from the app's own analysis where there is only Veo.
it("lists every moment of the player's own on the timeline of a library with only Veo", async () => {
  setHostedPermissions({ hudl: false, veo: true });
  renderHub({ "8": "Sam Example" });
  const timeline = within(await screen.findByRole("region", { name: "Memories timeline" }));
  const moments = within(await timeline.findByRole("list", { name: "Moments vs Northgate CB" }));
  expect(moments.getAllByRole("link").map(l => [l.getAttribute("aria-label"), l.getAttribute("href")])).toEqual([
    ["10:20 Pass", `/analysed/${RECORD}?t=620`], ["10:50 Pass", `/analysed/${RECORD}?t=650`], ["11:20 Pass", `/analysed/${RECORD}?t=680`]]);
  expect(timeline.getByText("3 moments")).toBeInTheDocument(); // and no "3 unwatched": nothing records that for these
  expect(screen.getByRole("region", { name: "Season so far" })).toHaveTextContent("Sam has 3 passes in 1 match the app analysed.");
});
it("leaves a hub with Hudl without them", async () => {
  setHostedPermissions({ hudl: true, veo: true });
  renderHub({ "8": "Sam Example" });
  await screen.findByRole("row", { name: /Northgate CB/ });
  expect(screen.queryByRole("region", { name: "Season so far" })).toBeNull();
  expect(screen.queryByRole("list", { name: "Moments vs Northgate CB" })).toBeNull();
});
