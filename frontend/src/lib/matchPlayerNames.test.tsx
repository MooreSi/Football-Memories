import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import type { AnalysedRecord } from "../api/analysedMatches";
import { NO_NAMES, useMatchNames, useSaveMatchNames, whoSees } from "./matchPlayerNames";

/* Spec 1760 (owner decision 041, 27 December 2026): "any user who shares the same match should share the same metadata".
 * One set of names a match, kept by the gateway, for everybody who can see the match. Synthetic names only. */
const RECORD = "e".repeat(32), SHARED = `/_portal/api/analysed-matches/${RECORD}/player-names`;
type Body = { names: Record<string, string>; remove?: string[]; offer?: boolean };
afterEach(() => { vi.unstubAllGlobals(); });

/** A stand-in that keeps names the way the gateway does: a save adds, `remove` takes away, an offer only fills gaps. */
function serve({ mine = false, here = {} as Record<string, string>, match = {} as Record<string, string>, gone = [] as string[], down = false } = {}) {
  const sent: Body[] = [], local: { player: string; name: string }[] = [], state = { down }, lib = { ...here }, set = { ...match }, removed = new Set(gone);
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/_portal/api/me") return Response.json({ csrf_token: "synthetic-csrf" });
    if (url === SHARED) {
      if (state.down) return new Response("{}", { status: 503 });
      if (init?.method === "PUT") {
        const body = JSON.parse(init.body as string) as Body;
        sent.push(body);
        for (const k of body.remove ?? []) { if (k in set) removed.add(k); delete set[k]; }
        for (const [k, v] of Object.entries(body.names)) { if (body.offer && (k in set || removed.has(k))) continue; set[k] = v; removed.delete(k); }
      }
      return Response.json({ names: { ...set }, ...(mine ? { seen_by: ["Lee Friend"] } : {}) });
    }
    if (url.startsWith("/api/match-player-names")) {
      if (init?.method === "PUT") { const b = JSON.parse(init.body as string) as { player: string; name: string }; local.push({ player: b.player, name: b.name }); if (b.name) lib[b.player] = b.name; else delete lib[b.player]; }
      return Response.json({ names: { ...lib }, used: Object.values(lib) });
    }
    return new Response("{}", { status: 404 });
  }));
  const client = new QueryClient(), wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const opened = { id: "m", record: { id: RECORD, mine, shared_by: mine ? undefined : "Pat Owner" } as AnalysedRecord };
  const hook = renderHook(() => ({ names: useMatchNames(opened), save: useSaveMatchNames(opened) }), { wrapper });
  return { sent, local, state, set, hook };
}
const loaded = async (hook: ReturnType<typeof serve>["hook"]) => { await waitFor(() => expect(hook.result.current.names.isSuccess).toBe(true)); return hook.result.current.names.data!; };

it("shows somebody the match is shared with the match's names, not an older copy of their own", async () => {
  const { hook, sent } = serve({ here: { "4": "Old Copy" }, match: { "4": "Sam Example", "7": "Kit Sample" } });
  const data = await loaded(hook);
  expect(data.names).toEqual({ "4": "Sam Example", "7": "Kit Sample" });
  expect(data.shared).toBe(true);
  // Nothing of theirs was missing from the match, so nothing is sent.
  expect(sent).toEqual([]);
});

it("passes a name on to the match whoever typed it, and sends only what changed", async () => {
  const { hook, sent, local, set } = serve({ match: { "4": "Sam Example" } });
  await loaded(hook);
  await act(async () => { await hook.result.current.save.mutateAsync([{ player: "7", name: "Kit Sample" }]); });
  expect(local).toEqual([{ player: "7", name: "Kit Sample" }]);
  expect(sent).toEqual([{ names: { "7": "Kit Sample" }, remove: [] }]);
  expect(set).toEqual({ "4": "Sam Example", "7": "Kit Sample" });
  await waitFor(() => expect(hook.result.current.names.data!.names).toEqual({ "4": "Sam Example", "7": "Kit Sample" }));
});

it("takes a name away from the match when its box is emptied", async () => {
  const { hook, sent, set } = serve({ mine: true, here: { "4": "Sam Example" }, match: { "4": "Sam Example", "7": "Kit Sample" } });
  await loaded(hook);
  await act(async () => { await hook.result.current.save.mutateAsync([{ player: "4", name: "" }]); });
  expect(sent).toEqual([{ names: {}, remove: ["4"] }]);
  expect(set).toEqual({ "7": "Kit Sample" });
  await waitFor(() => expect(hook.result.current.names.data!.names).toEqual({ "7": "Kit Sample" }));
});

