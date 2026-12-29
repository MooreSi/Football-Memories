import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders, stubFetch } from "../../test/render";
import AnalysedMatchPage from "../../pages/AnalysedMatchPage";

// Owner request 29 December 2026: a jump while paused into another part of the match rings the people
// of that moment, without pressing play. Synthetic data only.
vi.mock("../../api/hostedFlag", () => ({ HOSTED: true }));
const RECORD = "e".repeat(32), ONE = "a".repeat(32), TWO = "b".repeat(32), BASE = `/_portal/api/analysed-matches/${RECORD}`;
const record = { id: RECORD, title: "261108 RJ vs Northgate CB", label: "Trial", veo_match_id: "veo-a", created_at: "2026-12-13T22:00:00Z",
  windows: [ONE, TWO].map((job_id, i) => ({ job_id, offset_s: 600 + i * 580, duration_s: 600, own_kit_index: 0 })), kit_runs: [], mine: true, shared_count: 1,
  match: { halves: [[0, 1500], [1800, 3300]], duration_s: 3300, team: "RJ", team_data: { stats: {}, events: [] } } };
// The second part's own time starts 20 s before the match video takes it up: its time 0 is at 580 s.
const timeline = { segments: [{ job_id: ONE, match_from: 600, match_to: 1200, run_from: 0, video_from: 0 }, { job_id: TWO, match_from: 1200, match_to: 1780, run_from: 20, video_from: 600 }] };
const job = (id: string) => ({ id, state: "complete", progress: 1, artifacts: ["sample.mp4", "team_assignments.json"], sample_id: "veo-x", created_at: "2026-12-13T20:00:00Z" });
/** Different people early (0 to 60 s) and late (200 to 260 s) in a part, by its own time. */
const people = (early: number, late: number) => ({ image_width: 1920, image_height: 1080, observations: [[early, 0], [late, 200]].flatMap(([track_id, from]) =>
  Array.from({ length: 121 }, (_, i) => ({ track_id, time_s: from + i / 2, team_id: null, role: "unknown", image_box: [0.4, 0.4, 0.45, 0.6] }))) });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); localStorage.clear(); });

async function open() {
  stubFetch({ "/_portal/api/analysed-matches": [record], [`${BASE}/media/timeline.json`]: timeline, [`${BASE}/samples`]: [], "/api/notes": [], "/api/settings/home-teams": { hudl: null, veo: null },
    ...Object.fromEntries([ONE, TWO].flatMap(id => [[`${BASE}/jobs/${id}`, job(id)], [`${BASE}/jobs/${id}/library-analytics`, { source_sha256: "f".repeat(64), review_revision: 1, tags: [] }]])),
    [`${BASE}/jobs/${ONE}/files/team_assignments.json`]: people(1, 2), [`${BASE}/jobs/${TWO}/files/team_assignments.json`]: people(3, 4) });
  renderWithProviders(<Routes><Route path="/analysed/:id" element={<AnalysedMatchPage />} /></Routes>, `/analysed/${RECORD}`);
  const video = await screen.findByLabelText<HTMLVideoElement>("Match video");
  Object.defineProperty(video, "currentTime", { value: 0, configurable: true, writable: true });
  return video;
}
/** The browser's own bar, moved while the video is paused. */
const jump = (video: HTMLVideoElement, to: number) => act(() => { video.currentTime = to; fireEvent.seeked(video); });
const ringed = () => screen.queryAllByRole("button", { name: /^Person \d+:/ }).map(b => Number(/\d+/.exec(b.getAttribute("aria-label")!)![0]));

it("rings the people of the moment after a paused jump into another part, and back", async () => {
  const video = await open();
  jump(video, 30);
  await waitFor(() => expect(ringed()).toEqual([1]));
  jump(video, 610); // 30 s into the second part
  await waitFor(() => expect(ringed()).toEqual([3]));
  jump(video, 810); // 230 s into it
  await waitFor(() => expect(ringed()).toEqual([4]));
  jump(video, 230); // back into the first
  await waitFor(() => expect(ringed()).toEqual([2]));
  expect(video.currentTime).toBe(230);
});
