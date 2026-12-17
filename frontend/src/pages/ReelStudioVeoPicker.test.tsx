import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { stubFetch } from "../test/render";

vi.mock("../lib/reelCards", async (original) => ({
  ...(await original<typeof import("../lib/reelCards")>()),
  recordCard: vi.fn(async () => new Blob(["webm"], { type: "video/webm" })),
  loadCrest: vi.fn(async () => null),
}));
import { ReelStudioPage } from "./ReelStudioPage";

// Spec 1370 (owner request 2026-12-17): Veo matches in the Reel Studio's picker. A reel is
// Hudl or Veo footage; a Veo reel may now take several Veo matches. Synthetic data only.
const H = "http://127.0.0.1:8766";
const hudl = [{ id: "stoke", title: "261108 U11 v Stoke (A)", age_group: "U11", capture_key: "k", moments: [
  { id: "s1", category: "Goal", time_s: 10, duration_s: 5 }] }];
const veo = [
  { id: "veo-a", source: "veo", title: "261108 NL vs Northgate CB", age_group: "Unclassified", season_label: "2026/27", available: true,
    moments: [{ id: "a1", category: "GOAL", time_s: 61, duration_s: 20 }, { id: "a2", category: "SHOT ON GOAL", time_s: 120, duration_s: 20 }],
    team_moments: [{ id: "a3", category: "CORNER", time_s: 300, duration_s: 10, team: true }] },
  { id: "veo-b", source: "veo", title: "261101 NL vs Southgate", age_group: "Unclassified", season_label: "2026/27", available: true,
    moments: [{ id: "b1", category: "GOAL", time_s: 30, duration_s: 20 }, { id: "b2", category: "GOAL", time_s: 900, duration_s: 20 }] },
  { id: "veo-old", source: "veo", title: "250901 NL vs Gone FC", age_group: "Unclassified", available: false, expiration_status: "expired",
    moments: [{ id: "o1", category: "GOAL", time_s: 30, duration_s: 20 }] },
];
const idle = { configured: true, state: "ready", busy: false, message: "", summary: null };
beforeEach(() => { vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); sessionStorage.clear(); });

function renderStudio(veoMatches: unknown[] = veo, state: unknown = null) {
  let n = 0;
  stubFetch({ [`${H}/veo/library`]: veoMatches, [`${H}/veo/account`]: idle, [`${H}/veo/action`]: { accepted: true },
    [`${H}/library`]: hudl, [`${H}/account`]: { state: "ready", busy: false, configured: true },
    "/api/settings/home-teams": { hudl: "Aston Villa", veo: "Norton Lindsay" }, "/api/notes": [],
    "/api/preferences": { primary_player_id: null }, "/api/matches": { total: 0, page: 1, page_size: 1, items: [] } });
  const base = vi.mocked(fetch).getMockImplementation()!;
  vi.mocked(fetch).mockImplementation(async (input, init) => {
    if (String(input) === `${H}/reel/cards`) { n += 1; return new Response(JSON.stringify({ card_id: `card-${n}-xxxxxxxxxxxxxx` }), { status: 200 }); }
    return base(input, init);
  });
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[{ pathname: "/clips/reel/new", state }]}>
      <Routes><Route path="/clips/reel/new" element={<ReelStudioPage />} /></Routes>
    </MemoryRouter></QueryClientProvider>);
}

const posts = () => vi.mocked(fetch).mock.calls.filter(([, init]) => init?.method === "POST")
  .map(([input, init]) => ({ url: String(input), body: JSON.parse(String(init?.body ?? "null")) }));

async function veoTab() {
  await userEvent.click(await screen.findByRole("button", { name: "Veo" }));
  return screen.findByRole("group", { name: "Matches" });
}

async function make() {
  await userEvent.click(screen.getByRole("button", { name: /Style the reel/ }));
  await userEvent.click(await screen.findByRole("button", { name: /Make highlight reel/ }));
  await vi.waitFor(() => expect(posts().some((p) => p.url === `${H}/veo/action`)).toBe(true));
  return posts().find((p) => p.url === `${H}/veo/action`)!.body;
}

it("lists the Veo matches Veo still has, and no players", async () => {
  renderStudio();
  const box = await veoTab();
  expect(await within(box).findByRole("checkbox", { name: /Northgate/ })).toBeInTheDocument();
  expect(within(box).getByRole("checkbox", { name: /Southgate/ })).toBeInTheDocument();
  expect(within(box).queryByRole("checkbox", { name: /Gone FC/ })).toBeNull(); // expired
  expect(within(box).queryByRole("checkbox", { name: /Stoke/ })).toBeNull(); // Hudl stays on its tab
  expect(screen.queryByRole("group", { name: "Players" })).toBeNull();
  expect(screen.getByRole("note", { name: "Veo footage" })).toHaveTextContent(/Veo matches do not name players/);
});

