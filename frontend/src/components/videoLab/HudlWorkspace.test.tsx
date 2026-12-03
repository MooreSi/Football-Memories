import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../test/render";
import VideoLabPage from "../../pages/VideoLabPage";

// A run made from a Hudl match: the lab reads Hudl's own tags for the analysed window from the
// Hudl library the page already loads. Everything here is synthetic; nothing talks to Hudl.
const JOB = "a".repeat(32);
const sha = "f".repeat(64);
const SAMPLE = `hudl-${JOB}`;
let library: unknown = [];
let libraryStatus = 200;
let sampleRow: Record<string, unknown> = {};

const job = () => ({ id: JOB, sample_id: SAMPLE, match_title: "Riverside Rovers v Northgate", state: "complete", progress: 1,
  summary: { source_sha256: sha, source_offset_s: 100, sampled_frames: 3, person_detections: 3, ball_detections: 0, unique_tracklets: 3, ball_observation_coverage: 0, football_events_confirmed: 0 },
  artifacts: ["sample.mp4", "veo_tags.json", "team_assignments.json", "summary.json"] });
const MOMENTS = [
  { id: "t1", category: "RIVERSIDE ROVERS POSSESSION", time_s: 100, duration_s: 20 },
  { id: "t2", category: "OPPOSITION POSSESSION", time_s: 120, duration_s: 10 },
  { id: "t3", category: "OPPOSITION THROW", time_s: 140, duration_s: 15 },
  { id: "t4", category: "RIVERSIDE ROVERS THROW", time_s: 400, duration_s: 15 },
  { id: "t5", category: "Chris Demo", time_s: 150, duration_s: 8 },
  { id: "t6", category: "PRESSING", time_s: 160, duration_s: 20 },
];

function serve() {
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method && init.method !== "GET") throw new Error(`unexpected ${init.method} ${url}`);
    if (url.endsWith("/_portal/api/me")) return Response.json({ csrf_token: "synthetic-csrf" });
    if (url === "http://127.0.0.1:8766/library") return libraryStatus === 200 ? Response.json(library) : new Response("", { status: libraryStatus });
    if (url.endsWith("/api/settings/home-teams")) return Response.json({ hudl: "Riverside Rovers", veo: null });
    if (url.endsWith("/samples")) return Response.json([sampleRow]);
    if (url.endsWith("/jobs")) return Response.json([job()]);
    if (url.endsWith(`/jobs/${JOB}`)) return Response.json(job());
    if (url.endsWith("/review")) return Response.json({ revision: 0, source_sha256: sha, events: [], identities: [], reviewed_intervals: [], review_complete: false });
    // A Hudl clip is imported with no Veo tags (the helper writes an empty tags file).
    if (url.endsWith("veo_tags.json")) return Response.json({ events: [], highlights: [] });
    if (url.endsWith("team_assignments.json")) return Response.json({ image_width: 1920, image_height: 1080, observations: [{ track_id: 2, time_s: 0, team_id: null, role: "unknown", image_box: [0.1, 0.1, 0.2, 0.4] }] });
    throw new Error(`unstubbed ${url}`);
  }));
}

