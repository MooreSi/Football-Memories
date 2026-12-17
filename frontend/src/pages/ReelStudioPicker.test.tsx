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

// Spec 1360 (owner request 2026-12-17): the studio's own footage picker. Matches, players
// and kinds of moment, any number of each, then single moments left out by hand.
const H = "http://127.0.0.1:8766";
const library = [
  { id: "stoke", title: "261108 U11 v Stoke (A)", age_group: "U11", capture_key: "k", moments: [
    { id: "s1", category: "Sam Example", time_s: 10, duration_s: 5 }, { id: "s2", category: "Goal", time_s: 20, duration_s: 6 },
    { id: "s3", category: "Alex Sample", time_s: 30, duration_s: 4 }, { id: "s4", category: "Corner", time_s: 40, duration_s: 3 }] },
  { id: "wba", title: "261101 U11s v West Brom (A)", age_group: "U11", capture_key: "j", moments: [
    { id: "w1", category: "Sam Example", time_s: 5, duration_s: 5 }, { id: "w2", category: "Goal", time_s: 15, duration_s: 6 },
    { id: "w3", category: "Jo Other", time_s: 25, duration_s: 4 }] },
  { id: "vale", title: "261025 U11 v Port Vale (H)", age_group: "U11", capture_key: "v", moments: [
    { id: "v1", category: "Alex Sample", time_s: 7, duration_s: 5 }, { id: "v2", category: "Goal", time_s: 17, duration_s: 6 }] },
];
beforeEach(() => { vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); sessionStorage.clear(); });

function renderStudio(state: unknown = null) {
  let n = 0;
  stubFetch({ [`${H}/library`]: library, [`${H}/account`]: { state: "ready", busy: false, configured: true },
    [`${H}/account/batch`]: { accepted: true }, "/api/preferences": { primary_player_id: null },
    "/api/matches": { total: 0, page: 1, page_size: 1, items: [] } });
  const base = vi.mocked(fetch).getMockImplementation()!;
  vi.mocked(fetch).mockImplementation(async (input, init) => {
    if (String(input) === `${H}/reel/cards`) { n += 1; return new Response(JSON.stringify({ card_id: `card-${n}-xxxxxxxxxxxxxx` }), { status: 200 }); }
    return base(input, init);
  });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[{ pathname: "/clips/reel/new", state }]}>
        <Routes><Route path="/clips/reel/new" element={<ReelStudioPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function makeAndReadItems() {
  await userEvent.click(await screen.findByRole("button", { name: /Make highlight reel/ }));
  await vi.waitFor(() => expect(vi.mocked(fetch).mock.calls.some(([u]) => String(u) === `${H}/account/batch`)).toBe(true));
  const batch = vi.mocked(fetch).mock.calls.find(([u]) => String(u) === `${H}/account/batch`)!;
  return (JSON.parse(String(batch[1]?.body)).items as { match_id: string; moment_ids?: string[] }[])
    .map(({ match_id, moment_ids }) => ({ match_id, moment_ids }));
}

const matchesBox = () => screen.findByRole("group", { name: "Matches" });

it("makes a reel of every moment in the matches ticked", async () => {
  renderStudio();
  const box = await matchesBox();
  await userEvent.click(await within(box).findByRole("checkbox", { name: /Stoke City/ }));
  await userEvent.click(within(box).getByRole("checkbox", { name: /West Brom/ }));
  await userEvent.click(screen.getByRole("button", { name: /Style the reel/ }));
  expect(await makeAndReadItems()).toEqual([
    { match_id: "wba", moment_ids: ["w1", "w2", "w3"] },
    { match_id: "stoke", moment_ids: ["s1", "s2", "s3", "s4"] },
  ]); // Port Vale's moments are not in it
});

it("takes several players' moments from every match when no match is ticked", async () => {
  renderStudio();
  const players = await screen.findByRole("group", { name: "Players" });
  await userEvent.click(await within(players).findByRole("button", { name: /Sam Example/ }));
  await userEvent.click(within(players).getByRole("button", { name: /Alex Sample/ }));
  await userEvent.click(screen.getByRole("button", { name: /Style the reel/ }));
  expect(await makeAndReadItems()).toEqual([
    { match_id: "vale", moment_ids: ["v1"] },
    { match_id: "wba", moment_ids: ["w1"] },
    { match_id: "stoke", moment_ids: ["s1", "s3"] },
  ]); // Jo Other and the goals are not in it
});

it("takes only the kinds of moment picked", async () => {
  renderStudio();
  const box = await matchesBox();
  await userEvent.click(await within(box).findByRole("checkbox", { name: /Stoke City/ }));
  const kinds = screen.getByRole("group", { name: "Moments" });
  await userEvent.click(within(kinds).getByRole("button", { name: /^Goal/ }));
  await userEvent.click(screen.getByRole("button", { name: /Style the reel/ }));
  expect(await makeAndReadItems()).toEqual([{ match_id: "stoke", moment_ids: ["s2"] }]); // no corner, no other match
});

it("leaves out a moment unticked in the review", async () => {
  renderStudio();
  const box = await matchesBox();
  await userEvent.click(await within(box).findByRole("checkbox", { name: /Stoke City/ }));
  const review = screen.getByRole("region", { name: "Moments in this reel" });
  await userEvent.click(within(review).getByRole("checkbox", { name: /0:30 Alex Sample/ }));
  expect(screen.getByRole("status", { name: "Reel summary" })).toHaveTextContent(/3 moments/);
  await userEvent.click(screen.getByRole("button", { name: /Style the reel/ }));
  expect(await makeAndReadItems()).toEqual([{ match_id: "stoke", moment_ids: ["s1", "s2", "s4"] }]);
});

it("reopens the picker as it was and replaces the footage with the new choice", async () => {
  renderStudio();
  const box = await matchesBox();
  await userEvent.click(await within(box).findByRole("checkbox", { name: /Stoke City/ }));
  await userEvent.click(screen.getByRole("button", { name: /Style the reel/ }));
  await screen.findByRole("list", { name: "Matches in this reel" });
  await userEvent.click(screen.getByRole("button", { name: /Change footage/ }));
  const again = await matchesBox();
  expect(within(again).getByRole("checkbox", { name: /Stoke City/ })).toBeChecked();
  await userEvent.click(within(again).getByRole("checkbox", { name: /Stoke City/ }));
  await userEvent.click(within(again).getByRole("checkbox", { name: /Port Vale/ }));
  await userEvent.click(screen.getByRole("button", { name: /Style the reel/ }));
  expect(await makeAndReadItems()).toEqual([{ match_id: "vale", moment_ids: ["v1", "v2"] }]);
});

it("reopens a selection from Clips with its matches ticked", async () => {
  renderStudio({ items: [{ match_id: "wba", codes: ["Goal"] }] });
  await screen.findByRole("list", { name: "Matches in this reel" });
  await userEvent.click(screen.getByRole("button", { name: /Change footage/ }));
  const box = await matchesBox();
  expect(within(box).getByRole("checkbox", { name: /West Brom/ })).toBeChecked();
  expect(within(box).getByRole("checkbox", { name: /Stoke City/ })).not.toBeChecked();
});

it("cannot style a reel before anything is chosen", async () => {
  renderStudio();
  await matchesBox();
  expect(screen.getByRole("button", { name: /Style the reel/ })).toBeDisabled();
});
