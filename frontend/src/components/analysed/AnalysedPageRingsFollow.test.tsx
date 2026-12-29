import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders, stubFetch } from "../../test/render";
import AnalysedMatchPage from "../../pages/AnalysedMatchPage";

// Owner request 29 December 2026: on the match page a ring moves with the camera between two looks. Synthetic data only.
vi.mock("../../api/hostedFlag", () => ({ HOSTED: true }));
const RECORD = "e".repeat(32), JOB = "a".repeat(32), BASE = `/_portal/api/analysed-matches/${RECORD}`;
const record = { id: RECORD, title: "261108 RJ vs Northgate CB", label: "Trial", veo_match_id: "veo-a", created_at: "2026-12-13T22:00:00Z",
  windows: [{ job_id: JOB, offset_s: 600, duration_s: 600, own_kit_index: 0 }], kit_runs: [], mine: true, shared_count: 1,
  match: { halves: [[0, 1500], [1800, 3300]], duration_s: 3300, team: "RJ", team_data: { stats: {}, events: [] } } };
const seen = (track_id: number, time_s: number, x: number) => ({ track_id, time_s, team_id: null, role: "unknown", image_box: [x - 0.02, 0.4, x + 0.02, 0.6] });
// The picture slides a tenth of its width a look; person 1 is lost after the second look.
const people = { image_width: 1920, image_height: 1080, observations: [seen(1, 10, 0.7), seen(1, 10.4, 0.6), seen(2, 10.8, 0.2)] };
const motion = { times: [10, 10.4, 10.8], steps: [[1, 0, -0.1, 0, 1, 0, 0, 0, 1], [1, 0, -0.1, 0, 1, 0, 0, 0, 1]], cuts: [false, false] };
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); localStorage.clear(); });

it("keeps a lost player's ring where the camera has taken him", async () => {
  stubFetch({ "/_portal/api/analysed-matches": [record], [`${BASE}/samples`]: [], "/api/notes": [], "/api/settings/home-teams": { hudl: null, veo: null },
    [`${BASE}/media/timeline.json`]: { segments: [{ job_id: JOB, match_from: 600, match_to: 1200, run_from: 0, video_from: 0 }] },
    [`${BASE}/jobs/${JOB}`]: { id: JOB, state: "complete", progress: 1, artifacts: ["sample.mp4", "team_assignments.json", "camera_motion.json"], sample_id: "veo-x" },
    [`${BASE}/jobs/${JOB}/library-analytics`]: { source_sha256: "f".repeat(64), review_revision: 1, tags: [] },
    [`${BASE}/jobs/${JOB}/files/team_assignments.json`]: people, [`${BASE}/jobs/${JOB}/files/camera_motion.json`]: motion });
  renderWithProviders(<Routes><Route path="/analysed/:id" element={<AnalysedMatchPage />} /></Routes>, `/analysed/${RECORD}`);
  const video = await screen.findByLabelText<HTMLVideoElement>("Match video");
  Object.defineProperty(video, "currentTime", { value: 10.6, configurable: true, writable: true });
  act(() => { fireEvent.seeked(video); });
  await screen.findByRole("button", { name: /^Person 1:/ });
  await waitFor(() => expect(Number(document.querySelector("video")!.parentElement!.querySelector("ellipse")!.getAttribute("cx")) / 1920).toBeCloseTo(0.55, 2));
});
