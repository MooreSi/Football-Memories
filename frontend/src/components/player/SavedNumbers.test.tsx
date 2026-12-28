import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { OWN_KEYS } from "../../lib/namedPlayer";
import { stubFetch } from "../../test/render";
import { NamedInMatches } from "./NamedInMatches";

// Spec 1890: My Player reads numbers worked out on the server instead of working a match out on every visit. Synthetic data only.
vi.mock("../../api/hostedFlag", () => ({ HOSTED: true }));
const RECORD = "e".repeat(32), JOB = "a".repeat(32), RUN = "d".repeat(32), BASE = `/_portal/api/analysed-matches/${RECORD}`;
const record = { id: RECORD, title: "261108 RJ vs Northgate CB", label: "Trial", veo_match_id: "veo-a", created_at: "2026-12-13T22:00:00Z",
  windows: [{ job_id: JOB, offset_s: 600, duration_s: 200, own_kit_index: 0 }], kit_runs: [], mine: true, match: { halves: [[0, 1500]], duration_s: 1500, team: "RJ", team_data: { stats: {}, events: [] } } };
const counts = (over: object) => ({ ...Object.fromEntries(OWN_KEYS.map(k => [k, 0])), ...over });
const numbers = { run: RUN, share: 0.8, players: { "8": { seconds: 1500, counts: counts({ passes: 41, goals: 2 }) }, "4": { seconds: 600, counts: counts({ passes: 7 }) } } };
function show(answer: unknown, more: Record<string, unknown> = {}) {
  const calls = stubFetch({ "/_portal/api/analysed-matches": [record], [`${BASE}/players/numbers`]: answer, "/api/match-player-names": { names: { "8": "Sam Example" }, used: [] }, ...more });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter><NamedInMatches name="Sam Example" /></MemoryRouter></QueryClientProvider>);
  return { calls, idle: () => waitFor(() => expect(client.isFetching()).toBe(0)) };
}
const heavy = (calls: string[]) => calls.filter(c => /tracks\.json|\/players$/.test(c));
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

it("shows the saved numbers without reading any tracking", async () => {
  const { calls, idle } = show({ current: true, overdue: false, numbers });
  const row = await screen.findByRole("row", { name: /Northgate CB/ });
  expect(within(row).getAllByRole("cell").map(c => c.textContent)).toEqual(["25", "2", "0", "0", "0", "0", "41", "0", "0", "0", "0", "0"]);
  await idle();
  expect(heavy(calls)).toEqual([]);
  expect(screen.queryByRole("status")).toBeNull();
});
it("keeps the last numbers up while the match is worked out again", async () => {
  const { calls } = show({ current: false, overdue: false, numbers });
  const row = await screen.findByRole("row", { name: /Northgate CB/ });
  expect(row).toHaveTextContent("41");
  expect(heavy(calls)).toEqual([]);
});
it("says a match is being worked out when nothing is saved yet, and does not work it out here", async () => {
  const { calls } = show({ current: false, overdue: false, numbers: null });
  expect(await screen.findByRole("status")).toHaveTextContent("1 match");
  expect(heavy(calls)).toEqual([]);
});
it("shows new numbers once they are ready, without a reload", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    const answer: Record<string, unknown> = { current: false, overdue: false, numbers: null };
    show(answer);
    await screen.findByRole("status");
    Object.assign(answer, { current: true, numbers });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(await screen.findByRole("row", { name: /Northgate CB/ })).toHaveTextContent("41");
  } finally { vi.useRealTimers(); }
});
it("works the match out here when the server has not managed to", async () => {
  const { calls } = show({ current: false, overdue: true, numbers: null });
  await waitFor(() => expect(heavy(calls)).toContain(`${BASE}/players`));
});
it("shows nothing for a match whose players are mostly unknown, as before", async () => {
  const { calls, idle } = show({ current: true, overdue: false, numbers: { ...numbers, share: 0.1 } });
  await waitFor(() => expect(calls.some(c => c.endsWith("/players/numbers"))).toBe(true));
  await idle();
  expect(screen.queryByRole("row", { name: /Northgate CB/ })).toBeNull();
});
