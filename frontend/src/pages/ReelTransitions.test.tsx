import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { stubFetch } from "../test/render";

/** Spec 1310 (owner request 2026-12-15): broadcast transitions chosen in the Reel Studio,
 *  and a player reel picked by player, moment and number of games. */
vi.mock("../lib/reelCards", async (original) => ({
  ...(await original<typeof import("../lib/reelCards")>()),
  recordCard: vi.fn(async () => new Blob(["webm"], { type: "video/webm" })),
  loadCrest: vi.fn(async () => null),
}));
import { recordCard } from "../lib/reelCards";
import { ReelStudioPage } from "./ReelStudioPage";

const H = "http://127.0.0.1:8766";
const library = [
  { id: "stoke", title: "261108 U11 v Stoke (A)", age_group: "U11", capture_key: "k", moments: [
    { id: "a", category: "Sam Example", time_s: 1, duration_s: 2 }, { id: "b", category: "Sam Example", time_s: 9, duration_s: 2 }] },
  { id: "wba", title: "261101 U11s v West Brom (A)", age_group: "U11", capture_key: "j", moments: [
    { id: "c", category: "Sam Example", time_s: 3, duration_s: 2 }] },
];
beforeEach(() => { vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); sessionStorage.clear(); localStorage.clear(); });

function renderStudio(state: unknown) {
  let n = 0;
  stubFetch({ [`${H}/library`]: library, [`${H}/account`]: { state: "ready", busy: false, configured: true },
    [`${H}/account/batch`]: { accepted: true }, "/api/preferences": { primary_player_id: null },
    "/api/goals": {}, "/api/matches": { total: 0, page: 1, page_size: 1, items: [] } });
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

async function make() {
  await userEvent.click(screen.getByRole("button", { name: /Make highlight reel/ }));
  await vi.waitFor(() => expect(vi.mocked(fetch).mock.calls.some(([u]) => String(u) === `${H}/account/batch`)).toBe(true));
  const batch = vi.mocked(fetch).mock.calls.find(([u]) => String(u) === `${H}/account/batch`)!;
  return JSON.parse(String(batch[1]?.body));
}

const reel = { items: [{ match_id: "stoke", codes: ["Sam Example"] }, { match_id: "wba", codes: ["Sam Example"] }], name: "Sam" };

it("records the broadcast stinger and sends it with the reel, and remembers the choice", async () => {
  renderStudio(reel);
  await screen.findByRole("list", { name: "Matches in this reel" });
  await userEvent.click(screen.getByRole("radio", { name: "Broadcast stinger" }));
  expect(screen.getByRole("tab", { name: "Transition" })).toHaveAttribute("aria-selected", "true");
  const body = await make();
  const uploads = vi.mocked(fetch).mock.calls.filter(([u]) => String(u) === `${H}/reel/cards`);
  expect(uploads).toHaveLength(5); // opening, two match cards, closing, the stinger
  expect(vi.mocked(recordCard).mock.calls.at(-1)?.[0]).toMatchObject({ kind: "stinger" });
  expect(body.reel.transition).toEqual({ style: "stinger", stinger_card: "card-5-xxxxxxxxxxxxxx" });
  expect(localStorage.getItem("fm.reel.transition")).toBe("stinger");
});

it("a dip to black needs no stinger; a straight cut sends no transition", async () => {
  localStorage.setItem("fm.reel.transition", "dip");
  renderStudio(reel);
  await screen.findByRole("list", { name: "Matches in this reel" });
  expect(screen.getByRole("radio", { name: "Dip to black" })).toBeChecked();
  // Spec 1850: every style can be watched before the reel is made, not only the stinger.
  await userEvent.click(screen.getByRole("tab", { name: "Transition" }));
  expect(screen.getByRole("img", { name: "Dip to black preview" })).toBeInTheDocument();
  const body = await make();
  expect(vi.mocked(fetch).mock.calls.filter(([u]) => String(u) === `${H}/reel/cards`)).toHaveLength(4);
  expect(body.reel.transition).toEqual({ style: "dip", stinger_card: null });
});

it("shows each style as it is picked, and nothing for a straight cut", async () => {
  renderStudio(reel);
  await screen.findByRole("list", { name: "Matches in this reel" });
  for (const style of ["Replay flash", "Slide", "Dip to black"]) {
    await userEvent.click(screen.getByRole("radio", { name: style }));
    expect(screen.getByRole("tab", { name: "Transition" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("img", { name: `${style} preview` })).toBeInTheDocument();
  }
  await userEvent.click(screen.getByRole("radio", { name: "Straight cut" }));
  expect(screen.queryByRole("tab", { name: "Transition" })).toBeNull();
  expect(screen.getByRole("tab", { name: "Opening" })).toHaveAttribute("aria-selected", "true");
});

it("with no moments chosen, a player reel picks the player's moments from their last games", async () => {
  renderStudio(null);
  const picker = await screen.findByRole("region", { name: "Player reel" });
  await vi.waitFor(() => expect(within(picker).getByRole("combobox", { name: "Player" })).toHaveValue("Sam Example"));
  await userEvent.selectOptions(within(picker).getByRole("combobox", { name: "Moment" }), "tagged");
  await userEvent.selectOptions(within(picker).getByRole("combobox", { name: "Games" }), "1");
  expect(within(picker).getByRole("status")).toHaveTextContent("2 tagged moments from the last game Sam Example played");
  await userEvent.click(within(picker).getByRole("button", { name: /Open in Reel Studio/ }));
  const matches = await screen.findByRole("list", { name: "Matches in this reel" });
  expect(within(matches).getAllByRole("listitem")).toHaveLength(1);
  expect(within(matches).getByText(/Stoke/)).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Reel name" })).toHaveValue("Sam Example: highlights, last game");
});