it("makes one reel from several Veo matches, oldest first, with a card for each", async () => {
  renderStudio();
  const box = await veoTab();
  await userEvent.click(await within(box).findByRole("checkbox", { name: /Northgate/ }));
  await userEvent.click(within(box).getByRole("checkbox", { name: /Southgate/ }));
  const sent = await make();
  expect(sent.action).toBe("reel");
  expect(sent.match_id).toBeUndefined();
  expect(sent.matches).toEqual([
    { match_id: "veo-b", moment_ids: ["b1", "b2"], match_card: "card-2-xxxxxxxxxxxxxx" },
    { match_id: "veo-a", moment_ids: ["a1", "a2", "a3"], match_card: "card-3-xxxxxxxxxxxxxx" },
  ]); // the team event (corner) is footage too
  expect(sent.opening_card).toBe("card-1-xxxxxxxxxxxxxx");
  expect(sent.closing_card).toBe("card-4-xxxxxxxxxxxxxx");
  expect(posts().some((p) => p.url === `${H}/account/batch`)).toBe(false);
});

it("narrows Veo matches to the kinds of moment picked", async () => {
  renderStudio();
  await veoTab();
  await userEvent.click(within(screen.getByRole("group", { name: "Moments" })).getByRole("button", { name: /^GOAL/ }));
  const sent = await make();
  expect(sent.matches.map((m: { match_id: string; moment_ids: string[] }) => [m.match_id, m.moment_ids]))
    .toEqual([["veo-b", ["b1", "b2"]], ["veo-a", ["a1"]]]);
});

it("sends one Veo match as the one-match request older helpers know", async () => {
  renderStudio();
  const box = await veoTab();
  await userEvent.click(await within(box).findByRole("checkbox", { name: /Southgate/ }));
  const sent = await make();
  expect(sent.match_id).toBe("veo-b");
  expect(sent.moment_ids).toEqual(["b1", "b2"]);
  expect(sent.matches).toBeUndefined();
});

it("holds back a Veo match with more highlights than the helper takes", async () => {
  const many = Array.from({ length: 151 }, (_, i) => ({ id: `m${i}`, category: "GOAL", time_s: i * 30, duration_s: 10 }));
  renderStudio([{ ...veo[1], moments: many }]);
  const box = await veoTab();
  await userEvent.click(await within(box).findByRole("checkbox", { name: /Southgate/ }));
  expect(screen.getByRole("button", { name: /Style the reel/ })).toBeDisabled();
  expect(screen.getByText(/at most 150 highlights from one Veo match/)).toBeInTheDocument();
});

it("names each Veo match's card with the club that match is for", async () => {
  const warwick = { id: "veo-w", source: "veo", title: "261025 Racing Club Warwick vs. Cropredy", team: "Racing Club Warwick",
    age_group: "Unclassified", available: true, moments: [{ id: "w1", category: "GOAL", time_s: 30, duration_s: 20 }] };
  renderStudio([veo[0], warwick], { source: "veo", items: [{ match_id: "veo-w", moment_ids: ["w1"] }, { match_id: "veo-a", moment_ids: ["a1"] }] });
  const list = await screen.findByRole("list", { name: "Matches in this reel" });
  await vi.waitFor(() => expect(within(list).getByText(/Racing Club Warwick v Cropredy/)).toBeInTheDocument());
  expect(within(list).getByText(/Norton Lindsay v Northgate CB/)).toBeInTheDocument();
  expect(within(list).queryByText(/Norton Lindsay v Cropredy/)).toBeNull();
});

// Owner report 2026-12-17: the Veo list showed blank. Switching from a long Hudl list scrolled
// to its foot kept that scroll on the short Veo list, so the rows sat out of view.
it("starts the match list at the top when the footage changes", async () => {
  renderStudio();
  const hudlBox = await screen.findByRole("group", { name: "Matches" });
  await within(hudlBox).findByRole("checkbox", { name: /Stoke/ });
  within(hudlBox).getByRole("list").scrollTop = 4000;
  const box = await veoTab();
  await within(box).findByRole("checkbox", { name: /Northgate/ });
  expect(within(box).getByRole("list").scrollTop).toBe(0);
});
