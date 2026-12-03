import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../test/render";
import VideoLabPage from "../../pages/VideoLabPage";
import type { Point } from "./landmarks";
import { panoramaMatrixAt } from "./panorama";
import type { PitchKeyframe } from "./pitch";
import { lineGround, lineMark, rectOfMatrix, toPlan, type LineName } from "./pitchLines";
import { HASH, M_TRUE, sampled, truth } from "./syntheticCamera.testdata";

/* Owner, 3 December 2026 (261108 U11 v Stoke): editing the pitch on the video, the lines did not sit
 * where the Lab drew the pitch. The editor opened on the nearest mark's lines, while the Lab drew
 * something else between marks. Here it opens on the pitch exactly as drawn at that moment.
 * Synthetic camera sampled five times a second for 8 s; no network. */
const JOB = "a".repeat(32);
const TIMES = Array.from({ length: 41 }, (_, i) => Math.round(i * 20) / 100);
const { data: DATA, motion: MOTION } = sampled(TIMES);
const G = lineGround(DATA)!, TRUE = rectOfMatrix(G, M_TRUE)!;
const planAt = (t: number, p: Point) => toPlan(G, panoramaMatrixAt(DATA, t)!, truth(t, p))!;
// 0 s: far touchline and left goal line placed, the right goal line a guess well out. 8 s: near touchline and right goal line placed.
const MARKS: PitchKeyframe[] = [
  lineMark(G, 0, { rect: { ...TRUE, right: TRUE.right + 1 }, touched: ["far", "left"], dots: { far: [planAt(0, [0.2, 1]), planAt(0, [0.6, 1])], left: [planAt(0, [0, 0.3]), planAt(0, [0, 0.8])] } })!,
  lineMark(G, 8, { rect: TRUE, touched: ["near", "right"], dots: { near: [planAt(8, [0.3, 0]), planAt(8, [0.8, 0])], right: [planAt(8, [1, 0.3]), planAt(8, [1, 0.8])] } })!,
];

function serve() {
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith("/_portal/api/me")) return Response.json({ csrf_token: "synthetic-csrf" });
    if (url.endsWith("/samples")) return Response.json([]);
    if (init?.method === "PUT" || init?.method === "POST") throw new Error(`unexpected ${init.method} ${url}`);
    if (url.endsWith("/review")) return Response.json({ revision: 1, source_sha256: HASH, events: [], identities: [], reviewed_intervals: [], review_complete: false, pitch_keyframes: MARKS });
    if (url.endsWith("camera_motion.json")) return Response.json(MOTION);
    if (url.endsWith("pitch_atlas.json")) return Response.json(DATA);
    if (url.endsWith("team_assignments.json")) return Response.json({ image_width: 1920, image_height: 1080, observations: [{ track_id: 2, time_s: 0, team_id: null, role: "unknown", image_box: [0.4, 0.5, 0.45, 0.7] }] });
    const job = { id: JOB, state: "complete", progress: 1, summary: { source_sha256: HASH, sampled_frames: 41, person_detections: 3, ball_detections: 0, unique_tracklets: 3, ball_observation_coverage: 0, football_events_confirmed: 0 }, artifacts: ["sample.mp4", "camera_motion.json", "team_assignments.json", "pitch_atlas.json", "pitch_atlas.jpg"] };
    if (url.endsWith("/jobs")) return Response.json([job]);
    if (url.endsWith(`/jobs/${JOB}`)) return Response.json(job);
    throw new Error(`unstubbed ${url}`);
  }));
}
beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const LABELS: Record<string, LineName> = { "Far touchline": "far", "Near touchline": "near", "Left goal line": "left", "Right goal line": "right", "Halfway line": "halfway" };
const off: Record<LineName, (p: Point) => number> = { far: p => p[1] - 1, near: p => p[1], left: p => p[0], right: p => p[0] - 1, halfway: p => p[0] - 0.5 };
/** The real pitch position of a picture point at a moment. */
function real(t: number, [x, y]: Point): Point {
  const pose = panoramaMatrixAt(DATA, t)!, m = [0, 1, 2].flatMap(r => [0, 1, 2].map(c => M_TRUE[r * 3] * pose[c] + M_TRUE[r * 3 + 1] * pose[3 + c] + M_TRUE[r * 3 + 2] * pose[6 + c]));
  const q = [0, 1, 2].map(r => m[r * 3] * x + m[r * 3 + 1] * y + m[r * 3 + 2]);
  return [q[0] / q[2], q[1] / q[2]];
}

it("opens between two marks with every line on the pitch as the Lab draws it there", async () => {
  serve(); renderWithProviders(<VideoLabPage />);
  const open = await screen.findByRole("button", { name: "Edit pitch on video" });
  const player = screen.getByLabelText("Match video") as HTMLVideoElement;
  player.currentTime = 4; fireEvent.timeUpdate(player);
  await userEvent.click(open);
  const lines = screen.getAllByLabelText(/ being edited$/).filter(e => e.tagName.toLowerCase() === "polyline");
  expect(lines.length).toBeGreaterThanOrEqual(4);
  for (const l of lines) {
    const line = LABELS[l.getAttribute("aria-label")!.replace(/ being edited$/, "")];
    const points = l.getAttribute("points")!.split(" ").map(p => p.split(",").map(Number)).map(([x, y]) => [x / 1600, y / 900] as Point);
    for (const p of points) expect(Math.abs(off[line](real(4, p))), `${line} at 4 s`).toBeLessThan(1e-4);
  }
});
