import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../test/render";
import type { CommentaryState } from "../../api/commentary";
import type { CommentaryFacts } from "../../lib/commentaryFacts";
import { CommentaryPanel } from "./CommentaryPanel";

afterEach(() => vi.unstubAllGlobals());

const facts = (over: Partial<CommentaryFacts> = {}): CommentaryFacts => ({ source: "hudl", ours: "Hill Town", theirs: "Vale", age_group: null, score: { ours: 1, theirs: 0 },
  moments: [{ id: "m1", kind: "goal", side: "ours", time_s: 95, clock: "1H 1:00", score: null, people: [] }], stats: [], periods: [], players: [], keepers: [], ...over });
const saved = { source: "hudl", headline: "Hill Town edge it", summary: "One goal settled it.", numbers: "Hill Town had more corners.",
  passages: [{ time_s: 95, clock: "1H 1:00", kind: "goal", side: "ours", text: "Sam Example put Hill Town ahead." }, { time_s: null, clock: null, kind: "goal", side: "theirs", text: "Goal for Vale." }],
  players: [{ name: "Sam Example", text: "Sam Example was busy." }], written_at: "2026-12-24T10:00:00Z" };
const state = (over: Partial<CommentaryState> = {}): CommentaryState => ({ available: true, left_today: 30, state: "none", error: null, commentary: null, ...over }) as CommentaryState;

function serve(...states: (CommentaryState | number)[]) {
  const posts: unknown[] = [];
  let i = 0;
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === "POST") { posts.push(JSON.parse(String(init.body))); return new Response("{\"accepted\":true}", { status: 202, headers: { "Content-Type": "application/json" } }); }
    const next = states[Math.min(i++, states.length - 1)];
    return typeof next === "number" ? new Response("", { status: next }) : new Response(JSON.stringify(next), { headers: { "Content-Type": "application/json" } });
  }));
  return posts;
}
const show = (f = facts(), onSeek = vi.fn()) => { renderWithProviders(<CommentaryPanel matchId="match-1" facts={f} onSeek={onSeek} pollMs={5} />); return onSeek; };

it("writes a commentary from the match's facts and shows it when it is ready", async () => {
  const posts = serve(state(), state({ state: "writing" }), state({ state: "ready", commentary: saved } as Partial<CommentaryState>));
  show();
  await userEvent.click(await screen.findByRole("button", { name: "Write commentary" }));
  expect(await screen.findByRole("heading", { name: "Hill Town edge it" })).toBeInTheDocument();
  expect(posts).toEqual([{ match_id: "match-1", facts: facts() }]);
  expect(screen.getByText("Hill Town had more corners.")).toBeInTheDocument();
  expect(screen.getByText("Sam Example was busy.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Write again" })).toBeEnabled();
});

it("plays a passage's moment when it is clicked, and leaves an untimed one as text", async () => {
  serve(state({ state: "ready", commentary: saved } as Partial<CommentaryState>));
  const onSeek = show();
  await userEvent.click(await screen.findByRole("button", { name: "Watch 1H 1:00" }));
  expect(onSeek).toHaveBeenCalledWith(95);
  const list = screen.getByRole("list", { name: "Highlights" });
  expect(within(list).getAllByRole("listitem")).toHaveLength(2);
  expect(within(list).getAllByRole("button")).toHaveLength(1);
});

it("says it is not switched on, and offers no button that would do nothing", async () => {
  serve(state({ available: false }));
  show();
  expect(await screen.findByText(/not switched on yet/)).toBeInTheDocument();
  expect(screen.queryByRole("button")).toBeNull();
});

it("says so when today's commentaries are used up, and still shows the saved one", async () => {
  serve(state({ left_today: 0, state: "ready", commentary: saved } as Partial<CommentaryState>));
  show();
  expect(await screen.findByRole("heading", { name: "Hill Town edge it" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Write again" })).toBeDisabled();
  expect(screen.getByText(/used up/)).toBeInTheDocument();
});

it("keeps the old commentary when writing again fails, with the reason", async () => {
  serve(state({ state: "failed", error: "Claude did not finish this commentary. Try again.", commentary: saved } as Partial<CommentaryState>));
  show();
  expect(await screen.findByRole("alert")).toHaveTextContent("did not finish");
  expect(screen.getByRole("heading", { name: "Hill Town edge it" })).toBeInTheDocument();
});

it("has nothing to write about in an untagged match", async () => {
  serve(state());
  show(facts({ moments: [], score: null }));
  expect(await screen.findByText(/nothing tagged/i)).toBeInTheDocument();
  expect(screen.queryByRole("button")).toBeNull();
});

it("says the app's analytics are suggestions, and that no names leave", async () => {
  serve(state());
  show(facts({ source: "app" }));
  expect(await screen.findByText(/model's suggestions/)).toBeInTheDocument();
  expect(screen.getByText(/names are swapped for codes/i)).toBeInTheDocument();
});

it("says when the commentary could not be read", async () => {
  serve(500);
  show();
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("could not be loaded"));
});
