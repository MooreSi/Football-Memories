import { act } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders, stubFetch } from "../test/render";
import { useHudlAutoCheck } from "./hudl/useHudlAutoCheck";
import { useVeoAutoCheck } from "./veo/useVeoAutoCheck";

// Owner request 2026-11-15: new Veo matches show in the library on their own: checked on
// opening the app and on coming back to it. Hudl stopped doing so on 2026-12-01 (below).
const H = "http://127.0.0.1:8766";
const now = 1_800_000_000_000;
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); localStorage.clear(); });
const posted = (path: string) => vi.mocked(fetch).mock.calls.filter(c => String(c[0]) === `${H}${path}` && c[1]?.body).map(c => JSON.parse(String(c[1]!.body)).action);

function Checks() { useHudlAutoCheck(); useVeoAutoCheck(); return <p>app</p>; }
const routes = (veoChecked: number | null, hudlChecked: number | null) => ({
  [`${H}/veo/account`]: { configured: true, busy: false, state: "ready", message: "", summary: null, library_checked_at: veoChecked },
  [`${H}/veo/library`]: [], [`${H}/veo/action`]: { accepted: true },
  [`${H}/account`]: { configured: true, busy: false, state: "ready", message: "", catalogue_checked_at: hudlChecked },
  [`${H}/library`]: [], [`${H}/account/action`]: { accepted: true },
});
const comeBack = () => act(() => { document.dispatchEvent(new Event("visibilitychange")); });

it("reads the Veo match list on opening the app when it is old, once", async () => {
  vi.useFakeTimers({ now, toFake: ["Date"] });
  stubFetch(routes(now / 1000 - 7 * 3600, now / 1000));
  renderWithProviders(<Checks />, "/");
  await vi.waitFor(() => expect(posted("/veo/action")).toEqual(["refresh"]));
  comeBack();
  await new Promise(r => setTimeout(r, 50));
  expect(posted("/veo/action")).toEqual(["refresh"]);
});

it("leaves Veo alone on a Veo match page, where it would stop the video", async () => {
  vi.useFakeTimers({ now, toFake: ["Date"] });
  stubFetch(routes(null, now / 1000));
  renderWithProviders(<Checks />, "/veo/veo-a");
  await new Promise(r => setTimeout(r, 50));
  expect(posted("/veo/action")).toEqual([]);
});

// Owner request 2026-12-01: automatic Hudl match refreshes were causing Hudl account
// restrictions; families press Refresh for new matches. Neither opening the app nor coming
// back to it asks Hudl for new matches, however old the list.
it("never asks Hudl for new matches on its own, on opening or coming back", async () => {
  vi.useFakeTimers({ now, toFake: ["Date"] });
  stubFetch(routes(now / 1000, now / 1000 - 30 * 86400));
  renderWithProviders(<Checks />, "/");
  await new Promise(r => setTimeout(r, 50));
  vi.setSystemTime(now + 7 * 3600 * 1000);
  comeBack();
  await new Promise(r => setTimeout(r, 50));
  vi.setSystemTime(now + 30 * 3600 * 1000);
  comeBack();
  await new Promise(r => setTimeout(r, 50));
  expect(posted("/account/action")).toEqual([]);
});

// Owner decision 012 (2026-11-20): with no age group saved, a Hudl match never indexed
// still gets its tags read, without pressing Refresh.
it("indexes Hudl tags with no age group saved", async () => {
  vi.useFakeTimers({ now, toFake: ["Date"] });
  stubFetch({ ...routes(now / 1000, now / 1000),
    [`${H}/library`]: [{ id: "m1", title: "261108 U11 v Stoke", age_group: "U11", age_groups: ["U11"], capture_key: "k" }] });
  renderWithProviders(<Checks />, "/");
  await vi.waitFor(() => expect(posted("/account/action")).toEqual(["sync_tags"]));
});

it("asks for only missing Veo details on an automatic check", async () => {
  vi.useFakeTimers({ now, toFake: ["Date"] });
  stubFetch(routes(null, now / 1000));
  renderWithProviders(<Checks />, "/");
  await vi.waitFor(() => expect(posted("/veo/action")).toEqual(["refresh"]));
  const request = vi.mocked(fetch).mock.calls.find(c => String(c[0]) === `${H}/veo/action` && c[1]?.body);
  expect(JSON.parse(String(request![1]!.body))).toEqual({ action: "refresh", only_missing: true });
});
