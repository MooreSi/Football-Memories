import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { OWN_KEYS } from "../../lib/namedPlayer";
import { stubFetch } from "../../test/render";
import { NamedInMatches } from "../player/NamedInMatches";
import { YourPlayerCard } from "./YourPlayerCard";

// Spec 1910: the Library's player card counts the matches the app analysed, and follows them. Synthetic data only.
vi.mock("../../api/hostedFlag", () => ({ HOSTED: true }));
const A = "a".repeat(32), B = "b".repeat(32), LIST = "/_portal/api/analysed-matches", SEEN = "/api/players/9/analysed-seen";
const record = (id: string, title: string) => ({ id, title, label: "Trial", veo_match_id: `veo-${id[0]}`, created_at: "2026-12-13T22:00:00Z",
  windows: [{ job_id: id, offset_s: 600, duration_s: 200, own_kit_index: 0 }], kit_runs: [], mine: true, match: { halves: [[0, 1500]], duration_s: 1500, team: "RJ", team_data: { stats: {}, events: [] } } });
const kept = (over: object) => ({ current: true, overdue: false, numbers: { run: "d".repeat(32), share: 0.8,
  players: { "8": { seconds: 1500, counts: { ...Object.fromEntries(OWN_KEYS.map(k => [k, 0])), ...over } }, "4": { seconds: 600, counts: { ...Object.fromEntries(OWN_KEYS.map(k => [k, 0])), passes: 99 } } } } });
const named = (names: Record<string, string>) => ({ names, seen_by: [], carried: {}, alike: [], doubted: {}, elsewhere: [] });
const profile = { id: 9, display_name: "Sam Example", shirt_number: null, position: "Outfield", photo_url: null, is_primary: true,
  totals: { matches: 0, moments: 0, unwatched: 0, favourites: 0 }, categories: [], teams: [], per_match: [], teammates: [], first_match_date: null, latest_match_date: null };
const start = (): Record<string, unknown> => ({
  "/api/preferences": { primary_player_id: 9 }, "/api/players/9": profile, "http://127.0.0.1:8766/library": [], "/helper/library": [], "/api/match-player-names": { names: {}, used: [] },
  [SEEN]: { counts: {} }, [LIST]: [record(A, "261108 RJ vs Northgate CB")],
  // 2 goals, 5 shots (3 on target), 41 passes; 30 received are other players' passes. Moments: 2 + 5 + 41.
  [`${LIST}/${A}/players/numbers`]: kept({ goals: 2, shots: 5, onTarget: 3, passes: 41, received: 30 }), [`${LIST}/${A}/player-names`]: named({ "8": "Sam Example" }),
  [`${LIST}/${B}/players/numbers`]: kept({ passes: 10, won: 2 }), [`${LIST}/${B}/player-names`]: named({ "8": "Sam Example" }) });
function show(routes: Record<string, unknown>, ui = <YourPlayerCard />) {
  const calls = stubFetch(routes);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);
  return calls;
}
const later = (ms: number) => vi.advanceTimersByTimeAsync(ms);
beforeEach(() => { vi.useFakeTimers({ shouldAdvanceTime: true }); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); localStorage.clear(); });

