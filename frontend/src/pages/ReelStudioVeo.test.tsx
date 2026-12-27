import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { stubFetch } from "../test/render";

vi.mock("../lib/reelCards", async (original) => ({
  ...(await original<typeof import("../lib/reelCards")>()),
  recordCard: vi.fn(async () => new Blob(["webm"], { type: "video/webm" })),
  loadCrest: vi.fn(async () => null),
}));
import { ReelStudioPage } from "./ReelStudioPage";
import { recordCard } from "../lib/reelCards";
import { VeoMatchFull } from "./VeoMatchFullPage";

// Owner request 2026-11-13: highlight reels from Veo matches, named with the Veo
// team name (it may differ from the Hudl one). Synthetic data only.
const H = "http://127.0.0.1:8766";
const veo = [{ id: "veo-a", source: "veo", title: "261108 NL vs Northgate CB", age_group: "Unclassified", season_label: "2026/27",
  available: true, moments: [
    { id: "h1", category: "GOAL", time_s: 61, duration_s: 20 }, { id: "h2", category: "SHOT ON GOAL", time_s: 120, duration_s: 20 },
    { id: "h3", category: "GOAL", time_s: 900, duration_s: 20 }] }];
const idle = { configured: true, state: "ready", busy: false, message: "", summary: null };
beforeEach(() => { vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); sessionStorage.clear(); });

function stub(status: object = idle) {
  let n = 0;
  stubFetch({ [`${H}/veo/library`]: veo, [`${H}/veo/account`]: status, [`${H}/veo/action`]: { accepted: true },
    [`${H}/library`]: [], [`${H}/account`]: { state: "ready", busy: false, configured: true },
    "/api/settings/home-teams": { hudl: "Aston Villa", veo: "Norton Lindsay" }, "/api/notes": [],
    "/api/preferences": { primary_player_id: null }, "/api/matches": { total: 0, page: 1, page_size: 1, items: [] } });
  const base = vi.mocked(fetch).getMockImplementation()!;
  vi.mocked(fetch).mockImplementation(async (input, init) => {
    if (String(input) === `${H}/reel/cards`) { n += 1; return new Response(JSON.stringify({ card_id: `card-${n}-xxxxxxxxxxxxxx` }), { status: 200 }); }
    return base(input, init);
  });
}
const posts = () => vi.mocked(fetch).mock.calls.filter(([, init]) => init?.method === "POST")
  .map(([input, init]) => ({ url: String(input), body: JSON.parse(String(init?.body ?? "null")) }));

function studio(state: unknown) {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[{ pathname: "/clips/reel/new", state }]}>
      <Routes><Route path="/clips/reel/new" element={<ReelStudioPage />} /><Route path="/veo/:id" element={<VeoMatchFull id="veo-a" />} /></Routes>
    </MemoryRouter></QueryClientProvider>);
}

it("names a Veo reel and its match card with the Veo team, not the Hudl one", async () => {
  stub();
  studio({ source: "veo", items: [{ match_id: "veo-a", moment_ids: ["h1", "h3"] }] });
  const list = await screen.findByRole("list", { name: "Matches in this reel" });
  await vi.waitFor(() => expect(within(list).getByText(/Norton Lindsay v Northgate CB/)).toBeInTheDocument());
  expect(within(list).getByText(/2 moments/)).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Reel name" })).toHaveValue("Norton Lindsay vs. Northgate CB");
  expect(screen.queryByText(/Aston Villa/)).toBeNull();
  expect(screen.queryByRole("radio", { name: "One reel per match" })).toBeNull(); // one Veo match per reel
});

