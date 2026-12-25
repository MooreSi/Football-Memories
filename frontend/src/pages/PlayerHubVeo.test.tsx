import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import type { PlayerProfile } from "../api/types";
import { renderWithProviders, stubFetch } from "../test/render";
import { PlayerHubPage } from "./PlayerHubPage";

// Spec 1670: a player typed in by hand on a library with only Veo. Veo does not say whose moment it
// is, so the hub fills in from the club's Veo matches and says they are the team's.
const H = "http://127.0.0.1:8766";
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

const profile: PlayerProfile = {
  id: 5, display_name: "Sam Example", shirt_number: "7", position: "Midfielder", club_name: "Riverside Juniors", card_style: "gold", photo_url: null,
  is_primary: true, totals: { matches: 0, moments: 0, unwatched: 0, favourites: 0 }, categories: [], teams: [], per_match: [], teammates: [],
  first_match_date: null, latest_match_date: null,
};
const goal = (id: string) => ({ id, category: "GOAL", time_s: 60, duration_s: 20 });
const veo = [
  { id: "a", source: "veo", title: "261108 RJ vs Northgate CB", age_group: "U11", season_label: "2026/27", available: true, score: { ours: 4, theirs: 2 }, moments: [goal("a1"), goal("a2")] },
  { id: "b", source: "veo", title: "261025 RJ vs Town", age_group: "U11", season_label: "2026/27", available: true },
  { id: "c", source: "veo", title: "261101 Riverside Juniors vs Northgate", age_group: "U11", season_label: "2026/27", available: true, score: { ours: 1, theirs: 1 }, moments: [goal("c1")] },
  { id: "d", source: "veo", title: "261102 Hill Town vs Eagles", age_group: "U11", season_label: "2026/27", available: true, score: { ours: 0, theirs: 3 } },
  { id: "e", source: "veo", title: "261103 Hill Town vs Ash", age_group: "U11", season_label: "2026/27", available: true, score: { ours: 0, theirs: 5 } },
];

function renderHub(veoMatches: unknown[] = veo, scores: Record<string, unknown> = {}) {
  stubFetch({
    "/api/players/5": profile, "/api/players/5/moments": { total: 0, items: [] }, "/api/scores": scores,
    "/api/settings/home-teams": { hudl: null, veo: null }, [`${H}/library`]: [], [`${H}/veo/library`]: veoMatches,
  });
  return renderWithProviders(<Routes><Route path="/player/:id" element={<PlayerHubPage />} /></Routes>, "/player/5");
}
const hideHudl = () => localStorage.setItem("fm.connections.hidden", JSON.stringify(["hudl"]));
const tile = (name: string) => within(screen.getByRole("group", { name })).getByText((_, el) => el?.hasAttribute("data-stat-value") ?? false).textContent;

it("fills the hub from the club's Veo matches and says they are the team's", async () => {
  hideHudl();
  renderHub();
  const list = await screen.findByRole("region", { name: "Team matches on Veo" });
  expect(within(list).getByRole("heading", { name: "Riverside Juniors on Veo" })).toBeInTheDocument();
  expect(list).toHaveTextContent("Veo does not say which player a moment belongs to, so nothing here is counted for Sam alone");
  const games = within(list).getAllByRole("link");
  expect(games.map((g) => g.getAttribute("href"))).toEqual(["/veo/a", "/veo/c", "/veo/b"]);
  expect(games[0]).toHaveTextContent("Northgate CB");
  expect(games[0]).toHaveTextContent("4–2");
  expect(games[0]).toHaveAccessibleName(/Won 4–2/);
  expect(games[2]).toHaveTextContent("No score");
  // Another club's matches on the same Veo account are not this player's team.
  expect(within(list).queryByText(/Eagles|Ash/)).toBeNull();

  expect(tile("Team matches")).toBe("3");
  expect(tile("Record")).toBe("1-1-0");
  expect(screen.getByRole("group", { name: "Record" })).toHaveTextContent("2 of 3 have a score");
  expect(tile("Goals for")).toBe("5");
  expect(tile("Goals against")).toBe("3");

  const card = screen.getByRole("figure", { name: "Sam Example player card" });
  expect(card).toHaveTextContent("Team totals from Veo");
  expect(within(card).queryByText(/Tag counts, not ratings/)).toBeNull();
  expect(within(card).getAllByText("3")).toHaveLength(2); // three games, three Veo moments

  expect(screen.getByRole("link", { name: /First archived game/ })).toHaveAttribute("href", "/veo/b");
  expect(screen.getByRole("link", { name: /Latest game/ })).toHaveAttribute("href", "/veo/a");
  expect(within(screen.getByRole("region", { name: "Opponent map" })).getAllByRole("link").length).toBeGreaterThan(0);
  expect(within(screen.getByRole("region", { name: "Moments per match" })).getByRole("link", { name: "2 moments vs Northgate CB" })).toHaveAttribute("href", "/veo/a");
  // Panels that only Hudl codes or imported moments can fill are left out rather than shown empty.
  expect(screen.queryByRole("region", { name: "Records and streaks" })).toBeNull();
  expect(screen.queryByRole("region", { name: "Memories timeline" })).toBeNull();
});

it("uses a corrected score", async () => {
  hideHudl();
  renderHub(veo, { b: { ours: 0, theirs: 2 } });
  await screen.findByRole("region", { name: "Team matches on Veo" });
  expect(tile("Record")).toBe("1-1-1");
  expect(tile("Goals against")).toBe("5");
});

it("shows more than twelve matches only when asked", async () => {
  hideHudl();
  const many = Array.from({ length: 15 }, (_, i) => ({ id: `m${i}`, source: "veo", title: `2609${String(i + 10)} RJ vs Club ${i}`, age_group: "U11", available: true }));
  renderHub([...many, veo[2]]);
  const list = await screen.findByRole("region", { name: "Team matches on Veo" });
  expect(within(list).getAllByRole("link")).toHaveLength(12);
  await userEvent.click(within(list).getByRole("button", { name: /Show all 16 matches/ }));
  expect(within(list).getAllByRole("link")).toHaveLength(16);
});

it("says so when the Veo library has no fixtures yet, and still shows the details typed in", async () => {
  hideHudl();
  renderHub([]);
  const list = await screen.findByRole("region", { name: "Team matches on Veo" });
  expect(list).toHaveTextContent("No Veo fixtures yet");
  expect(tile("Team matches")).toBe("0");
  expect(screen.getByRole("figure", { name: "Sam Example player card" })).toHaveTextContent("Midfielder");
  expect(screen.getByRole("region", { name: "Teams and numbers" })).toHaveTextContent("Riverside Juniors");
});

it("leaves the hub as it was where Hudl is shown", async () => {
  renderHub();
  await screen.findByRole("region", { name: "Records and streaks" });
  expect(screen.queryByRole("region", { name: "Team matches on Veo" })).toBeNull();
  expect(screen.getByRole("figure", { name: "Sam Example player card" })).toHaveTextContent("Tag counts, not ratings");
  expect(screen.queryByRole("group", { name: "Team matches" })).toBeNull();
  expect(tile("Matches")).toBe("0");
  expect(screen.getByRole("region", { name: "Memories timeline" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /Latest game/ })).toBeNull();
});
