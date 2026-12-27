import { screen } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import type { PlayerProfile } from "../api/types";
import { renderWithProviders, stubFetch } from "../test/render";
import { PlayerHubPage } from "./PlayerHubPage";

// Spec 1730: the hub of a player typed in by hand fills in from Veo where only a Veo login is saved, though Hudl is shown.
const H = "http://127.0.0.1:8766";
const account = (configured: boolean) => ({ configured, state: "idle", busy: false, message: "", summary: null });
const profile: PlayerProfile = {
  id: 5, display_name: "Sam Example", shirt_number: "7", position: "Midfielder", club_name: "Riverside Juniors", card_style: "gold", photo_url: null,
  is_primary: true, totals: { matches: 0, moments: 0, unwatched: 0, favourites: 0 }, categories: [], teams: [], per_match: [], teammates: [],
  first_match_date: null, latest_match_date: null,
};
function renderHub(hudl: boolean) {
  stubFetch({
    "/api/players/5": profile, "/api/players/5/moments": { total: 0, items: [] }, "/api/scores": {}, "/api/settings/home-teams": { hudl: null, veo: null },
    [`${H}/account`]: account(hudl), [`${H}/veo/account`]: account(true), [`${H}/library`]: [],
    [`${H}/veo/library`]: [{ id: "a", source: "veo", title: "261108 RJ vs Northgate CB", age_group: "U11", season_label: "2026/27", available: true, score: { ours: 4, theirs: 2 } }],
  });
  return renderWithProviders(<Routes><Route path="/player/:id" element={<PlayerHubPage />} /></Routes>, "/player/5");
}
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

it("fills the hub from the club's Veo matches where only a Veo login is saved", async () => {
  renderHub(false);
  expect(await screen.findByRole("region", { name: "Team matches on Veo" })).toHaveTextContent("Northgate CB");
  expect(screen.getByRole("figure", { name: "Sam Example player card" })).toHaveTextContent("Team totals from Veo");
  expect(screen.queryByRole("region", { name: "Records and streaks" })).toBeNull();
});
it("leaves the hub as it was where a Hudl login is saved", async () => {
  renderHub(true);
  await screen.findByRole("region", { name: "Records and streaks" });
  expect(screen.queryByRole("region", { name: "Team matches on Veo" })).toBeNull();
  expect(screen.getByRole("figure", { name: "Sam Example player card" })).toHaveTextContent("Tag counts, not ratings");
});
