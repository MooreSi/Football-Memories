import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders, stubFetch } from "../test/render";
import { OpponentsPage } from "./OpponentsPage";

// Owner request 2026-12-08: on Stats (was Opponents), clicking a game under a club shows that
// game's match stats in a compact form instead of opening it; a Play button opens the game.
// Synthetic data only.
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });
const H = "http://127.0.0.1:8766";
const t = (id: string, category: string, time_s = 1, duration_s = 0) => ({ id, category, time_s, duration_s });
const lib = [
  { id: "w1", title: "261101 U11 v Wolves", age_group: "U11", age_groups: ["U11"], capture_key: "w1", season_label: "2026/27",
    moments: [t("1", "ROVERS GOAL"), t("2", "ROVERS CORNER"), t("3", "ROVERS CORNER"), t("4", "OPPOSITION CORNER"),
      t("5", "ROVERS ATTACKING THIRD ENTRY", 100), t("6", "OPPOSITION ATTACKING THIRD ENTRY", 400)] },
  { id: "w2", title: "261108 U11 v Wolves", age_group: "U11", age_groups: ["U11"], capture_key: "w2", season_label: "2026/27", moments: [] },
];

async function openWolves() {
  stubFetch({ [`${H}/library`]: lib, "/api/scores": {}, "/api/players": [], "/api/preferences": { primary_player_id: null },
    "/api/settings/home-teams": { hudl: "Rovers", veo: null } });
  renderWithProviders(<Routes><Route path="/opponents" element={<OpponentsPage />} /><Route path="/hudl/:id" element={<p>Match page</p>} /></Routes>,
    "/opponents?age=U11&season=2026/27");
  const user = userEvent.setup();
  await screen.findByRole("list", { name: "Opponents" });
  await user.click(screen.getByText("Wolverhampton Wanderers"));
  return { user, season: screen.getByRole("region", { name: "Wolverhampton Wanderers 2026/27" }) };
}

it("shows a game's match stats in place when the game is clicked, without leaving the page", async () => {
  const { user, season } = await openWolves();
  const game = within(season).getByRole("button", { name: /261101 U11 v Wolves/ });
  expect(game).toHaveAttribute("aria-expanded", "false");
  expect(within(season).queryByRole("group", { name: "Key match stats" })).toBeNull();
  await user.click(game);
  expect(game).toHaveAttribute("aria-expanded", "true");
  const stats = within(season).getByRole("group", { name: "Key match stats" });
  expect(within(stats).getByRole("img", { name: "Goals: Rovers 1, Wolverhampton Wanderers 0" })).toBeInTheDocument();
  expect(within(stats).getByRole("img", { name: "Corners: Rovers 2, Wolverhampton Wanderers 1" })).toBeInTheDocument();
  expect(within(season).getByRole("group", { name: "Where the game was played" })).toBeInTheDocument();
  // Owner request 2026-12-08: a legend says which colour is which team.
  const legend = within(season).getByRole("group", { name: "Team colours" });
  expect(legend).toHaveTextContent("Rovers");
  expect(legend).toHaveTextContent("Wolverhampton Wanderers");
  expect(screen.queryByText("Match page")).toBeNull();
  await user.click(game);
  expect(within(season).queryByRole("group", { name: "Key match stats" })).toBeNull();
});

it("says so when a game has no tagged stats", async () => {
  const { user, season } = await openWolves();
  await user.click(within(season).getByRole("button", { name: /261108 U11 v Wolves/ }));
  expect(within(season).getByText("No tagged match stats for this game.")).toBeInTheDocument();
});

it("opens the game from its Play button", async () => {
  const { user, season } = await openWolves();
  const play = within(season).getByRole("link", { name: "Play 261101 U11 v Wolves" });
  expect(play).toHaveAttribute("href", "/hudl/w1");
  await user.click(play);
  expect(await screen.findByText("Match page")).toBeInTheDocument();
});
