import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../../test/render";
import VideoLabPage from "../../../pages/VideoLabPage";

/* Spec 890: Set up teams in the Training tab. Pick a run, select individual people, say who they are;
 * labels save to that run's review, the same labels the Analysis tab uses. */
const RUN = "1".repeat(32), BARE = "2".repeat(32), SHA = "d".repeat(64);
type Call = { url: string; method: string; body?: Record<string, unknown>; token?: string };

const VIEWS = ["team_assignments.json", "track_appearance.json", "summary.json"];
const run = (id: string, artifacts: string[], title = "261122 RCW vs Leamington") => ({
  id, match_title: title, sample_id: `veo-${id.slice(0, 4)}`, state: "complete", progress: 1, created_at: "2026-11-29T10:00:00Z",
  summary: { source_sha256: SHA, sampled_frames: 3, person_detections: 3, ball_detections: 0, unique_tracklets: 4, ball_observation_coverage: 0, football_events_confirmed: 0 }, artifacts,
});
// Person 3 is on screen longest, then 4, then 2; 5 only briefly.
const APPEARANCE = {
  groups: [{ id: 0, size: 3, colour_hex: null, examples: [2, 3, 4] }, { id: 1, size: 1, colour_hex: null, examples: [5] }],
  tracks: [
    { track_id: 2, group: 0, start_s: 0, end_s: 20, thumb: 0, v: [1, 0] },
    { track_id: 3, group: 0, start_s: 0, end_s: 50, thumb: 1, v: [1, 0] },
    { track_id: 4, group: 0, start_s: 5, end_s: 35, thumb: 2, v: [1, 0] },
    { track_id: 5, group: 1, start_s: 0, end_s: 4, thumb: 3, v: [0, 1] },
  ],
  sprite: { file: "track_thumbs.jpg", cols: 50, w: 32, h: 64 },
};

function serve({ labels = [] as unknown[], runs = [run(RUN, VIEWS), run(BARE, ["summary.json"], "261115 RCW vs Eagles")] } = {}) {
  const calls: Call[] = [];
  let revision = 2;
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    const body = init?.body ? JSON.parse(init.body as string) as Record<string, unknown> : undefined;
    calls.push({ url, method, body, token: (init?.headers as Record<string, string> | undefined)?.["X-CSRF-Token"] });
    if (url.endsWith("/_portal/api/me")) return Response.json({ csrf_token: "synthetic-csrf" });
    if (url.endsWith("/samples")) return Response.json([]);
    if (url.endsWith("/training")) return Response.json({ requests: [], models: [] });
    if (url.endsWith("/ball-sets")) return Response.json([]);
    if (url.endsWith("/jobs")) return Response.json(runs);
    for (const r of runs) if (url.endsWith(`/jobs/${r.id}`)) return Response.json(r);
    if (url.endsWith(`/jobs/${RUN}/review`) && method === "PUT") { revision = (body!.revision as number) + 1; return Response.json({ ...body, revision }); }
    if (url.endsWith(`/jobs/${RUN}/review`)) return Response.json({ revision, source_sha256: SHA, events: [], identities: [], reviewed_intervals: [], review_complete: false, track_labels: labels, group_labels: [], rejected_suggestions: [] });
    if (url.endsWith(`/jobs/${RUN}/files/track_appearance.json`)) return Response.json(APPEARANCE);
    if (url.endsWith(`/jobs/${RUN}/files/team_assignments.json`)) return Response.json({ image_width: 1920, image_height: 1080, observations: [] });
    if (url.endsWith("/prepare-review")) return Response.json({ id: "9".repeat(32), state: "queued", progress: 0 });
    return Response.json({ detail: `unstubbed ${url}` }, { status: 599 });
  }));
  return calls;
}

afterEach(() => vi.unstubAllGlobals());

const panel = () => screen.findByRole("region", { name: "Set up teams" });
const person = (id: number) => screen.getByRole("button", { name: new RegExp(`^Person ${id} `) });
const shown = async () => { const list = await screen.findByRole("list", { name: "People in this run" }); return within(list).getAllByRole("button").map(b => b.getAttribute("aria-label")!.split(" ")[1]); };

it("opens on the run in the link and shows its people, longest on screen first", async () => {
  serve();
  renderWithProviders(<VideoLabPage />, `/video-lab?tab=training&run=${RUN}`);
  const setup = await panel();
  const pick = within(setup).getByLabelText("Match run");
  expect(pick).toHaveValue(RUN);
  // Only runs with player views are offered.
  expect(within(pick).getAllByRole("option").map(o => o.getAttribute("value"))).toEqual([RUN]);
  await waitFor(async () => expect(await shown()).toEqual(["3", "4", "2", "5"]));
});