it("sends the Veo reel to the helper's Veo route with the recorded card ids", async () => {
  stub();
  studio({ source: "veo", items: [{ match_id: "veo-a", moment_ids: ["h1", "h3"] }] });
  const user = userEvent.setup();
  await screen.findByRole("list", { name: "Matches in this reel" });
  await vi.waitFor(() => expect(screen.getByRole("textbox", { name: "Reel name" })).toHaveValue("Norton Lindsay vs. Northgate CB"));
  await user.click(screen.getByRole("button", { name: /Make highlight reel/ }));
  await vi.waitFor(() => expect(posts().some(p => p.url === `${H}/veo/action`)).toBe(true));
  const sent = posts().find(p => p.url === `${H}/veo/action`)!.body;
  expect(sent).toEqual({ action: "reel", match_id: "veo-a", moment_ids: ["h1", "h3"], name: "Norton Lindsay vs. Northgate CB",
    match_label: "Norton Lindsay vs. Northgate CB",
    opening_card: "card-1-xxxxxxxxxxxxxx", match_card: "card-2-xxxxxxxxxxxxxx", closing_card: "card-3-xxxxxxxxxxxxxx" });
  expect(posts().some(p => p.url === `${H}/account/batch`)).toBe(false);
});

it("offers Save reel once the helper has made it", async () => {
  stub({ ...idle, state: "done", match_id: "veo-a", filename: "reels/Norton Lindsay (ab12cd34).mp4",
    message: "Highlight reel ready: 2 highlights.", download_url: `${H}/files/scope/reels/Norton%20Lindsay%20(ab12cd34).mp4` });
  studio({ source: "veo", items: [{ match_id: "veo-a", moment_ids: ["h1", "h3"] }] });
  const user = userEvent.setup();
  await vi.waitFor(() => expect(screen.getByRole("textbox", { name: "Reel name" })).toHaveValue("Norton Lindsay vs. Northgate CB"));
  await user.click(screen.getByRole("button", { name: /Make highlight reel/ }));
  expect(await screen.findByRole("link", { name: /Save reel/ })).toHaveAttribute("href", `${H}/files/scope/reels/Norton%20Lindsay%20(ab12cd34).mp4`);
});

// Spec 1850 (owner request 2026-12-27): with no Veo team saved the match's own name says who played; the note is
// only for a match whose name does not.
const noTeam = (matches: unknown[]) => {
  stub();
  const base = vi.mocked(fetch).getMockImplementation()!;
  vi.mocked(fetch).mockImplementation(async (input, init) => String(input) === "/api/settings/home-teams"
    ? new Response(JSON.stringify({ hudl: "Aston Villa", veo: null }), { status: 200 })
    : String(input) === `${H}/veo/library` ? new Response(JSON.stringify(matches), { status: 200 }) : base(input, init));
  studio({ source: "veo", items: [{ match_id: "veo-a", moment_ids: ["h1"] }] });
};
it("reads both teams from the match name when Settings has no Veo team, and never borrows Hudl's", async () => {
  noTeam(veo);
  const teams = within(await screen.findByRole("group", { name: "Teams" }));
  expect(teams.getByRole("textbox", { name: "Home team" })).toHaveValue("Norton Lindsey");
  expect(teams.getByRole("textbox", { name: "Away team" })).toHaveValue("Northgate CB");
  expect(screen.getByRole("checkbox", { name: "Show our crest in the corner of the footage" })).toBeChecked();
  expect(screen.queryByRole("note", { name: "Veo team name" })).toBeNull();
  expect(screen.queryByText(/Aston Villa/)).toBeNull();
});
it("asks for the Veo team name when neither Settings nor the match name says who played", async () => {
  noTeam([{ ...veo[0], title: "261108 Training" }]);
  const note = await screen.findByRole("note", { name: "Veo team name" });
  expect(within(note).getByRole("link", { name: /Settings/ })).toHaveAttribute("href", "/settings/connections");
  expect(screen.queryByText(/Aston Villa/)).toBeNull();
});

