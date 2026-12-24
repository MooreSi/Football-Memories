import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders, stubFetch } from "../../test/render";
import AnalysedMatchPage from "../../pages/AnalysedMatchPage";

// Owner request 14 December 2026 (follow-up: "2D still not showing"): the analysed (Trial) match the
// library's Watch match opens is a Veo game with app analytics too. Its match stats and momentum read
// as a Hudl match's, and a 2D button after Match graphics shows the 2D match under the buttons while
// the video plays on. Synthetic data only.
vi.mock("../../api/hostedFlag", () => ({ HOSTED: true }));
const RECORD = "e".repeat(32), JOB = "a".repeat(32), BASE = `/_portal/api/analysed-matches/${RECORD}`;
const record = { id: RECORD, title: "261108 RJ vs Northgate CB", label: "Trial", veo_match_id: "veo-a", created_at: "2026-12-13T22:00:00Z",
  windows: [{ job_id: JOB, offset_s: 600, duration_s: 600, own_kit_index: 0 }], kit_runs: [], mine: true, shared_count: 1,
  // Veo's own events give corners 7-2 and nothing momentum weighs as Hudl does.
  match: { halves: [[0, 1500], [1800, 3300]], duration_s: 3300, team: "RJ", team_data: { stats: { corners: { own: 7, opponent: 2 } }, events: [] } } };
const version = { source_sha256: "f".repeat(64), review_revision: 1, possession: { own: 300, opponent: 100 },
  tags: [["chance", "own", 10], ["penalty_area_entry", "own", 12], ["corner", "opponent", 200]].map(([type, team, t], i) =>
    ({ id: `t${i}`, type, team, time_s: t, end_s: t, track_id: null, evidence: "Lab" })) };
const timeline = { segments: [{ job_id: JOB, match_from: 600, match_to: 1200, run_from: 0, video_from: 0 }] };
const job = { id: JOB, state: "complete", progress: 1, artifacts: ["sample.mp4"], sample_id: "veo-x", created_at: "2026-12-13T20:00:00Z" };
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

function open() {
  stubFetch({ "/_portal/api/analysed-matches": [record], [`${BASE}/jobs/${JOB}/library-analytics`]: version, [`${BASE}/media/timeline.json`]: timeline,
    [`${BASE}/jobs/${JOB}`]: job, [`${BASE}/samples`]: [], "/api/notes": [], "/api/settings/home-teams": { hudl: null, veo: null } });
  renderWithProviders(<Routes><Route path="/analysed/:id" element={<AnalysedMatchPage />} /></Routes>, `/analysed/${RECORD}`);
}

it("reads the match stats and momentum from the app's analytics, as on a Hudl match", async () => {
  open();
  expect(await screen.findByRole("img", { name: "Match timeline" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("tab", { name: "Match Stats" }));
  const key = screen.getByRole("group", { name: "Key match stats" });
  expect(within(key).getByLabelText("Possession: RJ 75%, Opponent 25%")).toBeInTheDocument();
  expect(within(key).getByLabelText("Chances: RJ 1, Opponent 0")).toBeInTheDocument();
  expect(within(key).queryByLabelText("Corners: RJ 7, Opponent 2")).toBeNull();
});

it("shows and hides the 2D match under the player's buttons, after Match graphics and before Full screen", async () => {
  open();
  const button = await screen.findByRole("button", { name: "2D" });
  const order = screen.getAllByRole("button").map(b => b.getAttribute("aria-label") ?? b.textContent?.trim());
  expect(order.indexOf("Match graphics")).toBeLessThan(order.indexOf("2D"));
  expect(order.indexOf("2D")).toBeLessThan(order.indexOf("Full screen"));
  expect(screen.queryByRole("region", { name: "2D match" })).toBeNull();
  const video = document.querySelector("video");
  await userEvent.click(button);
  expect(button).toHaveAttribute("aria-pressed", "true");
  const panel = screen.getByRole("region", { name: "2D match" });
  expect(panel.compareDocumentPosition(screen.getByRole("img", { name: "Match timeline" })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  await userEvent.click(button);
  expect(screen.queryByRole("region", { name: "2D match" })).toBeNull();
  expect(document.querySelector("video")).toBe(video);
});
