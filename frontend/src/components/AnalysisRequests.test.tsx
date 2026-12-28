import { fireEvent, screen, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setHostedPermissions } from "../api/hostedPermissions";
import { renderWithProviders, stubFetch } from "../test/render";
import { AlertsBell } from "./AlertsBell";
import { InstallHint } from "./InstallHint";
import { AskForAnalysis } from "./veo/AskForAnalysis";
import { AnalysisRequests } from "./videoLab/AnalysisRequests";

// Specs 1940 and 1950. Synthetic data only.
vi.mock("../api/hostedFlag", () => ({ HOSTED: true }));
const MINE = "/_portal/api/analysis-requests", ALL = `${MINE}/all`, ME = "/_portal/api/me", LIB = `${window.location.origin}/helper/veo/library`;
const request = { id: "r1", match_id: "veo-1", title: "261201 Riverside vs Newtown", asked_at: "2026-12-28T10:00:00+00:00", state: "asked" };
const sent = (method: string) => vi.mocked(fetch).mock.calls.filter(([, i]) => i?.method === method).map(([u, i]) => [String(u), i!.body ? JSON.parse(String(i!.body)) : null, new Headers(i!.headers).get("X-CSRF-Token")]);
const whole = () => vi.mocked(fetch).mock.calls.filter(([u, i]) => String(u).endsWith("/whole-match") && i?.method === "POST").map(([, i]) => JSON.parse(String(i!.body)));
beforeEach(() => setHostedPermissions({ hudl: false, veo: true }));
afterEach(() => { vi.unstubAllGlobals(); });

