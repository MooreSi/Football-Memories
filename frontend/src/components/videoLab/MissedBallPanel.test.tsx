import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../test/render";
import VideoLabPage from "../../pages/VideoLabPage";
import { MissedBallPanel } from "./MissedBallPanel";

// Spec 970: send the moments the Lab has no ball at to the worker, to be cut into frames for labelling.
const JOB = "a".repeat(32), OTHER = "9".repeat(32), REQ = "f".repeat(32);
const seen = (...times: number[]) => times.map(time_s => ({ time_s, x: 0.5, y: 0.5, r: 0.005 }));
type Call = { url: string; init?: RequestInit };
type Req = { id: string; kind: string; job_id?: string; state: string; set_id?: string; error?: string; created_at?: string };

function serve(requests: Req[] = [], refuse?: Response) {
  const calls: Call[] = [];
  const held = [...requests];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    if (url.endsWith("/_portal/api/me")) return Response.json({ csrf_token: "synthetic-csrf" });
    if (url.endsWith("/training/ball-frames") && init?.method === "POST") {
      if (refuse) return refuse;
      held.unshift({ id: REQ, kind: "ball-frames", job_id: JOB, state: "queued", created_at: "2026-12-03T15:00:00Z" });
      return Response.json({ id: REQ, state: "queued", kind: "ball-frames" }, { status: 202 });
    }
    if (url.endsWith("/training")) return Response.json({ requests: held, models: [] });
    if (url.endsWith("/samples")) return Response.json([]);
    if (url.endsWith("detections.jsonl")) return new Response([0, 0.5, 1, 4, 4.5, 5].map(t => JSON.stringify({ time_s: t, detections: [{ kind: "ball", box: [950, 530, 970, 550], score: 0.8 }] })).join("\n"));
    const job = { id: JOB, state: "complete", progress: 1, summary: { source_sha256: "c".repeat(64), sampled_frames: 6, person_detections: 0, ball_detections: 6, unique_tracklets: 0, ball_observation_coverage: 1, football_events_confirmed: 0 }, artifacts: ["sample.mp4", "detections.jsonl"] };
    if (url.endsWith("/jobs")) return Response.json([job]);
    if (url.endsWith(`/jobs/${JOB}`)) return Response.json(job);
    if (url.endsWith("/review")) return Response.json({ revision: 1, source_sha256: "c".repeat(64), events: [], identities: [], reviewed_intervals: [], review_complete: false });
    return Response.json({ detail: `unstubbed ${url}` }, { status: 599 });
  }));
  return calls;
}
const posted = (calls: Call[]) => calls.filter(c => c.url.endsWith("/training/ball-frames")).map(c => JSON.parse(c.init?.body as string) as { job_id: string; times: number[] });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it("says how many moments have no ball and sends them for this run, in time order", async () => {
  const calls = serve();
  renderWithProviders(<MissedBallPanel jobId={JOB} ball={seen(0, 6, 8, 9.6)} onClose={() => undefined} />);
  const panel = screen.getByRole("region", { name: "Mark missed balls" });
  expect(panel).toHaveTextContent("no ball at 9 moments of this clip");
  await userEvent.click(await within(panel).findByRole("button", { name: "Cut 9 frames to label" }));
  await waitFor(() => expect(posted(calls)).toHaveLength(1));
  expect(posted(calls)[0]).toEqual({ job_id: JOB, times: [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5, 8.8] });
  const post = calls.find(c => c.url.endsWith("/training/ball-frames"))!;
  expect((post.init!.headers as Record<string, string>)["X-CSRF-Token"]).toBe("synthetic-csrf");
  expect(await within(panel).findByText(/Waiting for the worker/)).toBeInTheDocument();
  expect(within(panel).queryByRole("button", { name: /^Cut/ })).toBeNull(); // nothing left to send
  expect(panel).toHaveTextContent("Every moment without a ball has been sent");
});