it("labels two selected people as referees in one save, with CSRF", async () => {
  const calls = serve();
  renderWithProviders(<VideoLabPage />, `/video-lab?tab=training&run=${RUN}`);
  await panel();
  await waitFor(() => expect(person(3)).toBeInTheDocument());
  await userEvent.click(person(3));
  await userEvent.click(person(4));
  expect(person(3)).toHaveAttribute("aria-pressed", "true");
  expect(person(2)).toHaveAttribute("aria-pressed", "false");
  expect(screen.getByText("2 selected")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Referee" }));
  await waitFor(() => expect(calls.filter(c => c.method === "PUT")).toHaveLength(1), { timeout: 3000 });
  const put = calls.find(c => c.method === "PUT")!;
  expect(put.token).toBe("synthetic-csrf");
  expect(put.body!.track_labels).toEqual([{ track_id: 3, team: null, role: "referee" }, { track_id: 4, team: null, role: "referee" }]);
  // Labelled people leave "Needs a label"; the selection is cleared for the next ones.
  expect(await shown()).toEqual(["2", "5"]);
  expect(screen.queryByText(/selected$/)).toBeNull();
});

it("Shift-click selects everyone shown in between", async () => {
  serve();
  renderWithProviders(<VideoLabPage />, `/video-lab?tab=training&run=${RUN}`);
  await panel();
  await waitFor(() => expect(person(3)).toBeInTheDocument());
  await userEvent.click(person(3));
  const user = userEvent.setup();
  await user.keyboard("{Shift>}");
  await user.click(person(2));
  await user.keyboard("{/Shift}");
  expect(screen.getByText("3 selected")).toBeInTheDocument();
  expect(person(4)).toHaveAttribute("aria-pressed", "true");
  expect(person(5)).toHaveAttribute("aria-pressed", "false");
});

it("your earlier labels are under Your labels, not Needs a label, and can be cleared", async () => {
  const calls = serve({ labels: [{ track_id: 4, team: "own", role: "player" }, { track_id: 2, team: null, role: "other" }] });
  renderWithProviders(<VideoLabPage />, `/video-lab?tab=training&run=${RUN}`);
  const setup = await panel();
  await waitFor(async () => expect(await shown()).toEqual(["3", "5"]));
  expect(within(setup).getByText(/You identified 2 people/)).toBeInTheDocument();
  await userEvent.click(within(setup).getByRole("button", { name: "Your labels" }));
  expect(await shown()).toEqual(["4", "2"]);
  await userEvent.click(person(2));
  await userEvent.click(screen.getByRole("button", { name: "Clear my label" }));
  await waitFor(() => expect(calls.filter(c => c.method === "PUT")).toHaveLength(1), { timeout: 3000 });
  expect(calls.find(c => c.method === "PUT")!.body!.track_labels).toEqual([{ track_id: 4, team: "own", role: "player" }]);
});

it("one selected person can be given a shirt number; with two the field is hidden", async () => {
  const calls = serve();
  renderWithProviders(<VideoLabPage />, `/video-lab?tab=training&run=${RUN}`);
  await panel();
  await waitFor(() => expect(person(3)).toBeInTheDocument());
  await userEvent.click(person(3));
  await userEvent.type(screen.getByLabelText("Shirt number"), "11");
  await userEvent.click(screen.getByRole("button", { name: "Save number" }));
  await waitFor(() => expect(calls.filter(c => c.method === "PUT")).toHaveLength(1), { timeout: 3000 });
  expect(calls.find(c => c.method === "PUT")!.body!.shirt_numbers).toEqual([{ track_id: 3, number: 11 }]);
  await userEvent.click(person(4));
  expect(screen.queryByLabelText("Shirt number")).toBeNull();
});

it("people are labelled one by one: no buttons for a whole look-alike group", async () => {
  serve();
  renderWithProviders(<VideoLabPage />, `/video-lab?tab=training&run=${RUN}`);
  await panel();
  await waitFor(() => expect(person(3)).toBeInTheDocument());
  expect(screen.queryByText("Label a whole look-alike group")).toBeNull();
  expect(screen.queryByRole("button", { name: "Mixed / leave" })).toBeNull();
});

it("a run without player views offers to prepare them", async () => {
  const calls = serve();
  renderWithProviders(<VideoLabPage />, `/video-lab?tab=training&run=${BARE}`);
  const setup = await panel();
  await userEvent.click(await within(setup).findByRole("button", { name: "Prepare player grouping" }));
  await waitFor(() => expect(calls.some(c => c.url.endsWith(`/jobs/${BARE}/prepare-review`) && c.method === "POST")).toBe(true));
});

it("the Analysis tab links to this run in Training", async () => {
  serve({ runs: [run(RUN, VIEWS)] });
  renderWithProviders(<VideoLabPage />, "/video-lab");
  expect(await screen.findByRole("link", { name: "Label people one by one in Training" })).toHaveAttribute("href", expect.stringContaining(`tab=training&run=${RUN}`));
});
