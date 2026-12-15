import { screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithProviders, stubFetch } from "../../test/render";
import { VeoMatchFull } from "../../pages/VeoMatchFullPage";
import { setHostedPermissions } from "../../api/hostedPermissions";

// Spec 1330: a Veo match where Veo missed half-time comes from the helper with its second half put
// right; the page says why its score differs from Veo's. Synthetic data only.
vi.mock("../../api/hostedFlag", () => ({ HOSTED: true }));
const H = `${window.location.origin}/helper`;
const match = {
  id: "veo-a", source: "veo", title: "261213 NL vs Birmingham Rangers", age_group: "U11", season_label: "2026/27",
  available: true, duration_s: 3800, score: { ours: 0, theirs: 5 }, veo_score: { ours: 2, theirs: 3 },
  veo_sides_fixed: { from_s: 2210.2, reason: "Veo missed half-time" }, halves: [[2210, 3761]], moments: [],
  team_data: { stats: {}, events: [] },
};
const routes = {
  [`${H}/veo/library`]: [match], [`${H}/veo/account`]: { configured: true, busy: false, state: "ready", message: "", summary: null, match_id: "veo-a", stream_url: `${H}/veo/stream/tok` },
  "/_portal/api/analysed-matches": [], "/api/settings/home-teams": { hudl: null, veo: null }, "/api/notes": [],
  "/_portal/api/connections": { wording: "", hudl: { confirmed_at: null }, veo: { confirmed_at: "2026-12-01T00:00:00Z" } },
};
beforeEach(() => setHostedPermissions({ hudl: false, veo: true }));
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

it("shows the corrected score and what Veo showed", async () => {
  stubFetch(routes);
  renderWithProviders(<VeoMatchFull id="veo-a" />);
  expect(await screen.findByText("Veo missed half-time and had the teams the wrong way round after it; Veo showed 2–3.")).toBeInTheDocument();
  expect(screen.getByText("0–5")).toBeInTheDocument();
});

it("adds nothing to a match Veo read right", async () => {
  stubFetch({ ...routes, [`${H}/veo/library`]: [{ ...match, score: { ours: 2, theirs: 3 }, veo_score: undefined, veo_sides_fixed: undefined }] });
  renderWithProviders(<VeoMatchFull id="veo-a" />);
  expect(await screen.findByText("2–3")).toBeInTheDocument();
  expect(screen.queryByText(/Veo missed half-time/)).toBeNull();
});
