import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithProviders, stubFetch } from "../../test/render";
import { VeoMatchFull } from "../../pages/VeoMatchFullPage";
import { setHostedPermissions } from "../../api/hostedPermissions";

// Owner request 14 December 2026: a Veo match the app analysed shows its match stats and momentum as
// a Hudl match does, from the app's analytics, and a 2D button shows the match on a 2D pitch under
// the player's buttons while the video plays on. Synthetic data only.
vi.mock("../../api/hostedFlag", () => ({ HOSTED: true }));
const H = `${window.location.origin}/helper`, RECORD = "e".repeat(32), JOB = "a".repeat(32);
const BASE = `/_portal/api/analysed-matches/${RECORD}`;
// Veo's own figures say 7 corners to 2 and give no momentum events.
const match = {
  id: "veo-a", source: "veo", title: "261108 RJ vs Northgate CB", age_group: "U11", season_label: "2026/27",
  available: true, duration_s: 3300, score: { ours: 2, theirs: 1 }, halves: [[0, 1500], [1800, 3300]],
  moments: [{ id: "h2", category: "GOAL", time_s: 300, duration_s: 20 }],
  team_data: { stats: { corners: { own: 7, opponent: 2 } }, events: [] },
};
const CONNECTIONS = { wording: "", hudl: { confirmed_at: null }, veo: { confirmed_at: "2026-12-01T00:00:00Z" } };
const record = { id: RECORD, title: match.title, label: "Trial", veo_match_id: "veo-a", created_at: "2026-12-13T22:00:00Z",
  windows: [{ job_id: JOB, offset_s: 600, duration_s: 600, own_kit_index: 0 }], kit_runs: [], match: { halves: match.halves }, mine: true, shared_count: 1 };
const version = { source_sha256: "f".repeat(64), review_revision: 1, possession: { own: 300, opponent: 100 },
  tags: [["chance", "own", 10], ["penalty_area_entry", "own", 12], ["corner", "opponent", 200]].map(([type, team, t], i) =>
    ({ id: `t${i}`, type, team, time_s: t, end_s: t, track_id: null, evidence: "Lab" })) };
const routes = (published: unknown[]) => ({
  [`${H}/veo/library`]: [match], [`${H}/veo/account`]: { configured: true, busy: false, state: "ready", message: "", summary: null, match_id: "veo-a", stream_url: `${H}/veo/stream/tok` },
  "/_portal/api/analysed-matches": published, [`${BASE}/jobs/${JOB}/library-analytics`]: version,
  "/api/settings/home-teams": { hudl: null, veo: null }, "/api/notes": [], "/_portal/api/connections": CONNECTIONS,
});
beforeEach(() => setHostedPermissions({ hudl: false, veo: true }));
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

it("reads the match stats and momentum from the app's analytics, as on a Hudl match", async () => {
  stubFetch(routes([record]));
  renderWithProviders(<VeoMatchFull id="veo-a" />);
  // Veo's team events give no momentum; the app's chance and entry do.
  expect(await screen.findByRole("img", { name: "Match timeline" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("tab", { name: "Match Stats" }));
  const key = screen.getByRole("group", { name: "Key match stats" });
  expect(within(key).getByLabelText("Possession: Us 75%, Opponent 25%")).toBeInTheDocument();
  expect(within(key).getByLabelText("Chances: Us 1, Opponent 0")).toBeInTheDocument();
  expect(within(key).getByLabelText("Corners: Us 0, Opponent 1")).toBeInTheDocument();
  expect(within(key).queryByLabelText("Corners: Us 7, Opponent 2")).toBeNull();
});

it("keeps Veo's own figures on a match the app has not analysed, with no 2D button", async () => {
  stubFetch(routes([]));
  renderWithProviders(<VeoMatchFull id="veo-a" />);
  await screen.findByLabelText("Veo match video");
  await userEvent.click(await screen.findByRole("tab", { name: "Match Stats" }));
  expect(within(screen.getByRole("group", { name: "Key match stats" })).getByLabelText("Corners: Us 7, Opponent 2")).toBeInTheDocument();
  expect(screen.queryByRole("img", { name: "Match timeline" })).toBeNull();
  expect(screen.queryByRole("button", { name: "2D" })).toBeNull();
});

it("shows and hides the 2D match under the player's buttons, after Match graphics and before Full screen, and the video plays on", async () => {
  const calls = stubFetch(routes([record]));
  renderWithProviders(<VeoMatchFull id="veo-a" />);
  const video = await screen.findByLabelText("Veo match video") as HTMLVideoElement;
  await screen.findByRole("img", { name: "Match timeline" });
  const button = screen.getByRole("button", { name: "2D" });
  const order = screen.getAllByRole("button").map(b => b.getAttribute("aria-label") ?? b.textContent?.trim());
  expect(order.indexOf("Match graphics")).toBeLessThan(order.indexOf("2D"));
  expect(order.indexOf("2D")).toBeLessThan(order.indexOf("Full screen"));
  expect(button).toHaveAttribute("aria-pressed", "false");
  expect(screen.queryByRole("region", { name: "2D match" })).toBeNull();

  await userEvent.click(button);
  expect(button).toHaveAttribute("aria-pressed", "true");
  const panel = screen.getByRole("region", { name: "2D match" });
  // Above the momentum bar.
  expect(panel.compareDocumentPosition(screen.getByRole("img", { name: "Match timeline" })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  // Before the analysed part (10:00 to 20:00) there is nothing to draw.
  expect(panel).toHaveTextContent("No 2D pitch at 0:00");
  // In the part, the part's run is loaded for its pitch.
  video.currentTime = 700;
  fireEvent.timeUpdate(video);
  await vi.waitFor(() => expect(calls).toContain(`${BASE}/jobs/${JOB}`));
  // The same video element: toggling does not restart the video.
  await userEvent.click(button);
  expect(screen.queryByRole("region", { name: "2D match" })).toBeNull();
  expect(screen.getByLabelText("Veo match video")).toBe(video);
});
