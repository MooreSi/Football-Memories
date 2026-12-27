import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import type { SquadReview } from "../videoLab/squadNumbers";
import { useSharedSquad } from "./useSharedSquad";

// App spec 1720: a match's numbered players, read and saved through the match (not a Video Lab run).
const RECORD = "e".repeat(32), RUN = "d".repeat(32), ONE = "a".repeat(32), BASE = `/_portal/api/analysed-matches/${RECORD}/players`;
const DOC = { version: 1, pitch: { length_m: 60, width_m: 40 }, outfield: 2, links: [], windows: [{ job_id: ONE, offset_s: 600, duration_s: 200 }], pieces: [] };
const MARK = { job_id: ONE, track: 2, time_s: 12, player: "8" };
type Put = { url: string; body: { run: string; revision: number; squad: SquadReview }; token: string | null };
afterEach(() => { vi.unstubAllGlobals(); });

function serve({ run = RUN as string | null, revision = 4, squad = null as SquadReview | null, refuse = 0 } = {}) {
  const puts: Put[] = [], client = new QueryClient(), invalidated = vi.spyOn(client, "invalidateQueries");
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith("/_portal/api/me")) return Response.json({ csrf_token: "synthetic-csrf" });
    if (init?.method === "PUT") {
      const body = JSON.parse(init.body as string) as Put["body"];
      puts.push({ url, body, token: new Headers(init.headers).get("X-CSRF-Token") });
      if (refuse) return new Response("{}", { status: refuse });
      return Response.json({ run: body.run, revision: body.revision + 1, squad: body.squad });
    }
    if (url === `${BASE}/squad`) return Response.json({ run, revision, squad });
    if (url === `${BASE}/squad_tracks.json`) return Response.json(DOC);
    return new Response("", { status: 404 });
  }));
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { puts, invalidated, hook: renderHook(() => useSharedSquad(RECORD, 10), { wrapper }) };
}
const answer = (player: string) => (r: { squad?: SquadReview }) => ({ ...r, squad: { marks: [...(r.squad?.marks ?? []), { ...MARK, player }], subs: [], tags: [] } });

it("reads the match's players and the answers already given", async () => {
  const given = { marks: [MARK], subs: [], tags: [{ player: "8", tag: 3 }] };
  const { hook, puts } = serve({ squad: given });
  await waitFor(() => expect(hook.result.current.numbers).not.toBeNull());
  expect(hook.result.current.numbers!.run).toBe(RUN);
  expect(hook.result.current.numbers!.review!.squad).toEqual(given);
  expect(hook.result.current.state).toBe("idle");
  expect(puts).toHaveLength(0); // reading saves nothing
});

it("saves a change through the match with the revision it read, then follows the new one", async () => {
  const { hook, puts, invalidated } = serve();
  await waitFor(() => expect(hook.result.current.numbers).not.toBeNull());
  act(() => hook.result.current.numbers!.update(answer("8") as never));
  expect(hook.result.current.numbers!.review!.squad!.marks).toHaveLength(1); // shown at once
  await waitFor(() => expect(hook.result.current.state).toBe("saved"));
  expect(puts).toEqual([{ url: `${BASE}/squad`, token: "synthetic-csrf", body: { run: RUN, revision: 4, squad: { marks: [MARK], subs: [], tags: [] } } }]);
  // Everything that reads the match's players reads them again.
  expect(invalidated).toHaveBeenCalledWith({ queryKey: ["match-players"] });
  act(() => hook.result.current.numbers!.update(r => ({ ...r, squad: { marks: [], subs: [], tags: [] } })));
  await waitFor(() => expect(puts).toHaveLength(2));
  expect(puts[1].body).toEqual({ run: RUN, revision: 5, squad: { marks: [], subs: [], tags: [] } });
});

it("stops and says to reload when somebody else changed the numbers first", async () => {
  const { hook, puts, invalidated } = serve({ refuse: 409 });
  await waitFor(() => expect(hook.result.current.numbers).not.toBeNull());
  act(() => hook.result.current.numbers!.update(answer("8") as never));
  await waitFor(() => expect(hook.result.current.state).toBe("error"));
  expect(hook.result.current.numbers!.error).toMatch(/changed somewhere else/);
  expect(invalidated).not.toHaveBeenCalled();
  // Nothing more is sent over the top of the other person's change.
  act(() => hook.result.current.numbers!.update(answer("9") as never));
  await new Promise(r => setTimeout(r, 40));
  expect(puts).toHaveLength(1);
});

it("says so when the account may not save", async () => {
  const { hook } = serve({ refuse: 403 });
  await waitFor(() => expect(hook.result.current.numbers).not.toBeNull());
  act(() => hook.result.current.numbers!.update(answer("8") as never));
  await waitFor(() => expect(hook.result.current.numbers!.error).toMatch(/not switched on|sign in again/i));
});

it("has nothing to tag when the match's players were never worked out", async () => {
  const { hook } = serve({ run: null });
  await waitFor(() => expect(hook.result.current.none).toBe(true));
  expect(hook.result.current.numbers).toBeNull();
});