// Owner request 2026-11-15: the score on the match title card (a tick box), and a team
// stats card after the highlights, shown for as long as the owner picks.
it("puts the score on the match card unless unticked", async () => {
  stub();
  const base = vi.mocked(fetch).getMockImplementation()!;
  vi.mocked(fetch).mockImplementation(async (input, init) => String(input) === `${H}/veo/library`
    ? new Response(JSON.stringify([{ ...veo[0], score: { ours: 3, theirs: 1 } }]), { status: 200 }) : base(input, init));
  studio({ source: "veo", items: [{ match_id: "veo-a", moment_ids: ["h1"] }] });
  const user = userEvent.setup();
  const tick = await screen.findByRole("checkbox", { name: "Show the score" });
  expect(tick).toBeChecked();
  await vi.waitFor(() => expect(screen.getByRole("textbox", { name: "Reel name" })).toHaveValue("Norton Lindsay vs. Northgate CB"));
  await user.click(screen.getByRole("button", { name: /Make highlight reel/ }));
  await vi.waitFor(() => expect(posts().some(p => p.url === `${H}/veo/action`)).toBe(true));
  const cards = vi.mocked(recordCard).mock.calls.map(c => c[0]);
  expect(cards.find(c => c.kind === "match")).toMatchObject({ score: { ours: 3, theirs: 1 } });
});

it("adds a team stats card after the highlights for the chosen time", async () => {
  stub();
  const base = vi.mocked(fetch).getMockImplementation()!;
  const teamData = { stats: { goals: { own: 2, opponent: 1 }, corners: { own: 5, opponent: 3 } }, events: [] };
  vi.mocked(fetch).mockImplementation(async (input, init) => String(input) === `${H}/veo/library`
    ? new Response(JSON.stringify([{ ...veo[0], team_data: teamData }]), { status: 200 }) : base(input, init));
  studio({ source: "veo", items: [{ match_id: "veo-a", moment_ids: ["h1"] }] });
  const user = userEvent.setup();
  await user.click(await screen.findByRole("checkbox", { name: "Team stats card" }));
  await user.selectOptions(screen.getByRole("combobox", { name: "Show the team stats for" }), "10");
  await vi.waitFor(() => expect(screen.getByRole("textbox", { name: "Reel name" })).toHaveValue("Norton Lindsay vs. Northgate CB"));
  await user.click(screen.getByRole("button", { name: /Make highlight reel/ }));
  await vi.waitFor(() => expect(posts().some(p => p.url === `${H}/veo/action`)).toBe(true));
  const call = vi.mocked(recordCard).mock.calls.find(c => c[0].kind === "stats")!;
  expect(call[0].stats).toEqual([{ label: "Goals", own: 2, opponent: 1 }, { label: "Corners", own: 5, opponent: 3 }]);
  expect(call[3]).toBe(10);
  expect(posts().find(p => p.url === `${H}/veo/action`)!.body.stats_card).toMatch(/^card-/);
});

// Owner request 2026-11-15: the account films two clubs; a Veo reel names the club its title names.
it("names a Veo reel with the club the match title names", async () => {
  stubFetch({ [`${H}/veo/library`]: [{ ...veo[0], title: "261108 RCW vs Northgate CB", team: "Racing Club Warwick" }], [`${H}/veo/account`]: idle,
    [`${H}/library`]: [], [`${H}/account`]: { state: "ready", busy: false, configured: true },
    "/api/settings/home-teams": { hudl: "Aston Villa", veo: "Norton Lindsay" }, "/api/notes": [],
    "/api/preferences": { primary_player_id: null }, "/api/matches": { total: 0, page: 1, page_size: 1, items: [] } });
  studio({ source: "veo", items: [{ match_id: "veo-a", moment_ids: ["h1"] }] });
  await vi.waitFor(() => expect(screen.getByRole("textbox", { name: "Reel name" })).toHaveValue("Racing Club Warwick vs. Northgate CB"));
});

// Owner report 2026-11-20: ticking Veo's team events (OUR GOAL, CORNER...) on the match page
// and pressing Make highlight reel showed 0 moments; the reel page only looked at Veo's own
// highlights.
it("keeps the team events picked on the match page in the reel", async () => {
  const withEvents = [{ ...veo[0], team_moments: [
    { id: "t-own-goal-125000", category: "OUR GOAL", time_s: 115, duration_s: 15, team: true, side: "own" },
    { id: "t-opponent-corner-kick-400000", category: "OPPONENT CORNER KICK", time_s: 390, duration_s: 15, team: true, side: "opponent" }] }];
  stub();
  const base = vi.mocked(fetch).getMockImplementation()!;
  vi.mocked(fetch).mockImplementation(async (input, init) =>
    String(input) === `${H}/veo/library` ? new Response(JSON.stringify(withEvents), { status: 200 }) : base(input, init));
  studio({ source: "veo", items: [{ match_id: "veo-a", moment_ids: ["h1", "t-own-goal-125000", "t-opponent-corner-kick-400000"] }] });
  expect(await screen.findByText(/3 moments from 1 match/)).toBeInTheDocument();
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: /Make highlight reel/ }));
  await vi.waitFor(() => expect(posts().some(p => p.url === `${H}/veo/action`)).toBe(true));
  expect(posts().find(p => p.url === `${H}/veo/action`)!.body.moment_ids)
    .toEqual(["h1", "t-own-goal-125000", "t-opponent-corner-kick-400000"]);
});

