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

const H = "http://127.0.0.1:8766";
const library = [
  { id: "stoke", title: "261108 U11 v Stoke (A)", age_group: "U11", capture_key: "k", moments: [
    { id: "a", category: "Sam Example", time_s: 1, duration_s: 2 }, { id: "b", category: "Goal", time_s: 9, duration_s: 2 }] },
  { id: "wba", title: "261101 U11s v West Brom (A)", age_group: "U11", capture_key: "j", moments: [
    { id: "c", category: "Sam Example", time_s: 3, duration_s: 2 }] },
];
beforeEach(() => { vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); sessionStorage.clear(); });

function renderStudio(state: unknown, matches: unknown[] = library, account: unknown = { state: "ready", busy: false, configured: true }) {
  let n = 0;
  const calls = stubFetch({ [`${H}/library`]: matches, [`${H}/account`]: account,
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
  return calls;
}

it("auto-fills a card for each match and makes the reel with uploaded animated cards", async () => {
  renderStudio({ items: [{ match_id: "stoke", codes: ["Sam Example"] }, { match_id: "wba", codes: ["Sam Example"] }], name: "Sam Example highlights" });
  const matches = await screen.findByRole("list", { name: "Matches in this reel" });
  const first = await within(matches).findByText(/Stoke City/);
  expect(first).toBeInTheDocument();
  expect(within(matches).getByText(/8 November 2026/)).toBeInTheDocument();
  expect(within(matches).getByText(/1 November 2026/)).toBeInTheDocument();
  expect(screen.getAllByRole("radio", { name: "Trophy gold" }).length).toBeGreaterThan(0);
  await userEvent.click(screen.getByRole("button", { name: /Make highlight reel/ }));
  await vi.waitFor(() => expect(vi.mocked(fetch).mock.calls.some(([u]) => String(u) === `${H}/account/batch`)).toBe(true));
  const uploads = vi.mocked(fetch).mock.calls.filter(([u]) => String(u) === `${H}/reel/cards`);
  expect(uploads).toHaveLength(4); // opening, two match cards, closing
  const batch = vi.mocked(fetch).mock.calls.find(([u]) => String(u) === `${H}/account/batch`)!;
  const body = JSON.parse(String(batch[1]?.body));
  expect(body.combined).toBe(true);
  expect(body.reel).toEqual({ name: "Sam Example highlights", opening_card: "card-1-xxxxxxxxxxxxxx", closing_card: "card-4-xxxxxxxxxxxxxx" });
  expect(body.items).toEqual([
    { match_id: "stoke", codes: ["Sam Example"], card_id: "card-2-xxxxxxxxxxxxxx" },
    { match_id: "wba", codes: ["Sam Example"], card_id: "card-3-xxxxxxxxxxxxxx" },
  ]);
});

it("can leave out the per-match cards", async () => {
  renderStudio({ items: [{ match_id: "stoke", moment_ids: ["a"] }] });
  await screen.findByRole("list", { name: "Matches in this reel" });
  await userEvent.click(screen.getByRole("checkbox", { name: "Title card before each match" }));
  await userEvent.click(screen.getByRole("button", { name: /Make highlight reel/ }));
  await vi.waitFor(() => expect(vi.mocked(fetch).mock.calls.some(([u]) => String(u) === `${H}/account/batch`)).toBe(true));
  const batch = vi.mocked(fetch).mock.calls.find(([u]) => String(u) === `${H}/account/batch`)!;
  expect(JSON.parse(String(batch[1]?.body)).items).toEqual([{ match_id: "stoke", moment_ids: ["a"] }]);
});

it("asks for moments when opened without a selection", async () => {
  renderStudio(null);
  expect(await screen.findByText(/Choose moments first/)).toBeInTheDocument();
});

it("makes one reel per match with each match's card and the closing card, and no opening card", async () => {
  renderStudio({ items: [{ match_id: "stoke", codes: ["Sam Example"] }, { match_id: "wba", codes: ["Sam Example"] }], name: "Sam Example highlights", per_match: true });
  await screen.findByRole("list", { name: "Matches in this reel" });
  expect(screen.getByRole("radio", { name: /One reel per match/ })).toBeChecked();
  expect(screen.queryByRole("checkbox", { name: "Opening card" })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: /Make 2 highlight reels/ }));
  await vi.waitFor(() => expect(vi.mocked(fetch).mock.calls.some(([u]) => String(u) === `${H}/account/batch`)).toBe(true));
  const uploads = vi.mocked(fetch).mock.calls.filter(([u]) => String(u) === `${H}/reel/cards`);
  expect(uploads).toHaveLength(3); // two match cards, closing
  const batch = vi.mocked(fetch).mock.calls.find(([u]) => String(u) === `${H}/account/batch`)!;
  const body = JSON.parse(String(batch[1]?.body));
  expect(body.reel).toEqual({ name: "Sam Example highlights", opening_card: null, closing_card: "card-3-xxxxxxxxxxxxxx", per_match: true });
  expect(body.items).toEqual([
    { match_id: "stoke", codes: ["Sam Example"], card_id: "card-1-xxxxxxxxxxxxxx" },
    { match_id: "wba", codes: ["Sam Example"], card_id: "card-2-xxxxxxxxxxxxxx" },
  ]);
});