it("asks for this match, with the session's token", async () => {
  stubFetch({ [MINE]: { requests: [], may_ask: true }, [ME]: { csrf_token: "t0" } });
  renderWithProviders(<AskForAnalysis matchId="veo-1" />);
  fireEvent.click(await screen.findByRole("button", { name: "Analyse this match" }));
  await waitFor(() => expect(sent("POST")).toEqual([[MINE, { match_id: "veo-1" }, "t0"]]));
});
it.each([["asked", {}, /Asked/, true], ["analysing", { part: 2, parts: 9 }, /Part 2 of 9/, false], ["declined", {}, /Not this time/, false], ["finishing", {}, /put together/, false]])("says a request is %s", async (state, more, text, cancel) => {
  stubFetch({ [MINE]: { requests: [{ ...request, state, ...more }], may_ask: true } });
  renderWithProviders(<AskForAnalysis matchId="veo-1" />);
  expect(await screen.findByText(text)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Analyse this match" })).toBeNull();
  expect(!!screen.queryByRole("button", { name: "Cancel request" })).toBe(cancel);
});
it("offers nothing to an account that may not ask, nor where the gateway has no such thing yet", async () => {
  const calls = stubFetch({ [MINE]: { requests: [], may_ask: false } });
  const { container } = renderWithProviders(<AskForAnalysis matchId="veo-1" />);
  await waitFor(() => expect(calls).toContain(MINE));
  await new Promise(r => setTimeout(r, 50));
  expect(container).toBeEmptyDOMElement();
});

const lab = (more: Record<string, unknown> = {}) => ({ "/_portal/api/connections": { hudl: { confirmed_at: null }, veo: { confirmed_at: "2026-12-01" } }, [ME]: { role: "admin", csrf_token: "t0", csrf: "t0" }, [ALL]: [{ ...request, asked_by: "Demo Family" }], [`${ALL}/r1`]: { ...request, asked_by: "Demo Family", state: "approved" },
  [LIB]: [{ id: "veo-1", source: "veo", title: "Riverside vs Newtown", age_group: "U11", available: true, duration_s: 1200, halves: [] }],
  "/_portal/api/video-analytics/whole-match": null, "/_admin/api/video-analytics/whole-match": null, ...more });
it("approves a request and starts that whole match", async () => {
  stubFetch(lab());
  renderWithProviders(<AnalysisRequests />);
  const button = await screen.findByRole("button", { name: "Approve and analyse" });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  await waitFor(() => expect(whole()).toEqual([{ match_id: "veo-1", title: "Riverside vs Newtown", windows: [{ start_s: 0, duration_s: 600 }, { start_s: 588, duration_s: 600 }] }]));
  expect(sent("PUT")).toEqual([[`${ALL}/r1`, { answer: "approved" }, "t0"]]);
});
it("only approves while another match is being analysed", async () => {
  const active = { match_id: "x", title: "x", windows: [], next: 0, phase: "analysing", stop: false, message: "" };
  stubFetch(lab({ "/_portal/api/video-analytics/whole-match": active, "/_admin/api/video-analytics/whole-match": active }));
  renderWithProviders(<AnalysisRequests />);
  fireEvent.click(await screen.findByRole("button", { name: "Approve" }));
  await waitFor(() => expect(sent("PUT")).toHaveLength(1));
  await new Promise(r => setTimeout(r, 50));
  expect(whole()).toEqual([]);
});
it("says why a match that is not in the admin's own Veo list cannot be started, and can still say no", async () => {
  stubFetch(lab({ [LIB]: [] }));
  renderWithProviders(<AnalysisRequests />);
  expect(await screen.findByText(/Not in your own Veo list/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Approve and analyse" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Not this time" }));
  await waitFor(() => expect(sent("PUT")).toEqual([[`${ALL}/r1`, { answer: "declined" }, "t0"]]));
});
it("rings the admin's bell for a request, and asks for none for anybody else", async () => {
  stubFetch({ ...lab(), "/api/alerts/veo-seen": { matches: ["veo-1"], analysed: [], leaving: [] } });
  const { unmount } = renderWithProviders(<AlertsBell />);
  fireEvent.click(await screen.findByRole("button", { name: "1 new alert" }));
  expect(screen.getByRole("link", { name: /Demo Family asks for an analysis/ })).toHaveAttribute("href", "/video-lab");
  expect(screen.queryByRole("button", { name: "Mark all as read" })).toBeNull();
  unmount();
  const calls = stubFetch({ ...lab({ [ME]: { role: "user" } }), "/api/alerts/veo-seen": { matches: ["veo-1"], analysed: [], leaving: [] } });
  renderWithProviders(<AlertsBell />);
  expect(await screen.findByRole("button", { name: "No new alerts" })).toBeInTheDocument();
  expect(calls).not.toContain(ALL);
});
it("tells a phone how to add the app, and says nothing on a computer or once it is added", () => {
  const screenIs = (...on: string[]) => vi.stubGlobal("matchMedia", (q: string) => ({ matches: on.some(o => q.includes(o)) }));
  screenIs("coarse");
  const { unmount } = renderWithProviders(<InstallHint />);
  expect(screen.getByRole("region", { name: "Add to your home screen" })).toBeInTheDocument();
  unmount();
  for (const on of [[], ["coarse", "standalone"]]) { screenIs(...on); const { container, unmount: gone } = renderWithProviders(<InstallHint />); expect(container).toBeEmptyDOMElement(); gone(); }
});
it("has a manifest whose icons are there, at the size it says", () => {
  const manifest = JSON.parse(readFileSync("public/manifest.json", "utf8")) as { display: string; icons: { src: string; sizes: string }[] };
  expect(manifest.display).toBe("standalone");
  for (const { src, sizes } of manifest.icons) { const png = readFileSync(`public${src}`, "latin1"), at = (i: number) => png.charCodeAt(i + 2) * 256 + png.charCodeAt(i + 3); expect(`${at(16)}x${at(20)}`).toBe(sizes); }
  expect(readFileSync("index.html", "utf8")).toMatch(/rel="manifest" href="\/manifest.json" crossorigin="use-credentials"/);
});
