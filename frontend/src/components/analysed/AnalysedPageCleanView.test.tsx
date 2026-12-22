import { act, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import * as frameCapture from "../../lib/frameCapture";
import { renderWithProviders, stubFetch } from "../../test/render";
import AnalysedMatchPage from "../../pages/AnalysedMatchPage";

// Owner request 22 December 2026: on a library match the app analysed, turning Match graphics off
// keeps the score and the moment strap and takes everything else off the picture (the rings on the
// players, the ball marker, the moment's own graphic), so the game is clean. Synthetic data only.
vi.mock("../../api/hostedFlag", () => ({ HOSTED: true }));
const RECORD = "e".repeat(32), JOB = "a".repeat(32), BASE = `/_portal/api/analysed-matches/${RECORD}`;
const record = { id: RECORD, title: "261108 RJ vs Northgate CB", label: "Trial", veo_match_id: "veo-a", created_at: "2026-12-13T22:00:00Z",
  windows: [{ job_id: JOB, offset_s: 600, duration_s: 600, own_kit_index: 0 }], kit_runs: [], mine: true, shared_count: 1,
  match: { halves: [[0, 1500], [1800, 3300]], duration_s: 3300, team: "RJ", team_data: { stats: {}, events: [] } } };
const version = { source_sha256: "f".repeat(64), review_revision: 1, possession: { own: 300, opponent: 100 },
  tags: [{ id: "t0", type: "chance", team: "own", time_s: 10, end_s: 10, track_id: null, evidence: "Lab" }] };
const timeline = { segments: [{ job_id: JOB, match_from: 600, match_to: 1200, run_from: 0, video_from: 0 }] };
const job = { id: JOB, state: "complete", progress: 1, artifacts: ["sample.mp4", "team_assignments.json", "dense_tracks.json"], sample_id: "veo-x", created_at: "2026-12-13T20:00:00Z" };
const times = Array.from({ length: 41 }, (_, i) => 8 + i / 10);
const people = { image_width: 1920, image_height: 1080, observations: times.map(t => ({ track_id: 2, time_s: t, team_id: null, role: "unknown", image_box: [0.4, 0.4, 0.45, 0.6] })) };
const dense = { windows: [{ start_s: 8, end_s: 12 }], observations: people.observations.map(o => ({ ...o, linked: true })),
  balls: times.map((t, i) => ({ time_s: t, image_box: [0.46 + i * 0.004, 0.58, 0.468 + i * 0.004, 0.594], score: 0.9 })) };
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); localStorage.clear(); });

function open() {
  stubFetch({ "/_portal/api/analysed-matches": [record], [`${BASE}/jobs/${JOB}/library-analytics`]: version, [`${BASE}/media/timeline.json`]: timeline,
    [`${BASE}/jobs/${JOB}`]: job, [`${BASE}/samples`]: [], [`${BASE}/jobs/${JOB}/files/team_assignments.json`]: people, [`${BASE}/jobs/${JOB}/files/dense_tracks.json`]: dense,
    "/api/notes": [], "/api/settings/home-teams": { hudl: null, veo: null } });
  return renderWithProviders(<Routes><Route path="/analysed/:id" element={<AnalysedMatchPage />} /></Routes>, `/analysed/${RECORD}`);
}

/** The match with its chance at the playhead, the player ringed. */
async function openAtTheChance() {
  const page = open();
  const video = await screen.findByLabelText("Match video");
  Object.defineProperty(video, "currentTime", { value: 10.2, configurable: true, writable: true });
  act(() => { fireEvent.timeUpdate(video); });
  await screen.findByRole("group", { name: "Match graphic: RJ, Chance" });
  return page;
}
const score = () => screen.queryByRole("group", { name: /^Score: RJ 0, Northgate CB 0/ });
const strap = () => screen.queryByRole("group", { name: "Match graphic: RJ, Chance" });

it("keeps the score and the moment when Match graphics is off, and takes the player and ball markers away", async () => {
  await openAtTheChance();
  expect(await screen.findByRole("button", { name: /^Person 2:/ })).toBeInTheDocument();
  expect(await screen.findByRole("img", { name: "Ball" })).toBeInTheDocument();
  const toggle = screen.getByRole("button", { name: "Match graphics" });
  await userEvent.click(toggle);
  expect(toggle).toHaveAttribute("aria-pressed", "false");
  expect(score()).toBeInTheDocument();
  expect(strap()).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^Person/ })).toBeNull();
  expect(screen.queryByRole("img", { name: "Ball" })).toBeNull();
  // Nothing is left drawn on the picture: the only layer over it is the score and the strap.
  expect(document.querySelector("video")!.parentElement!.querySelectorAll("svg")).toHaveLength(0);
  await userEvent.click(toggle);
  expect(screen.getByRole("button", { name: /^Person 2:/ })).toBeInTheDocument();
  expect(screen.getByRole("img", { name: "Ball" })).toBeInTheDocument();
});

it("keeps the score and the moment in the screenshot with Match graphics off", async () => {
  const capture = vi.spyOn(frameCapture, "captureDrawing").mockResolvedValue({ blob: new Blob(["x"]), frame: true });
  vi.spyOn(frameCapture, "saveFile").mockImplementation(() => undefined);
  await openAtTheChance();
  await userEvent.click(screen.getByRole("button", { name: "Match graphics" }));
  await userEvent.click(screen.getByRole("button", { name: "Download screenshot" }));
  expect(String(capture.mock.calls[0][3])).toContain(">CHANCE<");
});

it("remembers the clean picture for analysed matches, without hiding the score on Hudl and Veo pages", async () => {
  const first = await openAtTheChance();
  await userEvent.click(screen.getByRole("button", { name: "Match graphics" }));
  first.unmount();
  await openAtTheChance();
  expect(screen.getByRole("button", { name: "Match graphics" })).toHaveAttribute("aria-pressed", "false");
  expect(score()).toBeInTheDocument();
  // Those pages' own switch (fm.matchGraphics) hides the score, so it must not be the one turned off here.
  expect(localStorage.getItem("fm.matchGraphics")).not.toBe("off");
});
