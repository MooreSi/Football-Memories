import { screen } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders, stubFetch } from "../test/render";
import { PlayerPage } from "./PlayerPage";

// Spec 1730: Hudl's permission box ticked (so Hudl is "shown") but nobody signed in to Hudl, and Veo signed in:
// My Player takes the details by hand, as it does with Hudl hidden. Synthetic data only.
const H = "http://127.0.0.1:8766";
const account = (configured: boolean) => ({ configured, state: "idle", busy: false, message: "", summary: null });
function renderPage(hudl: boolean, veo: boolean, library: unknown[] = []) {
  stubFetch({
    "/api/preferences": { primary_player_id: null }, "/api/players": [], "/api/players/tagged-codes": [], "/api/settings/home-teams": { hudl: null, veo: "Riverside Juniors" },
    [`${H}/account`]: account(hudl), [`${H}/veo/account`]: account(veo), [`${H}/library`]: library,
    [`${H}/veo/library`]: [{ id: "a", source: "veo", title: "261108 Hill Town vs Northgate", age_group: "U11", available: true }],
  });
  return renderWithProviders(<Routes><Route path="/player" element={<PlayerPage />} /></Routes>, "/player");
}
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

it("takes the details by hand where only a Veo login is saved, though Hudl is shown", async () => {
  renderPage(false, true);
  expect(await screen.findByRole("region", { name: "Add your player" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Add your player", level: 1 })).toBeInTheDocument();
  expect(screen.queryByRole("region", { name: "Choose from video tags" })).toBeNull();
  expect(screen.queryByText(/import a match with a tags file/)).toBeNull();
});
it("never shows the Hudl picker first while the answer is on its way", async () => {
  renderPage(false, true);
  const seen: boolean[] = [];
  const watch = new MutationObserver(() => seen.push(!!screen.queryByRole("region", { name: "Choose from video tags" })));
  watch.observe(document.body, { childList: true, subtree: true });
  await screen.findByRole("region", { name: "Add your player" });
  watch.disconnect();
  expect(seen).not.toContain(true);
});
it("keeps the Hudl tag picker where a Hudl login is saved", async () => {
  renderPage(true, true);
  expect(await screen.findByRole("region", { name: "Choose from video tags" })).toBeInTheDocument();
  expect(screen.queryByRole("region", { name: "Add your player" })).toBeNull();
});
it("keeps the Hudl tag picker where Hudl matches are in the library", async () => {
  renderPage(false, true, [{ id: "h1", title: "261108 RJ vs Northgate", age_group: "U11", season_label: "2026/27" }]);
  expect(await screen.findByRole("region", { name: "Choose from video tags" })).toBeInTheDocument();
  expect(screen.queryByRole("region", { name: "Add your player" })).toBeNull();
});
it("keeps the Hudl tag picker where neither login is saved", async () => {
  renderPage(false, false);
  expect(await screen.findByRole("region", { name: "Choose from video tags" })).toBeInTheDocument();
  expect(screen.queryByRole("region", { name: "Add your player" })).toBeNull();
});
