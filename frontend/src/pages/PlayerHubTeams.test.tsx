import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders, stubFetch } from "../test/render";
import { PlayerHubPage } from "./PlayerHubPage";

// Spec 1840: the hub of a player with more than one team, on a library with only Veo. Made-up clubs.
const H = "http://127.0.0.1:8766";
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });
const profile = (clubs: string[]) => ({
  id: 5, display_name: "Sam Example", shirt_number: "7", position: "Midfielder", club_name: clubs[0] ?? null, clubs, card_style: "gold", photo_url: null,
  is_primary: true, totals: { matches: 0, moments: 0, unwatched: 0, favourites: 0 }, categories: [], teams: [], per_match: [], teammates: [], first_match_date: null, latest_match_date: null,
});
const m = (id: string, title: string, season_label: string, score?: [number, number]) => ({ id, source: "veo", title, age_group: "U11", season_label, available: true, ...(score ? { score: { ours: score[0], theirs: score[1] } } : {}) });
const veo = [
  ...Array.from({ length: 5 }, (_, i) => m(`o${i}`, `25010${i + 1} Old Town vs Club ${i}`, "2024/25", [0, 3])),
  m("a", "261108 RJ vs Northgate", "2026/27", [4, 0]), m("b", "261101 RJ vs Ash", "2026/27", [1, 2]),
  m("d", "261018 Hill Town vs Oak", "2026/27", [2, 2]), m("e", "250920 Hill Town vs Fir", "2025/26", [3, 1]),
];
function hub(clubs: string[]) {
  localStorage.setItem("fm.connections.hidden", JSON.stringify(["hudl"]));
  stubFetch({ "/api/players/5": profile(clubs), "/api/players/5/moments": { total: 0, items: [] }, "/api/scores": {}, "/api/settings/home-teams": { hudl: null, veo: null }, [`${H}/library`]: [], [`${H}/veo/library`]: veo });
  return renderWithProviders(<Routes><Route path="/player/:id" element={<PlayerHubPage />} /></Routes>, "/player/5");
}
const share = (box: string, club: string) => within(within(screen.getByRole("group", { name: box })).getByRole("group", { name: club }));

it("splits each of the four boxes between the teams", async () => {
  hub(["Riverside Juniors", "Hill Town"]);
  await screen.findByRole("group", { name: "Record" });
  expect(share("Team matches", "Riverside Juniors").getByText("2")).toBeInTheDocument();
  expect(share("Team matches", "Hill Town").getByText("1")).toBeInTheDocument();
  expect(share("Record", "Riverside Juniors").getByText("1-0-1")).toBeInTheDocument();
  expect(share("Record", "Hill Town").getByText("0-1-0")).toBeInTheDocument();
  expect(share("Goals for", "Riverside Juniors").getByText("5")).toBeInTheDocument();
  expect(share("Goals against", "Hill Town").getByText("2")).toBeInTheDocument();
  expect(document.querySelectorAll(".profile-stats > .tile")).toHaveLength(4);
  expect(screen.getByRole("region", { name: "Riverside Juniors on Veo" })).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Hill Town on Veo" })).toBeInTheDocument();
});
it("counts the newest season first, and another or all when asked", async () => {
  hub(["Riverside Juniors", "Hill Town"]);
  const seasons = within(await screen.findByRole("group", { name: "Season" }));
  expect(seasons.getByRole("button", { name: "2026/27" })).toHaveAttribute("aria-pressed", "true");
  await userEvent.click(seasons.getByRole("button", { name: "All seasons" }));
  expect(share("Team matches", "Hill Town").getByText("2")).toBeInTheDocument();
  await userEvent.click(seasons.getByRole("button", { name: "2025/26" }));
  expect(share("Record", "Hill Town").getByText("1-0-0")).toBeInTheDocument();
  expect(share("Team matches", "Riverside Juniors").getByText("0")).toBeInTheDocument();
});
it("says it is guessing when no team is saved, and never picks a club last filmed seasons ago", async () => {
  hub([]);
  expect(await screen.findByText(/No team is saved for Sam/)).toBeInTheDocument();
  expect(screen.queryByText(/Old Town/)).toBeNull();
});
it("does not say so once a team is saved", async () => {
  hub(["Hill Town"]);
  await screen.findByRole("region", { name: "Team matches on Veo" });
  expect(screen.queryByText(/No team is saved/)).toBeNull();
});
it("shows each team's form", async () => {
  hub(["Riverside Juniors", "Hill Town"]);
  const region = within(await screen.findByRole("region", { name: "Riverside Juniors on Veo" }));
  const form = within(region.getByRole("list", { name: "Riverside Juniors form, latest last" }));
  expect(form.getAllByRole("listitem").map(li => li.textContent)).toEqual(["L", "W"]);
  expect(region.getByText("Clean sheets").parentElement).toHaveTextContent("1");
});
