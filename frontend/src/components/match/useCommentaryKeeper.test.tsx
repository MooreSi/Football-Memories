import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders, stubFetch } from "../../test/render";
import { useCommentaryKeeper } from "./useCommentaryKeeper";

// Owner request 24 December 2026: a new match gets its AI commentary by itself.
const H = "http://127.0.0.1:8766";
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

const hudl = (id: string, over: object = {}) => ({ id, title: "261108 Demo Rovers v Demo Town", age_group: "U11", capture_key: "k", tag_status: "synced",
  moments: [{ id: "1", category: "DEMO ROVERS GOAL", time_s: 60, duration_s: 10 }], ...over });
const veo = (id: string, events: object[]) => ({ id, source: "veo", title: "Demo Rovers v Demo Town", age_group: "U11", available: true, expiration_status: null, halves: [[0, 1500]],
  team_data: { events } });
const routes = (hudlMatches: object[], veoMatches: object[] = [], written: string[] = [], over: object = {}) => ({
  [`${H}/library`]: hudlMatches, [`${H}/veo/library`]: veoMatches,
  "/api/settings/home-teams": { hudl: "Demo Rovers", veo: null }, "/api/goals": {}, "/api/scores": {}, "/api/player-minutes": {},
  "/api/commentaries": { available: true, left_today: 20, written },
  "/api/commentary": { accepted: true, available: true, left_today: 20, state: "ready", error: null, commentary: null }, ...over });
const asked = () => vi.mocked(fetch).mock.calls.filter(c => String(c[0]) === "/api/commentary" && c[1]?.method === "POST").map(c => JSON.parse(String(c[1]!.body)));
function Keeper() { useCommentaryKeeper(0); return <p>app</p>; }
function renderKeeper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter><Keeper /></MemoryRouter></QueryClientProvider>);
  return client;
}
const quiet = () => new Promise(r => setTimeout(r, 120));

it("writes the ones that are missing, one after another, and leaves the saved ones", async () => {
  stubFetch(routes([hudl("h1"), hudl("h2"), hudl("h3")], [], ["h2"]));
  renderWithProviders(<Keeper />, "/");
  await waitFor(() => expect(asked().map(a => a.match_id)).toEqual(["h1", "h3"]));
  await quiet();
  expect(asked()).toHaveLength(2);
  expect(asked()[0]).toMatchObject({ auto: true, facts: { source: "hudl", ours: "Demo Rovers", theirs: "Demo Town" } });
});

it("waits for a match's tags, and passes over one with nothing to tell", async () => {
  stubFetch(routes([hudl("h1", { tag_status: "unsynced" }), hudl("h2", { moments: [] }), hudl("h3")]));
  renderWithProviders(<Keeper />, "/");
  await waitFor(() => expect(asked()).toHaveLength(1));
  await quiet();
  expect(asked().map(a => a.match_id)).toEqual(["h3"]);
});

it("writes a Veo match's too", async () => {
  stubFetch(routes([], [veo("v1", [{ type: "GOAL", side: "own", time_s: 70, period: 1 }])]));
  renderWithProviders(<Keeper />, "/");
  await waitFor(() => expect(asked().map(a => [a.match_id, a.facts.source])).toEqual([["v1", "veo"]]));
});

it("asks for nothing while commentaries are switched off", async () => {
  stubFetch(routes([hudl("h1")], [], [], { "/api/commentaries": { available: false, left_today: 0, written: [] } }));
  renderWithProviders(<Keeper />, "/");
  expect(await screen.findByText("app")).toBeVisible();
  await quiet();
  expect(asked()).toEqual([]);
});

it("asks for nothing while what the family saved about its matches is unknown", async () => {
  const all: Record<string, unknown> = routes([hudl("h1")]);
  delete all["/api/goals"];
  stubFetch(all);
  renderWithProviders(<Keeper />, "/");
  await quiet();
  expect(asked()).toEqual([]);
});

it("carries on the next day in a tab left open, when the day's commentaries had run out", async () => {
  vi.useFakeTimers({ now: Date.UTC(2026, 11, 24, 12), toFake: ["Date"] });
  const all = routes([hudl("h1")]);
  stubFetch(all);
  const client = renderKeeper();
  await waitFor(() => expect(asked()).toHaveLength(1));
  await client.refetchQueries({ queryKey: ["commentaries"] });
  await quiet();
  expect(asked()).toHaveLength(1);
  vi.setSystemTime(Date.UTC(2026, 11, 25, 0, 5));
  all["/api/commentaries"] = { available: true, left_today: 30, written: [] };
  await client.refetchQueries({ queryKey: ["commentaries"] });
  await waitFor(() => expect(asked()).toHaveLength(2));
});

it("writes a match that arrives while the app is open", async () => {
  const all: Record<string, unknown> = routes([hudl("h1")]);
  stubFetch(all);
  const client = renderKeeper();
  await waitFor(() => expect(asked()).toHaveLength(1));
  await quiet();
  all[`${H}/library`] = [hudl("h2"), hudl("h1")];
  await client.refetchQueries({ queryKey: ["hudl-library"] });
  await waitFor(() => expect(asked().map(a => a.match_id)).toEqual(["h1", "h2"]));
});