const played = vi.fn();
beforeEach(() => {
  libraryStatus = 200; played.mockReset();
  sampleRow = { id: SAMPLE, label: "Riverside Rovers v Northgate", duration_s: 120, source_offset_s: 100, hudl_match_id: "M1" };
  library = [{ id: "M1", title: "010126 U11 v Northgate (H)", age_group: "U11", capture_key: "k1", tag_status: "synced", moments: MOMENTS }];
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (this: HTMLMediaElement) { played(this.currentTime); return Promise.resolve(); });
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it("lists Hudl's tags for the analysed window in the sidebar, with Hudl's teams", async () => {
  serve(); renderWithProviders(<VideoLabPage />);
  const rail = await screen.findByRole("complementary", { name: "Match moments" });
  await waitFor(() => expect(within(rail).getByRole("button", { name: /^Hudl tags/ })).toHaveTextContent("4"));
  expect(within(rail).queryByRole("button", { name: /^Veo tags/ })).toBeNull();
  // The window is 100 s to 220 s of the match: the throw at 400 s and the player's own code are not listed.
  const items = within(rail).getAllByRole("listitem").map(li => li.textContent);
  expect(items).toHaveLength(4);
  expect(items[0]).toMatch(/possession.*0:00.*Our team.*Hudl/);
  expect(items[2]).toMatch(/throw.*0:40.*Opponent.*Hudl/);
  expect(items[3]).toMatch(/pressing.*1:00.*Unassigned.*Hudl/);
  expect(rail.textContent).not.toMatch(/chris/i);
});

it("plays a Hudl tag from a few seconds before, and it cannot be approved with the keyboard", async () => {
  serve(); renderWithProviders(<VideoLabPage />);
  const rail = await screen.findByRole("complementary", { name: "Match moments" });
  await userEvent.click(await within(rail).findByRole("button", { name: /throw/i }));
  expect(played).toHaveBeenLastCalledWith(37);
  const card = screen.getByRole("region", { name: "Current moment" });
  expect(within(card).getByText(/^Hudl tag ·/)).toBeInTheDocument();
  expect(within(card).queryByRole("button", { name: /Approve/ })).toBeNull();
  await userEvent.keyboard("1");
  expect(within(card).queryByText(/Approved by you/)).toBeNull();
});

it("counts Hudl's tags in the team statistics under their own column", async () => {
  serve(); renderWithProviders(<VideoLabPage />);
  const stats = await screen.findByRole("region", { name: "Team statistics" });
  await waitFor(() => expect(within(stats).getByRole("columnheader", { name: "Hudl tags" })).toBeInTheDocument());
  expect(within(stats).queryByRole("columnheader", { name: "Veo tags" })).toBeNull();
  const row = (label: string) => within(within(stats).getByRole("row", { name: new RegExp(`^${label}`) })).getAllByRole("cell").map(c => c.textContent);
  expect(row("Our team")[1]).toBe("1");
  expect(row("Opponent")[1]).toBe("2");
});

it("says so in the sidebar when the Hudl helper does not answer, and lists no Hudl tags", async () => {
  libraryStatus = 503;
  serve(); renderWithProviders(<VideoLabPage />);
  const rail = await screen.findByRole("complementary", { name: "Match moments" });
  expect(await within(rail).findByText(/Hudl's tags are not available/)).toBeInTheDocument();
  expect(within(rail).getByRole("button", { name: /^Hudl tags/ })).toHaveTextContent("0");
});

it("says so when the match's tags are not stored on this computer", async () => {
  library = [{ id: "M1", title: "010126 U11 v Northgate (H)", age_group: "U11", capture_key: "k1" }];
  serve(); renderWithProviders(<VideoLabPage />);
  const rail = await screen.findByRole("complementary", { name: "Match moments" });
  expect(await within(rail).findByText(/has no Hudl tags stored for this match/)).toBeInTheDocument();
});

it("says so when the run's match is not in the Hudl library", async () => {
  library = [];
  serve(); renderWithProviders(<VideoLabPage />);
  const rail = await screen.findByRole("complementary", { name: "Match moments" });
  expect(await within(rail).findByText(/this match is not in the Hudl library/)).toBeInTheDocument();
});

it("an older Hudl run whose sample row names no match says its tags cannot be found", async () => {
  sampleRow = { id: SAMPLE, label: "Riverside Rovers v Northgate", duration_s: 120, source_offset_s: 100 };
  serve(); renderWithProviders(<VideoLabPage />);
  const rail = await screen.findByRole("complementary", { name: "Match moments" });
  expect(await within(rail).findByText(/does not record which Hudl match it came from/)).toBeInTheDocument();
});