// Spec 1850 (owner request 2026-12-27): the home team is the one the match name puts first, ours or not.
const matchCardMade = () => vi.mocked(recordCard).mock.calls.map(c => c[0]).reverse().find(c => c.kind === "match");
const makeReel = async () => {
  await userEvent.click(screen.getByRole("button", { name: /Make highlight reel/ }));
  await vi.waitFor(() => expect(posts().some(p => p.url === `${H}/veo/action`)).toBe(true));
};
const serveMatch = (match: object) => {
  stub();
  const base = vi.mocked(fetch).getMockImplementation()!;
  vi.mocked(fetch).mockImplementation(async (input, init) => String(input) === `${H}/veo/library`
    ? new Response(JSON.stringify([{ ...veo[0], ...match }]), { status: 200 }) : base(input, init));
  studio({ source: "veo", items: [{ match_id: "veo-a", moment_ids: ["h1"] }] });
};
it("puts an away match the right way round, score and stats with it, and keeps our crest", async () => {
  serveMatch({ title: "261108 Northgate CB vs NL", score: { ours: 3, theirs: 1 }, team_data: { stats: { corners: { own: 5, opponent: 2 } }, events: [] } });
  await vi.waitFor(() => expect(screen.getByRole("textbox", { name: "Reel name" })).toHaveValue("Northgate CB vs. Norton Lindsay"));
  await userEvent.click(screen.getByRole("checkbox", { name: "Team stats card" }));
  await makeReel();
  expect(matchCardMade()).toMatchObject({ home: "Northgate CB", away: "Norton Lindsay", score: { ours: 1, theirs: 3 } });
  const cards = vi.mocked(recordCard).mock.calls.map(c => c[0]);
  expect(cards.reverse().find(c => c.kind === "stats")).toMatchObject({ home: "Northgate CB", stats: [{ label: "Corners", own: 2, opponent: 5 }] });
  expect(cards.reverse().find(c => c.kind === "opening")).toMatchObject({ crest: "Norton Lindsay" });
});
it("uses a team name typed in the studio on every card and in the reel's name", async () => {
  serveMatch({ title: "261108 NL vs Northgate CB" });
  await vi.waitFor(() => expect(screen.getByRole("textbox", { name: "Away team" })).toHaveValue("Northgate CB"));
  const away = screen.getByRole("textbox", { name: "Away team" }), home = screen.getByRole("textbox", { name: "Home team" });
  await userEvent.clear(away); await userEvent.type(away, "Northgate Colts Blues");
  await userEvent.clear(home); await userEvent.type(home, "Norton Lindsey FC");
  expect(screen.getByRole("textbox", { name: "Reel name" })).toHaveValue("Norton Lindsey FC vs. Northgate Colts Blues");
  await makeReel();
  expect(matchCardMade()).toMatchObject({ home: "Norton Lindsey FC", away: "Northgate Colts Blues", title: "Norton Lindsey FC v Northgate Colts Blues" });
  expect(vi.mocked(recordCard).mock.calls.map(c => c[0]).reverse().find(c => c.kind === "opening")).toMatchObject({ crest: "Norton Lindsey FC" });
});
it("goes back to the match's own name when a typed one is cleared", async () => {
  serveMatch({});
  const away = await screen.findByRole("textbox", { name: "Away team" });
  await userEvent.clear(away); await userEvent.tab();
  expect(away).toHaveValue("Northgate CB");
});
