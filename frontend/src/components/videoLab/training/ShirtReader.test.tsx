import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../../test/render";
import { ShirtReader } from "./ShirtReader";
import { doingNow, outcome, unseen, type ReaderVersion, type ShirtReaderState } from "./readerState";

/* App spec 1880: the shirt reader teaches itself; the page shows what it learnt from, how each version did and which is used. */
const FIRST = "built-in-aaaaaaaaaaaa", TAUGHT = "taught-bbbbbbbbbbbb", WORSE = "taught-cccccccccccc";
const version = (id: string, more: Partial<ReaderVersion>): ReaderVersion => ({ id, made_at: "2026-12-28T01:00:00Z", verdict: "better", why: "better", taught: [], sets: [], ...more });
const SETS: ReaderVersion["sets"] = [
  { name: "Part 3", kind: "by-eye", pictures: 1000, live: { right: 500, wrong: 20 }, new: { right: 600, wrong: 5 } },
  { name: "RCW vs CG", kind: "match", pictures: 200, live: { right: 100, wrong: 3 }, new: { right: 110, wrong: 1 } },
  { name: "an older kit", kind: "taught", pictures: 90, live: { right: 80, wrong: 0 }, new: { right: 81, wrong: 0 } },
];
const STATE: ShirtReaderState = { ready: true, auto: true, asked: false, doing: "idle", title: null, waiting: false, since: null, in_use: TAUGHT, in_use_since: null, last_failed: false,
  versions: [version(WORSE, { verdict: "not-better", why: "more-wrong", sets: SETS }), version(TAUGHT, { sets: SETS }), version(FIRST, { verdict: "built-in", why: null })],
  matches: [{ title: "RCW vs CG", state: "ready", pictures: 1200, yours: 30, shirts: 7 }, { title: "Studley", state: "ready", pictures: 4000, yours: 0, shirts: 7 }] };

function serve(state: Partial<ShirtReaderState> = {}, status = 200) {
  const posts: { url: string; body: unknown }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith("/_portal/api/me")) return Response.json({ csrf_token: "synthetic-csrf" });
    if (init?.method === "POST") { posts.push({ url: url.split("/shirt-reader/")[1], body: JSON.parse(init.body as string) }); return Response.json({ state: "queued" }, { status: 202 }); }
    return Response.json({ ...STATE, ...state }, { status });
  }));
  return posts;
}
afterEach(() => vi.unstubAllGlobals());

it("shows how each version did on unseen pictures only, and which one is used", async () => {
  serve();
  renderWithProviders(<ShirtReader />);
  const rows = within(await screen.findByRole("table", { name: "Shirt reader versions" })).getAllByRole("row").slice(1);
  expect(rows).toHaveLength(3);
  expect(rows[1]).toHaveTextContent("600 right, 23 wrong"); // before
  expect(rows[1]).toHaveTextContent("710 right, 6 wrong"); // this version; the taught kit is not counted
  expect(rows[1]).toHaveTextContent("In use");
  expect(rows[0]).toHaveTextContent("Not used: it made more mistakes");
  expect(rows[2]).toHaveTextContent("Came with the app");
});

it("puts an earlier version back, teaches when asked and switches off", async () => {
  const posts = serve();
  renderWithProviders(<ShirtReader />);
  const rows = within(await screen.findByRole("table", { name: "Shirt reader versions" })).getAllByRole("row");
  await userEvent.click(within(rows[3]).getByRole("button", { name: "Use this one" }));
  await waitFor(() => expect(posts).toHaveLength(1));
  await userEvent.click(screen.getByRole("button", { name: "Teach it now" }));
  await waitFor(() => expect(posts).toHaveLength(2));
  await userEvent.click(screen.getByRole("switch", { name: "Learn after each match" }));
  await waitFor(() => expect(posts).toEqual([{ url: "use", body: { version: FIRST } }, { url: "teach", body: {} }, { url: "auto", body: { on: false } }]));
});

it("cannot be taught twice at once, or from one match alone", async () => {
  serve({ doing: "teaching" });
  const { unmount } = renderWithProviders(<ShirtReader />);
  expect(await screen.findByRole("button", { name: "Teach it now" })).toBeDisabled();
  unmount();
  serve({ matches: STATE.matches.slice(0, 1) });
  renderWithProviders(<ShirtReader />);
  expect(await screen.findByText(/needs examples from two matches/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Teach it now" })).toBeDisabled();
});

it("is not shown to an account that may not see it, and says so when it is not set up", async () => {
  serve({}, 403);
  const { container, unmount } = renderWithProviders(<ShirtReader />);
  await waitFor(() => expect(fetch).toHaveBeenCalled());
  expect(container.querySelector("section")).toBeNull();
  unmount();
  serve({ ready: false });
  renderWithProviders(<ShirtReader />);
  expect(await screen.findByText("Not set up on this computer yet.")).toBeInTheDocument();
  expect(screen.queryByRole("switch")).toBeNull();
});

it("says what it is doing and why a version was not used", () => {
  expect(doingNow({ ...STATE, doing: "collecting", title: "Studley" })).toBe("Taking examples from Studley.");
  expect(doingNow({ ...STATE, auto: false })).toMatch(/^Switched off/);
  expect(doingNow({ ...STATE, auto: false, asked: true })).toMatch(/as soon as the worker is free/);
  expect(doingNow({ ...STATE, waiting: true })).toMatch(/players to be worked out/);
  expect(outcome(version(WORSE, { verdict: "not-better", why: "something new" }))).toBe("Not used: it was no better");
  expect(unseen(version(FIRST, {}))).toBeNull();
});