it("switches from one reel to one per match in the studio", async () => {
  renderStudio({ items: [{ match_id: "stoke", codes: ["Sam Example"] }, { match_id: "wba", codes: ["Sam Example"] }] });
  await screen.findByRole("list", { name: "Matches in this reel" });
  expect(screen.getByRole("radio", { name: /One reel$/ })).toBeChecked();
  expect(screen.getByRole("checkbox", { name: "Opening card" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("radio", { name: /One reel per match/ }));
  expect(screen.queryByRole("checkbox", { name: "Opening card" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Make 2 highlight reels/ })).toBeInTheDocument();
});

// Owner request 2026-11-15: a team stats card after each Hudl match's moments.
it("sends a team stats card for each match that has side-named tags", async () => {
  renderStudio({ items: [{ match_id: "stoke", codes: ["Sam Example"] }], name: "Sam" }, [{ ...library[0], moments: [...library[0].moments,
    { id: "x1", category: "OPPOSITION CORNER", time_s: 20, duration_s: 1 }, { id: "x2", category: "U11 CORNER", time_s: 30, duration_s: 1 }] }]);
  const user = userEvent.setup();
  await user.click(await screen.findByRole("checkbox", { name: "Team stats card" }));
  await user.click(screen.getByRole("button", { name: /Make highlight reel/ }));
  await vi.waitFor(() => expect(vi.mocked(fetch).mock.calls.some(([u]) => String(u) === `${H}/account/batch`)).toBe(true));
  const body = JSON.parse(String(vi.mocked(fetch).mock.calls.find(([u]) => String(u) === `${H}/account/batch`)![1]?.body));
  expect(body.items[0].stats_card_id).toMatch(/^card-/);
});

it("shows the closing card when a closing style is picked while the stinger transition is on", async () => {
  renderStudio({ items: [{ match_id: "stoke", moment_ids: ["a"] }] });
  await screen.findByRole("list", { name: "Matches in this reel" });
  await userEvent.click(screen.getByRole("radio", { name: "Broadcast stinger" }));
  const closing = screen.getByRole("group", { name: "Closing style" });
  const radios = within(closing).getAllByRole("radio");
  await userEvent.click(radios.find((r) => !(r as HTMLInputElement).checked)!);
  expect(screen.getByRole("tab", { name: "Closing" })).toHaveAttribute("aria-selected", "true");
});

// Owner report 2026-12-16: a reel failed while nobody watched, the helper restarted, and
// Reel Studio showed nothing. The helper's last reel failure is shown when the studio opens.
const FAILED = { state: "error", busy: false, configured: true, failed_kind: "reel",
  message: "Your last highlight reel did not finish: A reel part could not be encoded; nothing was saved." };

it("shows the last reel failure when the studio opens", async () => {
  renderStudio({ items: [{ match_id: "stoke", moment_ids: ["a"] }] }, library, FAILED);
  expect(await screen.findByRole("alert")).toHaveTextContent(/did not finish: A reel part could not be encoded/);
});

it("shows the last reel failure when opened without a selection", async () => {
  renderStudio(null, library, FAILED);
  expect(await screen.findByRole("alert")).toHaveTextContent(/did not finish/);
});

it("does not show a helper error that is not about a reel", async () => {
  renderStudio({ items: [{ match_id: "stoke", moment_ids: ["a"] }] }, library,
    { state: "error", busy: false, configured: true, message: "Hudl sign-in failed." });
  await screen.findByRole("list", { name: "Matches in this reel" });
  await vi.waitFor(() => expect(vi.mocked(fetch).mock.calls.some(([u]) => String(u) === `${H}/account`)).toBe(true));
  expect(screen.queryByText("Hudl sign-in failed.")).not.toBeInTheDocument();
});
