import { screen } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders, stubFetch } from "../test/render";
import { OpponentsPage } from "./OpponentsPage";
import { ReportPage } from "./ReportPage";

// Spec 1730: Stats and Opponents read Veo where only a Veo login is saved, though Hudl is shown (nothing is hidden here).
const H = "http://127.0.0.1:8766";
const account = (configured: boolean) => ({ configured, state: "idle", busy: false, message: "", summary: null });
const veo = (id: string, title: string, ours: number, theirs: number) => ({
  id, source: "veo", title, age_group: "Unclassified", season_label: "2026/27", available: true, score: { ours, theirs }, moments: [], team_data: null });
function stub(hudl: boolean) {
  stubFetch({
    [`${H}/library`]: [], [`${H}/account`]: account(hudl), [`${H}/veo/account`]: account(true),
    [`${H}/veo/library`]: [veo("v1", "261108 RJ vs Northgate CB", 4, 2), veo("v2", "261101 RJ vs Town", 1, 1), veo("v3", "261025 RJ vs City", 0, 2)],
    "/api/settings/home-teams": { hudl: null, veo: "RJ" }, "/api/preferences": { primary_player_id: null }, "/api/players": [], "/api/scores": {},
  });
}
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

it("builds the season report from Veo where only a Veo login is saved", async () => {
  stub(false);
  renderWithProviders(<Routes><Route path="/report/season" element={<ReportPage kind="season" />} /></Routes>, "/report/season");
  const card = await screen.findByRole("img", { name: /2026\/27/ });
  expect(card).toHaveTextContent("W1 D1 L1");
  expect(card.querySelector('[data-record="PLAYED"]')).toHaveTextContent("3");
});
it("lists opponents from Veo where only a Veo login is saved", async () => {
  stub(false);
  renderWithProviders(<Routes><Route path="/opponents" element={<OpponentsPage />} /></Routes>, "/opponents");
  expect(await screen.findByRole("combobox", { name: "Club" })).toHaveValue("RJ");
  expect(screen.getByRole("list", { name: "Opponents" })).toHaveTextContent("Northgate CB");
});
it("leaves Opponents on Hudl where a Hudl login is saved", async () => {
  stub(true);
  renderWithProviders(<Routes><Route path="/opponents" element={<OpponentsPage />} /></Routes>, "/opponents");
  await vi.waitFor(() => expect(screen.queryByRole("progressbar")).toBeNull());
  await new Promise(r => setTimeout(r, 300));
  expect(screen.queryByRole("combobox", { name: "Club" })).toBeNull();
});
