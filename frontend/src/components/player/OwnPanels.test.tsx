import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setHostedPermissions } from "../../api/hostedPermissions";
import { OWN_KEYS, type KeptMoment } from "../../lib/namedPlayer";
import { renderWithProviders, stubFetch } from "../../test/render";
import { OwnPanels } from "./OwnPanels";

// Spec 1920: My Player's own panels on a library with only Veo, from the moments the server keeps. Synthetic data only.
vi.mock("../../api/hostedFlag", () => ({ HOSTED: true }));
const A = "a".repeat(32), B = "b".repeat(32), RUN = "d".repeat(32), LIST = "/_portal/api/analysed-matches", H = `${window.location.origin}/helper/veo`, CHECKED = "/api/players/5/saves-checked";
const record = (id: string, title: string) => ({ id, title, label: "Trial", veo_match_id: `veo-${id[0]}`, created_at: "2026-12-13T22:00:00Z",
  windows: [{ job_id: id, offset_s: 0, duration_s: 1500, own_kit_index: 0 }], kit_runs: [], mine: true, match: { halves: [[0, 1500]], duration_s: 1500, team: "RJ", team_data: { stats: {}, events: [] } } });
const kept = (moments: KeptMoment[] | undefined) => ({ current: true, overdue: false, numbers: { run: RUN, share: 0.8, players: { "8": { seconds: 1500,
  counts: Object.fromEntries(OWN_KEYS.map(k => [k, (moments ?? []).filter(m => m.k === k).length])), moments } } } });
const GOAL: KeptMoment = { k: "goals", t: 700.4, id: "g1" }, SHOT: KeptMoment = { k: "shots", t: 699, id: "s1", on: true }, PASS: KeptMoment = { k: "passes", t: 30, to: "4" };
const SAVES: KeptMoment[] = [{ k: "saves", t: 100, id: "v1" }, { k: "saves", t: 200, id: "v2" }];
const start = (a: KeptMoment[] | undefined, b: KeptMoment[]): Record<string, unknown> => ({
  [LIST]: [record(A, "261108 RJ vs Northgate CB"), record(B, "261115 RJ vs Southgate CB")], "/api/match-player-names": { names: {}, used: [] }, [CHECKED]: { answers: {} },
  [`${H}/library`]: [{ id: "veo-a", source: "veo", title: "261108 RJ vs Northgate CB", age_group: "U11", available: true }, { id: "veo-b", source: "veo", title: "261115 RJ vs Southgate CB", age_group: "U11", available: false }],
  "/_portal/api/connections": { hudl: { confirmed_at: null }, veo: { confirmed_at: "2026-12-01" } },
  ...Object.fromEntries([[A, a], [B, b]].flatMap(([id, m]) => [[`${LIST}/${id as string}/players/numbers`, kept(m as KeptMoment[])], [`${LIST}/${id as string}/player-names`, { names: { "8": "Sam Example", "4": "Ali Demo" } }],
    [`${LIST}/${id as string}/media/timeline.json`, { segments: [{ job_id: id, match_from: 0, match_to: 1500, run_from: 0, video_from: 60 }] }]])) });
function Studio() { return <pre data-testid="studio">{JSON.stringify(useLocation().state)}</pre>; }
function show(routes: Record<string, unknown>) {
  const calls = stubFetch(routes);
  renderWithProviders(<Routes><Route path="/" element={<OwnPanels playerId={5} name="Sam Example" clubs={["RJ"]} />} /><Route path="/clips/reel/new" element={<Studio />} /></Routes>);
  return calls;
}
const studio = async () => JSON.parse((await screen.findByTestId("studio")).textContent!);
beforeEach(() => setHostedPermissions({ hudl: false, veo: true }));
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

