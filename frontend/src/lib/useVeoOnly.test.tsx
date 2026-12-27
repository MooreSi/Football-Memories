import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { stubFetch } from "../test/render";
import { useVeoOnly } from "./useVeoOnly";

// Spec 1730: a library is Veo only when Hudl is hidden, or when Hudl is shown but nobody signed in to it and Veo is signed in.
const H = "http://127.0.0.1:8766";
const account = (configured: boolean) => ({ configured, state: "idle", busy: false, message: "" });
const hudlMatch = { id: "h1", title: "261108 RJ vs Northgate", age_group: "U11", season_label: "2026/27" };
type Saved = { hudl?: boolean; veo?: boolean; library?: unknown[] };
function ask({ hudl, veo, library = [] }: Saved = {}) {
  const calls = stubFetch({
    ...(hudl === undefined ? {} : { [`${H}/account`]: account(hudl) }), ...(veo === undefined ? {} : { [`${H}/veo/account`]: { ...account(veo), summary: null } }),
    [`${H}/library`]: library,
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const rule = renderHook(() => useVeoOnly(), { wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
  return { calls, rule, settled: () => waitFor(() => { expect(client.isFetching()).toBe(0); expect(rule.result.current.pending).toBe(false); }) };
}
const hide = (...ids: string[]) => localStorage.setItem("fm.connections.hidden", JSON.stringify(ids));
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

it("is Veo only where Hudl is shown but no Hudl login is saved, a Veo one is, and Hudl holds no match", async () => {
  const { rule, settled } = ask({ hudl: false, veo: true });
  // Not known yet: the page waits; it does not show the Hudl version first.
  expect(rule.result.current).toEqual({ veoOnly: false, noHudl: false, pending: true });
  await settled();
  expect(rule.result.current).toEqual({ veoOnly: true, noHudl: true, pending: false });
});
it("is not where a Hudl login is saved, and never reads the Hudl library to decide", async () => {
  const { rule, calls, settled } = ask({ hudl: true, veo: true });
  await settled();
  await waitFor(() => expect(calls).toContain(`${H}/account`));
  expect(rule.result.current).toEqual({ veoOnly: false, noHudl: false, pending: false });
  expect(calls).not.toContain(`${H}/library`);
});
it("is not where no Veo login is saved either", async () => {
  const { rule, calls, settled } = ask({ hudl: false, veo: false });
  await waitFor(() => expect(calls).toContain(`${H}/veo/account`));
  await settled();
  expect(rule.result.current).toEqual({ veoOnly: false, noHudl: false, pending: false });
});
it("is not where Hudl matches are in the library, signed in or not", async () => {
  const { rule, calls, settled } = ask({ hudl: false, veo: true, library: [hudlMatch] });
  await waitFor(() => expect(calls).toContain(`${H}/library`));
  await settled();
  expect(rule.result.current).toEqual({ veoOnly: false, noHudl: false, pending: false });
});
it("leaves the old rule in charge when the helper does not answer", async () => {
  const { rule, calls, settled } = ask();
  await waitFor(() => expect(calls).toContain(`${H}/account`));
  await settled();
  expect(rule.result.current).toEqual({ veoOnly: false, noHudl: false, pending: false });
});
it("is Veo only at once with Hudl hidden, asking the helper nothing", async () => {
  hide("hudl");
  const { rule, calls, settled } = ask({ hudl: true, veo: true });
  expect(rule.result.current).toEqual({ veoOnly: true, noHudl: true, pending: false });
  await settled();
  expect(calls).toEqual([]);
});
it("has no Hudl, but is not Veo only, with both hidden", async () => {
  hide("hudl", "veo");
  const { rule, calls, settled } = ask({ hudl: false, veo: true });
  expect(rule.result.current).toEqual({ veoOnly: false, noHudl: true, pending: false });
  await settled();
  expect(calls).toEqual([]);
});
it("is not with Veo hidden, asking the helper nothing", async () => {
  hide("veo");
  const { rule, calls, settled } = ask({ hudl: false, veo: true });
  expect(rule.result.current).toEqual({ veoOnly: false, noHudl: false, pending: false });
  await settled();
  expect(calls).toEqual([]);
});