it("offers the names only this library has, as an offer, so nobody else's is overwritten or brought back", async () => {
  const { hook, sent } = serve({ here: { "4": "Mine", "7": "Kit Sample", "9": "Taken Away", "11": "" }, match: { "4": "Sam Example" }, gone: ["9"] });
  const data = await loaded(hook);
  expect(sent).toEqual([{ names: { "7": "Kit Sample", "9": "Taken Away" }, offer: true }]);
  expect(data.names).toEqual({ "4": "Sam Example", "7": "Kit Sample" });
});

it("sends nothing from a library with no names of its own", async () => {
  const { hook, sent } = serve({ match: { "4": "Sam Example" } });
  expect((await loaded(hook)).names).toEqual({ "4": "Sam Example" });
  expect(sent).toEqual([]);
});

it("falls back to the library's own names when the match's cannot be read, and says a save was not passed on", async () => {
  const { hook, sent, local, state } = serve({ here: { "4": "Mine" }, match: { "4": "Sam Example" }, down: true });
  const data = await loaded(hook);
  expect(data.names).toEqual({ "4": "Mine" });
  expect(data.shared).toBe(false);
  await act(async () => { await hook.result.current.save.mutateAsync([{ player: "7", name: "Kit Sample" }]).catch(() => {}); });
  await waitFor(() => expect(hook.result.current.save.error?.message).toMatch(/could not be passed on/));
  expect(local).toEqual([{ player: "7", name: "Kit Sample" }]);
  expect(sent).toEqual([]);
  // Back again, the next look at the match offers what was left behind.
  state.down = false;
  await act(async () => { await hook.result.current.names.refetch(); });
  await waitFor(() => expect(hook.result.current.names.data!.names).toEqual({ "4": "Sam Example", "7": "Kit Sample" }));
  expect(sent).toEqual([{ names: { "7": "Kit Sample" }, offer: true }]);
});

it("tells the owner who else sees the names", async () => {
  const { hook } = serve({ mine: true });
  expect((await loaded(hook)).seen_by).toEqual(["Lee Friend"]);
});

/* Spec 1780: a shirt nobody named here shows the name typed for it in the team's other matches. */
const answers = (sent: Body[], ...replies: unknown[]) => vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
  if (url === "/_portal/api/me") return Response.json({ csrf_token: "synthetic-csrf" });
  if (url === SHARED) { if (init?.method === "PUT") sent.push(JSON.parse(init.body as string) as Body); return Response.json(replies.length > 1 ? replies.shift() : replies[0]); }
  return Response.json(init?.method === "PUT" ? {} : { names: { "4": "Mine", "7": "Old Copy" }, used: [] });
}));
const open = () => {
  const client = new QueryClient(), wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const opened = { id: "m", record: { id: RECORD, mine: false } as AnalysedRecord };
  return renderHook(() => ({ names: useMatchNames(opened), save: useSaveMatchNames(opened) }), { wrapper });
};

it("says which names are carried over, and still offers the match a name typed here for that shirt", async () => {
  const sent: Body[] = [];
  answers(sent, { names: { "4": "Sam Example", "7": "Kit Sample", "9": "Jo Test" }, carried: { "4": "261213 NL vs Hill Town", "9": "" } }, { names: { "4": "Mine", "7": "Kit Sample", "9": "Jo Test" }, carried: { "9": "" } });
  const data = await loaded(open() as ReturnType<typeof serve>["hook"]);
  // 7 was typed in the match, so this library's older copy is not offered over it.
  expect(sent).toEqual([{ names: { "4": "Mine" }, offer: true }]);
  expect(data.names["4"]).toBe("Mine");
  expect(data.carried).toEqual({ "9": "" });
});

it("hands back where the old name still stands, and sends the old name when told to change it there", async () => {
  const sent: Body[] = [], still = [{ player: "4", was: "Sam Exmaple", matches: ["261213 NL vs Hill Town"] }];
  answers(sent, { names: { "4": "Sam Example", "7": "Kit Sample" }, elsewhere: still });
  const hook = open(); await loaded(hook as ReturnType<typeof serve>["hook"]);
  let got: unknown;
  await act(async () => { got = await hook.result.current.save.mutateAsync([{ player: "4", name: "Sam Example" }]); });
  expect(got).toEqual([{ ...still[0], now: "Sam Example" }]);
  await act(async () => { await hook.result.current.save.mutateAsync([{ player: "4", name: "Sam Example", was: "Sam Exmaple" }]); });
  expect(sent).toEqual([{ names: { "4": "Sam Example" }, remove: [] }, { names: { "4": "Sam Example" }, remove: [], was: { "4": "Sam Exmaple" } }]);
});

// Spec 1800 (owner decision 043): a library with the same Veo match sees the analysed match without being given it.
it("tells the owner that libraries with the same Veo match see the names, before anybody has it", () => {
  const { note, short } = whoSees({ ...NO_NAMES, shared: true }, true);
  expect(note).toMatch(/has the same Veo match/);
  expect(short).toBe("Shown to everybody who has this match");
});