it("shows the best moments, each opening the match at that second, and reads no tracking for them", async () => {
  const calls = show(start([GOAL, SHOT, PASS], [{ k: "shots", t: 50, id: "s9" }]));
  const top = within(await screen.findByRole("list", { name: "Top moments" }));
  expect(top.getAllByRole("listitem").map(li => li.textContent)).toEqual([expect.stringMatching(/Goal.*Northgate CB/), expect.stringMatching(/Shot.*Southgate CB/)]);
  expect(top.getByRole("link", { name: "Play goal vs Northgate CB" })).toHaveAttribute("href", `/analysed/${A}?t=700`);
  expect(calls.filter(c => /tracks\.json|\/players$/.test(c))).toEqual([]);
});
it("tells the season, sets a chosen count against the player's average and names who the passes went to", async () => {
  show(start([GOAL, PASS, PASS, PASS], [PASS]));
  const season = within(await screen.findByRole("region", { name: "Season so far" }));
  expect(season.getByText(/Sam has 1 goal and 4 passes in 2 matches the app analysed/)).toBeInTheDocument();
  const chart = () => season.getByRole("list", { name: /oldest to newest/ });
  fireEvent.click(season.getByRole("button", { name: "Passes" }));
  expect(within(chart()).getAllByRole("link").map(l => l.getAttribute("aria-label"))).toEqual(["3 passes vs Northgate CB", "1 passes vs Southgate CB"]);
  expect(season.getByText("Average 2 a match")).toBeInTheDocument();
  expect(within(screen.getByRole("region", { name: "Passes to most" })).getByRole("listitem")).toHaveTextContent("Ali Demo4 passes · 2 matches");
  expect(screen.getByRole("group", { name: "Goals milestone" })).toHaveTextContent("Next: 5");
});
it("makes a match's best bits a reel, where Veo still has the video", async () => {
  show(start([GOAL, SHOT, PASS], [{ k: "shots", t: 50, id: "s9" }]));
  const bits = within(await screen.findByRole("region", { name: "Best bits" }));
  const button = await bits.findByRole("button", { name: "Make best bits vs Northgate CB" });
  expect(bits.queryByRole("button", { name: /Southgate/ })).toBeNull();
  fireEvent.click(button);
  expect(await studio()).toEqual({ source: "veo", name: "Sam's best bits vs Northgate CB", items: [{ match_id: `analysed-${A}`, moment_ids: ["g1"] }] });
});
it("puts only the saves somebody agreed with in a saves reel", async () => {
  show(start(SAVES, []));
  const saves = within(await screen.findByRole("region", { name: "Saves to check" }));
  expect(await saves.findByRole("button", { name: /Make a saves reel/ })).toBeDisabled();
  fireEvent.click(saves.getByRole("button", { name: "Watch save at 1:40 vs Northgate CB" }));
  expect(saves.getByLabelText("Save to check")).toHaveAttribute("src", expect.stringContaining(`${LIST}/${A}/media/match.mp4`));
  fireEvent.click(saves.getByRole("button", { name: "Save at 1:40 vs Northgate CB is right" }));
  fireEvent.click(saves.getByRole("button", { name: "Save at 3:20 vs Northgate CB is not a save" }));
  const puts = () => vi.mocked(fetch).mock.calls.filter(([u, i]) => String(u) === CHECKED && i?.method === "PUT").map(([, i]) => JSON.parse(String(i!.body)));
  await waitFor(() => expect(puts()).toEqual([{ answers: { [`analysed-${A}/v1`]: true } }, { answers: { [`analysed-${A}/v2`]: false } }]));
  fireEvent.click(saves.getByRole("button", { name: "Make a saves reel (1)" }));
  expect(await studio()).toMatchObject({ source: "veo", items: [{ match_id: `analysed-${A}`, moment_ids: ["v1"] }] });
});
it("draws no panel with nothing in it, nor from numbers kept without their moments", async () => {
  const calls = show(start(undefined, []));
  await waitFor(() => expect(calls.filter(c => c.endsWith("/players/numbers"))).toHaveLength(2));
  await new Promise(r => setTimeout(r, 100));
  expect(screen.queryByRole("region", { name: /Best bits|Saves to check|Passes to most/ })).toBeNull();
  expect(screen.queryByRole("list", { name: "Top moments" })).toBeNull();
});
