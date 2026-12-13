import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithProviders, stubFetch } from "../../test/render";
import { VeoMatchFull } from "../../pages/VeoMatchFullPage";
import { setHostedPermissions } from "../../api/hostedPermissions";

// App spec 1280: Veo's own match page lists the app's analytics apart from Veo's moments when the
// match has a published analysis. Synthetic data only.
vi.mock("../../api/hostedFlag", () => ({ HOSTED: true }));
// Hosted, the helper is this library's /helper and Veo needs the owner's permission.
const H = `${window.location.origin}/helper`, RECORD = "e".repeat(32), JOB = "a".repeat(32);
const match = {
  id: "veo-a", source: "veo", title: "261108 RJ vs Northgate CB", age_group: "U11", season_label: "2026/27",
  available: true, duration_s: 3300, score: { ours: 2, theirs: 1 }, halves: [[0, 1500], [1800, 3300]],
  moments: [{ id: "h2", category: "GOAL", time_s: 300, duration_s: 20 }],
};
const CONNECTIONS = { wording: "", hudl: { confirmed_at: null }, veo: { confirmed_at: "2026-12-01T00:00:00Z" } };
const record = { id: RECORD, title: match.title, label: "Trial", veo_match_id: "veo-a", created_at: "2026-12-13T22:00:00Z",
  windows: [{ job_id: JOB, offset_s: 600, duration_s: 600, own_kit_index: 1 }], kit_runs: [], match: { halves: match.halves }, mine: true, shared_count: 1 };
const moments = { version: 1, moments: [{ type: "CORNER KICK", side: "opponent", time_s: 40, source_time_s: 640, score: 0.7 }] };
beforeEach(() => setHostedPermissions({ hudl: false, veo: true }));
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

it("lists the app's analytics apart from Veo's highlights, in match time, and plays from there", async () => {
  stubFetch({ [`${H}/veo/library`]: [match], [`${H}/veo/account`]: { configured: true, busy: false, state: "ready", message: "", summary: null, match_id: "veo-a", stream_url: `${H}/veo/stream/tok` },
    "/_portal/api/analysed-matches": [record], [`/_portal/api/analysed-matches/${RECORD}/jobs/${JOB}/files/match_moments.json`]: moments,
    "/api/settings/home-teams": { hudl: null, veo: null }, "/api/notes": [], "/_portal/api/connections": CONNECTIONS });
  renderWithProviders(<VeoMatchFull id="veo-a" />);
  const app = await screen.findByRole("list", { name: "App analytics" });
  // Window at 10:00, moment 40 s in, and the window's kit 1 is ours: the opponent's corner is ours.
  const row = within(app).getByText("OUR CORNER KICK");
  expect(within(app).getByText("10:40")).toBeInTheDocument();
  expect(screen.getByRole("list", { name: "Veo highlights" })).not.toHaveTextContent("CORNER");
  expect(screen.getByRole("link", { name: /Open the analysed match \(Trial\)/ })).toHaveAttribute("href", `/analysed/${RECORD}`);
  const video = await screen.findByLabelText("Veo match video") as HTMLVideoElement;
  Object.defineProperty(video, "readyState", { configurable: true, value: 4 });
  await userEvent.click(row);
  expect(video.currentTime).toBe(637);
});

it("shows no app list when the match has no published analysis", async () => {
  const calls = stubFetch({ [`${H}/veo/library`]: [match], [`${H}/veo/account`]: { configured: true, busy: false, state: "ready", message: "", summary: null, match_id: "veo-a", stream_url: `${H}/veo/stream/tok` },
    "/_portal/api/analysed-matches": [], "/api/settings/home-teams": { hudl: null, veo: null }, "/api/notes": [], "/_portal/api/connections": CONNECTIONS });
  renderWithProviders(<VeoMatchFull id="veo-a" />);
  await screen.findByRole("list", { name: "Veo highlights" });
  await vi.waitFor(() => expect(calls).toContain("/_portal/api/analysed-matches"));
  expect(screen.queryByRole("list", { name: "App analytics" })).toBeNull();
});
