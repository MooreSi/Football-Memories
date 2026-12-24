import { screen, waitFor } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders, stubFetch } from "../../test/render";
import AnalysedMatchPage from "../../pages/AnalysedMatchPage";

// Spec 1540: a moment in Player Lab opens the match there (?t= in match seconds). Synthetic data only.
vi.mock("../../api/hostedFlag", () => ({ HOSTED: true }));
const RECORD = "e".repeat(32), JOB = "a".repeat(32), BASE = `/_portal/api/analysed-matches/${RECORD}`;
const record = { id: RECORD, title: "261108 RJ vs Northgate CB", label: "Trial", veo_match_id: "veo-a", created_at: "2026-12-13T22:00:00Z",
  windows: [{ job_id: JOB, offset_s: 600, duration_s: 600, own_kit_index: 0 }], kit_runs: [], mine: true, match: { halves: [[0, 1500]], duration_s: 1500, team: "RJ", team_data: { stats: {}, events: [] } } };
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
function open(query: string) {
  vi.spyOn(HTMLMediaElement.prototype, "readyState", "get").mockReturnValue(4);
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  stubFetch({ "/_portal/api/analysed-matches": [record], [`${BASE}/jobs/${JOB}/library-analytics`]: { source_sha256: "f".repeat(64), review_revision: 1, tags: [] },
    [`${BASE}/media/timeline.json`]: { segments: [{ job_id: JOB, match_from: 600, match_to: 1200, run_from: 0, video_from: 0 }] },
    [`${BASE}/jobs/${JOB}`]: { id: JOB, state: "complete", progress: 1, artifacts: ["sample.mp4"], sample_id: "veo-x" }, [`${BASE}/samples`]: [], "/api/notes": [], "/api/settings/home-teams": { hudl: null, veo: null } });
  renderWithProviders(<Routes><Route path="/analysed/:id" element={<AnalysedMatchPage />} /></Routes>, `/analysed/${RECORD}${query}`);
  return screen.findByLabelText<HTMLVideoElement>("Match video");
}

it("opens at the moment asked for, a little before it", async () => {
  const video = await open("?t=700");
  await waitFor(() => expect(video.currentTime).toBe(97));
});
it("opens at the start with no moment, or one that is not a number", async () => {
  expect((await open("?t=soon")).currentTime).toBe(0);
});