it("counts the player's own moments in analysed matches, each once, and reads no tracking for it", async () => {
  const calls = show(start());
  expect(await screen.findByText("48 moments in 1 match")).toBeInTheDocument();
  expect(screen.getByText("48", { selector: "span" }).parentElement).toHaveTextContent("48 new");
  expect(calls.filter(c => /tracks\.json|\/players$/.test(c))).toEqual([]);
});
it("follows a match that is analysed again, without a reload", async () => {
  const routes = start();
  show(routes);
  await screen.findByText("48 moments in 1 match");
  routes[`${LIST}/${A}/players/numbers`] = kept({ goals: 3, shots: 6, passes: 44 });
  await later(125_000);
  expect(await screen.findByText("53 moments in 1 match")).toBeInTheDocument();
});
it("adds a newly analysed match, without a reload", async () => {
  const routes = start();
  show(routes);
  await screen.findByText("48 moments in 1 match");
  routes[LIST] = [record(A, "261108 RJ vs Northgate CB"), record(B, "261115 RJ vs Southgate CB")];
  await later(125_000);
  expect(await screen.findByText("60 moments in 2 matches")).toBeInTheDocument();
});
it("adds a match once its player gets the name", async () => {
  const routes = start();
  routes[LIST] = [record(A, "261108 RJ vs Northgate CB"), record(B, "261115 RJ vs Southgate CB")];
  routes[`${LIST}/${B}/player-names`] = named({});
  show(routes);
  await screen.findByText("48 moments in 1 match");
  routes[`${LIST}/${B}/player-names`] = named({ "8": "Sam Example" });
  await later(125_000);
  expect(await screen.findByText("60 moments in 2 matches")).toBeInTheDocument();
});
it("keeps the matches up when a look finds the gateway away", async () => {
  const routes = start();
  show(routes);
  await screen.findByText("48 moments in 1 match");
  delete routes[LIST];
  await later(125_000);
  expect(screen.getByText("48 moments in 1 match")).toBeInTheDocument();
});
it("says it is counting before the first numbers are in, never zero", async () => {
  const routes = start();
  routes[`${LIST}/${A}/players/numbers`] = { current: false, overdue: false, numbers: null };
  show(routes);
  expect(await screen.findByText("Counting moments…")).toBeInTheDocument();
  expect(screen.queryByText(/^0/)).toBeNull();
  routes[`${LIST}/${A}/players/numbers`] = kept({ passes: 4 });
  await later(5_000);
  expect(await screen.findByText("4 moments in 1 match")).toBeInTheDocument();
});
it("calls new only what was added since the player's page was opened", async () => {
  show({ ...start(), [SEEN]: { counts: { [`analysed-${A}`]: 45 } } });
  await screen.findByText("48 moments in 1 match");
  await waitFor(() => expect(screen.getByText("3").parentElement).toHaveTextContent("3 new"));
});
it("does not count a match with fewer moments than before against another's new ones", async () => {
  const routes = start();
  routes[LIST] = [record(A, "261108 RJ vs Northgate CB"), record(B, "261115 RJ vs Southgate CB")];
  show({ ...routes, [SEEN]: { counts: { [`analysed-${A}`]: 60 } } });
  await screen.findByText("60 moments in 2 matches");
  await waitFor(() => expect(screen.getByText("12").parentElement).toHaveTextContent("12 new"));
});
it("marks what the player's page shows as seen", async () => {
  show(start(), <NamedInMatches name="Sam Example" playerId={9} />);
  await screen.findByRole("row", { name: /Northgate CB/ });
  const put = () => vi.mocked(fetch).mock.calls.find(([url, init]) => String(url) === SEEN && init?.method === "PUT");
  await waitFor(() => expect(put()).toBeDefined());
  expect(JSON.parse(String(put()![1]!.body))).toEqual({ counts: { [`analysed-${A}`]: 48 } });
});

// Owner request 2026-12-28: with no team saved, the crests are those of the matches the player is named in, as on My Player.
const twoTeams = () => ({ ...start(), [LIST]: [record(A, "261108 Riverside Juniors vs Northgate CB"), record(B, "261115 Westbrook Town vs Southgate CB")] });
const crests = () => screen.queryAllByRole("img", { name: /crest$/ }).map((c) => c.getAttribute("aria-label") ?? c.getAttribute("alt"));
it("shows the crests of the teams the player is named with when none is saved", async () => {
  show(twoTeams());
  await screen.findByText("60 moments in 2 matches");
  expect(crests()).toEqual(["Westbrook Town crest", "Riverside Juniors crest"]);
});
it("shows no crest for a team whose match does not carry the player's name", async () => {
  show({ ...twoTeams(), [`${LIST}/${B}/player-names`]: named({ "8": "Alex Other" }) });
  await screen.findByText("48 moments in 1 match");
  expect(crests()).toEqual(["Riverside Juniors crest"]);
});
it("keeps to the saved teams where there are any", async () => {
  show({ ...twoTeams(), "/api/players/9": { ...profile, club_name: "Riverside Juniors", clubs: ["Riverside Juniors"] } });
  await screen.findByText("60 moments in 2 matches");
  expect(crests()).toEqual(["Riverside Juniors crest"]);
});
