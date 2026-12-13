import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../test/render";
import VideoLabPage from "../../pages/VideoLabPage";

/* Spec 980 on the page itself. Synthetic runs only; nothing talks to Hudl.
 * Run B: our labelled player runs along the halfway line with the ball at his feet for 4 s (the
 * pitch reader gives our team the ball). Run A: made from a Hudl match, with Hudl's tags. */
const sha = "e".repeat(64);
const B = "b".repeat(32), A = "a".repeat(32);
const WHOLE = [{ time_s: 0, corners: [[0, 1], [1, 1], [1, 0], [0, 0]] }];
const STILL = { times: [0, 5, 10], steps: [[1, 0, 0, 0, 1, 0, 0, 0, 1], [1, 0, 0, 0, 1, 0, 0, 0, 1]], cuts: [false, false] };
const TIMES = Array.from({ length: 13 }, (_, i) => i / 3);
const RUN = TIMES.map(t => ({ track_id: 2, time_s: t, team_id: null, role: "unknown", image_box: [0.39 + 0.05 * t, 0.4, 0.41 + 0.05 * t, 0.5] }));
const BALLS = TIMES.map(t => JSON.stringify({ time_s: t, detections: [{ kind: "ball", box: [768 + 96 * t - 5, 530, 768 + 96 * t + 5, 540], score: 0.9 }] })).join("\n");
const MOMENTS = [
  { id: "t1", category: "RIVERSIDE ROVERS POSSESSION", time_s: 100, duration_s: 20 },
  { id: "t2", category: "OPPOSITION POSSESSION", time_s: 120, duration_s: 10 },
  { id: "t3", category: "OPPOSITION THROW", time_s: 140, duration_s: 15 },
];

/** Run C: match moments from the model, with only the opponent's kit taught (their labelled player in orange). */
const C = "c".repeat(32);
const THEIRS = TIMES.map(t => ({ track_id: 7, time_s: t, team_id: null, role: "unknown", image_box: [0.6, 0.4, 0.62, 0.5], colour_lab: [140, 137, 97] }));
const MODEL = { version: 1, label_origin: "analytics_model", model_sha256: "d".repeat(64), kits_ab: [[150, 175], [137, 97]], own_ref_ab: null, moments: [
  { type: "SHOT", side: "own", time_s: 1, source_time_s: 101, score: 0.8, rule: null, label_origin: "analytics_model", confirmed: false },
  { type: "GOAL KICK", side: "opponent", time_s: 20, source_time_s: 120, score: 0.7, rule: null, label_origin: "analytics_model", confirmed: false },
] };

function serveMoments(labels: { track_id: number; team: string; role: string }[]) {
  const summary = { source_sha256: sha, source_offset_s: 100, sampled_frames: 13, person_detections: 13, ball_detections: 0, unique_tracklets: 1, ball_observation_coverage: 0, football_events_confirmed: 0 };
  const job = { id: C, state: "complete", progress: 1, summary, artifacts: ["sample.mp4", "team_assignments.json", "summary.json", "match_moments.json"] };
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method && init.method !== "GET") throw new Error(`unexpected ${init.method} ${url}`);
    if (url.endsWith("/_portal/api/me")) return Response.json({ csrf_token: "synthetic-csrf" });
    if (url.endsWith("/api/settings/home-teams")) return Response.json({ hudl: null, veo: null });
    if (url.endsWith("/samples")) return Response.json([]);
    if (url.endsWith("/jobs")) return Response.json([job]);
    if (url.endsWith(`/jobs/${C}`)) return Response.json(job);
    if (url.endsWith("/review")) return Response.json({ revision: 1, source_sha256: sha, events: [], identities: [], reviewed_intervals: [], review_complete: false, group_labels: [], rejected_suggestions: [], track_labels: labels });
    if (url.endsWith("team_assignments.json")) return Response.json({ image_width: 1920, image_height: 1080, observations: THEIRS });
    if (url.endsWith("match_moments.json")) return Response.json(MODEL);
    throw new Error(`unstubbed ${url}`);
  }));
}

function serve(kind: "pitch" | "hudl") {
  const summary = { source_sha256: sha, source_offset_s: 100, sampled_frames: 13, person_detections: 13, ball_detections: 13, unique_tracklets: 1, ball_observation_coverage: 1, football_events_confirmed: 0 };
  const job = kind === "pitch"
    ? { id: B, state: "complete", progress: 1, summary, artifacts: ["sample.mp4", "team_assignments.json", "camera_motion.json", "summary.json", "detections.jsonl"] }
    : { id: A, sample_id: `hudl-${A}`, match_title: "Riverside Rovers v Northgate", state: "complete", progress: 1, summary, artifacts: ["sample.mp4", "veo_tags.json", "team_assignments.json", "summary.json"] };
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method && init.method !== "GET") throw new Error(`unexpected ${init.method} ${url}`);
    if (url.endsWith("/_portal/api/me")) return Response.json({ csrf_token: "synthetic-csrf" });
    if (url === "http://127.0.0.1:8766/library") return Response.json([{ id: "M1", title: "010126 U11 v Northgate (H)", age_group: "U11", capture_key: "k1", tag_status: "synced", moments: MOMENTS }]);
    if (url.endsWith("/api/settings/home-teams")) return Response.json({ hudl: "Riverside Rovers", veo: null });
    if (url.endsWith("/samples")) return Response.json(kind === "hudl" ? [{ id: `hudl-${A}`, label: "Riverside Rovers v Northgate", duration_s: 120, source_offset_s: 100, hudl_match_id: "M1" }] : []);
    if (url.endsWith("/jobs")) return Response.json([job]);
    if (url.endsWith(`/jobs/${job.id}`)) return Response.json(job);
    if (url.endsWith("/review")) return Response.json({ revision: 1, source_sha256: sha, events: [], identities: [], reviewed_intervals: [], review_complete: false, group_labels: [], rejected_suggestions: [],
      ...(kind === "pitch" ? { track_labels: [{ track_id: 2, team: "own", role: "player" }], pitch_keyframes: WHOLE, pitch_size: { length_m: 100, width_m: 60 } } : { track_labels: [] }) });
    if (url.endsWith("veo_tags.json")) return Response.json({ events: [], highlights: [] });
    if (url.endsWith("team_assignments.json")) return Response.json({ image_width: 1920, image_height: 1080, observations: RUN });
    if (url.endsWith("camera_motion.json")) return Response.json(STILL);
    if (url.endsWith("detections.jsonl")) return new Response(BALLS);
    throw new Error(`unstubbed ${url}`);
  }));
}
/** Move the playhead as the browser would report it. */
function seek(time: number) {
  const video = screen.getByLabelText("Match video") as HTMLVideoElement;
  video.currentTime = time;
  fireEvent.timeUpdate(video);
}

beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it("the pill on the video follows the playhead: the entry, then nothing while only possession runs (spec 1270)", async () => {
  serve("pitch"); renderWithProviders(<VideoLabPage />);
  expect(await screen.findByLabelText("Analytics now: Our team, Midfield third entry")).toBeInTheDocument();
  seek(3);
  expect(screen.getByLabelText("Analytics now: no call")).toBeInTheDocument();
  seek(100);
  expect(screen.getByLabelText("Analytics now: no call")).toBeInTheDocument();
  // No club tags on this run: nothing under the app's pill.
  expect(screen.queryByLabelText(/^(Hudl|Veo) tag now/)).toBeNull();
});

it("the switch draws the call on the video and takes it off again, leaving the pill", async () => {
  serve("pitch"); renderWithProviders(<VideoLabPage />);
  await screen.findByLabelText("Analytics now: Our team, Midfield third entry");
  const toggle = screen.getByRole("switch", { name: "Analytics graphics" });
  expect(toggle).toBeChecked();
  expect(screen.getByRole("img", { name: "Analytics graphic: Our team, Midfield third entry" })).toBeInTheDocument();
  await userEvent.click(toggle);
  expect(toggle).not.toBeChecked();
  expect(screen.queryByRole("img", { name: /^Analytics graphic/ })).toBeNull();
  expect(screen.getByLabelText("Analytics now: Our team, Midfield third entry")).toBeInTheDocument();
  await userEvent.click(toggle);
  expect(screen.getByRole("img", { name: "Analytics graphic: Our team, Midfield third entry" })).toBeInTheDocument();
  // Spec 1270: while only possession runs, nothing is drawn.
  seek(3);
  expect(screen.queryByRole("img", { name: /^Analytics graphic/ })).toBeNull();
});

it("an entry is drawn as its zone on the placed pitch", async () => {
  serve("pitch"); renderWithProviders(<VideoLabPage />);
  await screen.findByLabelText("Analytics now: Our team, Midfield third entry");
  const drawn = screen.getByRole("img", { name: "Analytics graphic: Our team, Midfield third entry" });
  // The pitch fills the picture here (corners at the frame's corners): the middle third is its middle third.
  const zone = drawn.querySelector("[data-graphic='zone'] polygon")!;
  const xs = zone.getAttribute("points")!.split(" ").map(p => Number(p.split(",")[0]));
  expect(Math.min(...xs)).toBeCloseTo(1920 / 3, 0);
  expect(Math.max(...xs)).toBeCloseTo((2 * 1920) / 3, 0);
});

it("on a run made from a Hudl match, Hudl's tag sits under the app's pill and follows the playhead", async () => {
  serve("hudl"); renderWithProviders(<VideoLabPage />);
  // This synthetic run has no pitch, so the app has nothing to call: it says so above Hudl's tag.
  expect(await screen.findByLabelText("Analytics now: no call")).toBeInTheDocument();
  // Hudl's possession is a statistic, never shown on the video (owner, 13 Dec 2026).
  expect(screen.queryByLabelText(/^Hudl tag now/)).toBeNull();
  seek(25);
  expect(screen.queryByLabelText(/^Hudl tag now/)).toBeNull();
  seek(45);
  expect(screen.getByLabelText("Hudl tag now: Opponent, Throw")).toBeInTheDocument();
  seek(70);
  expect(screen.queryByLabelText(/^Hudl tag now/)).toBeNull();
  // Nothing to draw without analytics: no switch that would do nothing.
  expect(screen.queryByRole("switch", { name: "Analytics graphics" })).toBeNull();
});

it("match moments take their teams from the opponent's kit when it is the only one taught", async () => {
  serveMoments([{ track_id: 7, team: "opponent", role: "player" }]); renderWithProviders(<VideoLabPage />);
  await screen.findByLabelText("Match video");
  // The model's first kit is not the orange one you taught as theirs, so it is ours.
  seek(1.5);
  expect(await screen.findByLabelText("Analytics now: Our team, Shot")).toBeInTheDocument();
  seek(21);
  expect(screen.getByLabelText("Analytics now: Opponent, Goal kick")).toBeInTheDocument();
});

it("with no kit taught, match moments are called without a team", async () => {
  serveMoments([]); renderWithProviders(<VideoLabPage />);
  await screen.findByLabelText("Match video");
  seek(1.5);
  expect(await screen.findByLabelText("Analytics now: Shot")).toBeInTheDocument();
});
