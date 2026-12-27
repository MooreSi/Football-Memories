import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { stubFetch } from "../test/render";

vi.mock("../lib/reelCards", async (original) => ({
  ...(await original<typeof import("../lib/reelCards")>()),
  recordCard: vi.fn(async () => new Blob(["webm"], { type: "video/webm" })),
  loadCrest: vi.fn(async () => null),
  crestBugImage: vi.fn(async () => new Blob(["PNGDATA"], { type: "image/png" })),
}));
import { crestBugImage, recordCard } from "../lib/reelCards";
import { ReelStudioPage } from "./ReelStudioPage";

/** Spec 1340: the club crest on the opening and closing cards. */
const H = "http://127.0.0.1:8766";
const library = [{ id: "stoke", title: "261108 U11 v Stoke (A)", age_group: "U11", capture_key: "k", moments: [
  { id: "a", category: "Sam Example", time_s: 1, duration_s: 2 }] }];
beforeEach(() => { vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.mocked(recordCard).mockClear(); vi.mocked(crestBugImage).mockClear(); sessionStorage.clear(); });

function renderStudio(club: string | null, { oldHelper = false } = {}) {
  let n = 0;
  stubFetch({ [`${H}/library`]: library, [`${H}/account`]: { state: "ready", busy: false, configured: true },
    [`${H}/account/batch`]: { accepted: true }, "/api/preferences": { primary_player_id: null },
    "/api/matches": { total: club ? 1 : 0, page: 1, page_size: 1, items: club ? [{ id: 1, team_name: club }] : [] } });
  const base = vi.mocked(fetch).getMockImplementation()!;
  vi.mocked(fetch).mockImplementation(async (input, init) => {
    if (String(input) === `${H}/reel/cards`) {
      const png = JSON.parse(String(init?.body)).data === btoa("PNGDATA");
      if (png && oldHelper) return new Response(JSON.stringify({ detail: "Title cards must be a WebM or MP4 video." }), { status: 400 });
      n += 1;
      return new Response(JSON.stringify({ card_id: `${png ? "bug" : "card"}-${n}-xxxxxxxxxxxxxx` }), { status: 200 });
    }
    return base(input, init);
  });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[{ pathname: "/clips/reel/new", state: { items: [{ match_id: "stoke", moment_ids: ["a"] }], name: "Reel" } }]}>
        <Routes><Route path="/clips/reel/new" element={<ReelStudioPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** The reel this test asked for has gone to the helper. Without the wait it went on being made into the next test, whose
 *  requests it then landed among: that failed the corner crest tests whenever the machine was busy. */
const made = () => vi.waitFor(() => expect(batchReel()).toBeTruthy());

const recorded = (kind: string) => vi.mocked(recordCard).mock.calls.map((c) => c[0]).find((c) => c.kind === kind);

it("puts the club crest on the opening and closing cards by default", async () => {
  renderStudio("Aston Villa");
  const opening = await screen.findByRole("checkbox", { name: "Show our crest on the opening card" });
  await vi.waitFor(() => expect(opening).toBeChecked());
  expect(screen.getByRole("checkbox", { name: "Show our crest on the closing card" })).toBeChecked();
  await userEvent.click(screen.getByRole("button", { name: /Make highlight reel/ }));
  await vi.waitFor(() => expect(recorded("closing")).toBeTruthy());
  expect(recorded("opening")).toMatchObject({ crest: "Aston Villa" });
  expect(recorded("closing")).toMatchObject({ crest: "Aston Villa" });
  await made();
});

it("leaves the crest off a card when unticked", async () => {
  renderStudio("Aston Villa");
  const opening = await screen.findByRole("checkbox", { name: "Show our crest on the opening card" });
  await vi.waitFor(() => expect(opening).toBeChecked());
  await userEvent.click(opening);
  await userEvent.click(screen.getByRole("button", { name: /Make highlight reel/ }));
  await vi.waitFor(() => expect(recorded("closing")).toBeTruthy());
  expect(recorded("opening")?.crest).toBeUndefined();
  expect(recorded("closing")).toMatchObject({ crest: "Aston Villa" });
  await made();
});

it("cannot show a crest when the club is not known", async () => {
  renderStudio(null);
  const opening = await screen.findByRole("checkbox", { name: "Show our crest on the opening card" });
  expect(opening).toBeDisabled();
  expect(opening).not.toBeChecked();
});

it("offers the Christmas styles", async () => {
  renderStudio("Aston Villa");
  await screen.findByRole("checkbox", { name: "Show our crest on the opening card" });
  for (const label of ["Christmas Night", "Festive Studio", "Winter Wonderland", "Boxing Day"]) {
    expect(screen.getAllByRole("radio", { name: label }).length).toBeGreaterThan(0);
  }
});

/** Spec 1350: the club crest in the top-right corner of the footage. */
const batchReel = () => {
  const call = vi.mocked(fetch).mock.calls.find(([url]) => String(url) === `${H}/account/batch`);
  return call ? JSON.parse(String(call[1]?.body)).reel : undefined;
};

it("puts the club crest in the corner of the footage by default", async () => {
  renderStudio("Aston Villa");
  const box = await screen.findByRole("checkbox", { name: "Show our crest in the corner of the footage" });
  await vi.waitFor(() => expect(box).toBeChecked());
  await userEvent.click(screen.getByRole("button", { name: /Make highlight reel/ }));
  await vi.waitFor(() => expect(batchReel()).toBeTruthy());
  expect(vi.mocked(crestBugImage).mock.calls[0][0]).toBe("Aston Villa");
  expect(batchReel().bug_card).toMatch(/^bug-/);
});

it("leaves the footage clean when the corner crest is unticked", async () => {
  renderStudio("Aston Villa");
  const box = await screen.findByRole("checkbox", { name: "Show our crest in the corner of the footage" });
  await vi.waitFor(() => expect(box).toBeChecked());
  await userEvent.click(box);
  await userEvent.click(screen.getByRole("button", { name: /Make highlight reel/ }));
  await vi.waitFor(() => expect(batchReel()).toBeTruthy());
  expect(crestBugImage).not.toHaveBeenCalled();
  expect(batchReel()).not.toHaveProperty("bug_card");
});

it("still makes the reel, without the corner crest, on a helper too old for it", async () => {
  renderStudio("Aston Villa", { oldHelper: true });
  const box = await screen.findByRole("checkbox", { name: "Show our crest in the corner of the footage" });
  await vi.waitFor(() => expect(box).toBeChecked());
  await userEvent.click(screen.getByRole("button", { name: /Make highlight reel/ }));
  await vi.waitFor(() => expect(batchReel()).toBeTruthy());
  expect(batchReel()).not.toHaveProperty("bug_card");
  expect(await screen.findByText(/update the desktop helper/i)).toBeInTheDocument();
});

it("cannot put a crest on the footage when the club is not known", async () => {
  renderStudio(null);
  const box = await screen.findByRole("checkbox", { name: "Show our crest in the corner of the footage" });
  expect(box).toBeDisabled();
  expect(box).not.toBeChecked();
});