it("links a finished request to its frames and lists only this run's requests", async () => {
  serve([
    { id: "1".repeat(32), kind: "ball-frames", job_id: JOB, state: "complete", set_id: "1".repeat(32), created_at: "2026-12-03T14:00:00Z" },
    { id: "2".repeat(32), kind: "ball-frames", job_id: JOB, state: "failed", error: "The run is not available.", created_at: "2026-12-03T13:00:00Z" },
    { id: "3".repeat(32), kind: "ball-frames", job_id: OTHER, state: "running" },
    { id: "4".repeat(32), kind: "ball-set", job_id: JOB, state: "queued" },
  ]);
  renderWithProviders(<MissedBallPanel jobId={JOB} ball={seen(0, 3)} onClose={() => undefined} />);
  const panel = screen.getByRole("region", { name: "Mark missed balls" });
  const rows = await within(panel).findAllByRole("listitem");
  expect(rows).toHaveLength(2);
  expect(within(rows[0]).getByRole("link", { name: "Label these frames" })).toHaveAttribute("href", `/video-lab/labels?set=${"1".repeat(32)}`);
  expect(rows[1]).toHaveTextContent("Failed: The run is not available.");
});

it("sends the next sixty after a batch was sent, and a failed request does not count as sent", async () => {
  const calls = serve([
    { id: "1".repeat(32), kind: "ball-frames", job_id: JOB, state: "complete", set_id: "1".repeat(32) },
    { id: "2".repeat(32), kind: "ball-frames", job_id: JOB, state: "failed" },
    { id: "3".repeat(32), kind: "ball-frames", job_id: OTHER, state: "complete", set_id: "3".repeat(32) },
  ]);
  renderWithProviders(<MissedBallPanel jobId={JOB} ball={seen(0, 150)} onClose={() => undefined} />);
  const panel = screen.getByRole("region", { name: "Mark missed balls" });
  await userEvent.click(await within(panel).findByRole("button", { name: "Cut the next 60 frames" }));
  await waitFor(() => expect(posted(calls)).toHaveLength(1));
  const times = posted(calls)[0].times;
  expect(times).toHaveLength(60);
  // The first batch took thirty from each end of the stretch; the next takes the thirty inside each.
  expect([times[0], times[29], times[30], times[59]]).toEqual([30.5, 59.5, 90.5, 119.5]);
});

it("offers nothing to cut when the path has a ball all through", async () => {
  const calls = serve();
  renderWithProviders(<MissedBallPanel jobId={JOB} ball={seen(0, 0.5, 1, 1.5)} onClose={() => undefined} />);
  const panel = screen.getByRole("region", { name: "Mark missed balls" });
  expect(panel).toHaveTextContent("no stretch of a second and a half without a ball");
  expect(within(panel).queryByRole("button", { name: /^Cut/ })).toBeNull();
  expect(posted(calls)).toEqual([]);
});

it("says why when the gateway refuses, and closes on Close", async () => {
  serve([], Response.json({ detail: "That is already waiting or running." }, { status: 409 }));
  const onClose = vi.fn();
  renderWithProviders(<MissedBallPanel jobId={JOB} ball={seen(0, 3)} onClose={onClose} />);
  const panel = screen.getByRole("region", { name: "Mark missed balls" });
  await userEvent.click(await within(panel).findByRole("button", { name: "Cut 3 frames to label" }));
  expect(await within(panel).findByRole("alert")).toHaveTextContent("That is already waiting or running.");
  await userEvent.click(within(panel).getByRole("button", { name: "Close" }));
  expect(onClose).toHaveBeenCalled();
});

it("opens from the Lab's playback bar on a run with a ball path and sends that run's moments", async () => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
  const calls = serve();
  renderWithProviders(<VideoLabPage />);
  expect(screen.queryByRole("region", { name: "Mark missed balls" })).toBeNull();
  await userEvent.click(await screen.findByRole("button", { name: "Mark missed balls" }));
  const panel = screen.getByRole("region", { name: "Mark missed balls" });
  await userEvent.click(await within(panel).findByRole("button", { name: "Cut 3 frames to label" }));
  await waitFor(() => expect(posted(calls)).toEqual([{ job_id: JOB, times: [1.5, 2.5, 3.5] }]));
  await userEvent.click(within(panel).getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("region", { name: "Mark missed balls" })).toBeNull();
});
