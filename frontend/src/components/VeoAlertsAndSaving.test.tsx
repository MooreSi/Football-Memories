import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setHostedPermissions } from "../api/hostedPermissions";
import { OWN_KEYS } from "../lib/namedPlayer";
import { renderWithProviders, stubFetch } from "../test/render";
import { DownloadedPage } from "../pages/DownloadedPage";
import { AlertsBell } from "./AlertsBell";
import { VeoSavingChoice } from "./settings/VeoSavingChoice";
import { useVeoSaving } from "./veo/useVeoSaving";

// Spec 1930: the bell, saving before Veo deletes, and Downloaded, in a hosted library with only Veo. Synthetic data only.
vi.mock("../api/hostedFlag", () => ({ HOSTED: true }));
const H = `${window.location.origin}/helper`, LIB = `${H}/veo/library`, INDEX = `${H}/veo/downloads/index`, SEEN = "/api/alerts/veo-seen", SAVING = "/api/settings/veo-saving", ACTION = `${H}/veo/action`;
const back = (days: number) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - days); return `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`; };
const veo = (id: string, days: number) => ({ id, source: "veo", title: `${back(days)} Riverside vs ${id}`, age_group: "U11", available: true });
const saved = (id: string, file = `${id}.mp4`) => ({ kind: "match", match_id: id, matches: [id], title: id, file, url: `http://127.0.0.1:8766/veo/files/s/${file}`, moment_count: 0, codes: [], combined: false, created: 1, size: 5, modified: 1 });
const routes = (more: Record<string, unknown> = {}): Record<string, unknown> => ({ "/_portal/api/connections": { hudl: { confirmed_at: null }, veo: { confirmed_at: "2026-12-01" } }, [LIB]: [veo("Newtown", 3), veo("Oldham Demo", 345)], [INDEX]: [], [SEEN]: { matches: ["Oldham Demo"], analysed: [], leaving: [] }, "/_portal/api/analysed-matches": [],
  "/api/preferences": { primary_player_id: null, veo_team: "Riverside" }, "/api/home-teams": { hudl: null, veo: "Riverside" }, [SAVING]: { on: true, clubs: ["Riverside"], tried: {} }, [`${SAVING}/tried`]: { on: true, clubs: ["Riverside"], tried: { "Oldham Demo": Date.now() } },
  [ACTION]: { accepted: true }, [`${H}/veo/account`]: { configured: true, busy: false, state: "ready", message: "", summary: null }, ...more });
const sent = (url: string) => vi.mocked(fetch).mock.calls.filter(([u, i]) => String(u) === url && i?.method && i.method !== "GET").map(([, i]) => JSON.parse(String(i!.body)));
function Saver() { useVeoSaving(); return null; }
beforeEach(() => setHostedPermissions({ hudl: false, veo: true }));
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

it("rings for a match about to leave Veo and a new one, and stops once read", async () => {
  const calls = stubFetch(routes());
  renderWithProviders(<AlertsBell />);
  fireEvent.click(await screen.findByRole("button", { name: "2 new alerts" }));
  const links = within(screen.getByRole("dialog", { name: "Alerts" })).getAllByRole("link");
  expect(links[0]).toHaveTextContent(/Leaves Veo in about (19|20|21) days.*Oldham Demo.*Not saved/);
  expect(links[0]).toHaveAttribute("href", "/veo/Oldham%20Demo");
  expect(links[1]).toHaveTextContent(/New match on Veo.*Newtown/);
  fireEvent.click(screen.getByRole("button", { name: "Mark all as read" }));
  await waitFor(() => expect(sent(SEEN)).toEqual([{ matches: ["Oldham Demo", "Newtown"], analysed: [], leaving: ["Oldham Demo:30"] }]));
  expect(calls.filter(c => c.startsWith(`${H}/library`) || c === `${H}/downloads/index`)).toEqual([]);
});
it("counts the player's new moments where both permissions are ticked but only Veo is signed in", async () => {
  setHostedPermissions({ hudl: true, veo: true });
  const R = "a".repeat(32), LIST = "/_portal/api/analysed-matches", moments = [{ k: "goals", t: 60, id: "g1" }, { k: "assists", t: 90, id: "a1" }];
  stubFetch(routes({ "/_portal/api/connections": { hudl: { confirmed_at: "2026-12-01" }, veo: { confirmed_at: "2026-12-01" } }, [LIB]: [], [SEEN]: { matches: [], analysed: [`analysed-${R}`], leaving: [] },
    [`${H}/account`]: { configured: false, busy: false, state: "idle", message: "" }, [`${H}/library`]: [], [`${H}/downloads/index`]: [], "/api/alerts/seen": null, "/api/preferences": { primary_player_id: 5 }, "/api/players/5": { id: 5, display_name: "Sam Example" },
    "/api/players/5/analysed-seen": { counts: { [`analysed-${R}`]: 1 } }, "/api/match-player-names": { names: {}, used: [] },
    [LIST]: [{ id: R, title: "261108 Riverside vs Newtown", label: "Trial", veo_match_id: "veo-a", created_at: "2026-12-13T22:00:00Z", windows: [{ job_id: R, offset_s: 0, duration_s: 1500, own_kit_index: 0 }], kit_runs: [], mine: true, match: { halves: [[0, 1500]], duration_s: 1500, team: "Riverside", team_data: { stats: {}, events: [] } } }],
    [`${LIST}/${R}/player-names`]: { names: { "8": "Sam Example" } },
    [`${LIST}/${R}/players/numbers`]: { current: true, overdue: false, numbers: { run: "d".repeat(32), share: 0.8, players: { "8": { seconds: 1500, counts: { ...Object.fromEntries(OWN_KEYS.map(k => [k, 0])), goals: 1, assists: 1 }, moments } } } } }));
  renderWithProviders(<AlertsBell />);
  fireEvent.click(await screen.findByRole("button", { name: "1 new alert" }));
  expect(screen.getByRole("link", { name: /1 new moment of Sam Example/ })).toHaveAttribute("href", `/analysed/${R}`);
  fireEvent.click(screen.getByRole("button", { name: "Mark all as read" }));
  await waitFor(() => expect(sent("/api/players/5/analysed-seen")).toEqual([{ counts: { [`analysed-${R}`]: 2 } }]));
});
it("records an old library quietly the first time, but not the warning nobody has read", async () => {
  stubFetch(routes({ [SEEN]: null }));
  renderWithProviders(<AlertsBell />);
  expect(await screen.findByRole("button", { name: "1 new alert" })).toBeInTheDocument();
  await waitFor(() => expect(sent(SEEN)).toEqual([{ matches: ["Newtown", "Oldham Demo"], analysed: [], leaving: [] }]));
});
it("does not call a match unsaved when the saved list cannot be read", async () => {
  const all = routes(); delete all[INDEX];
  stubFetch(all);
  renderWithProviders(<AlertsBell />);
  expect(await screen.findByRole("button", { name: "1 new alert" })).toBeInTheDocument();
});
it("starts the chosen team's match with least time left, noting it first, and only one", async () => {
  stubFetch(routes());
  renderWithProviders(<Saver />);
  await waitFor(() => expect(sent(ACTION)).toEqual([{ action: "download", match_id: "Oldham Demo" }]));
  expect(sent(`${SAVING}/tried`)).toEqual([{ match_id: "Oldham Demo", at: expect.any(Number) }]);
});
it.each([
  ["nothing was chosen", { [SAVING]: { on: false, clubs: [], tried: {} } }, "/"],
  ["Veo is busy", { [`${H}/veo/account`]: { configured: true, busy: true, state: "working", message: "", summary: null } }, "/"],
  ["it is saved already", { [INDEX]: [saved("Oldham Demo")] }, "/"],
  ["a match is being watched", {}, "/veo/Newtown"],
])("starts nothing while %s", async (_, more, at) => {
  const calls = stubFetch(routes(more));
  renderWithProviders(<Saver />, at);
  await waitFor(() => expect(calls).toEqual(expect.arrayContaining([LIB, INDEX, SAVING, `${H}/veo/account`])));
  await new Promise(r => setTimeout(r, 80));
  expect(sent(ACTION)).toEqual([]);
});
it("saves nothing by itself until a team is ticked", async () => {
  stubFetch(routes({ [SAVING]: { on: false, clubs: [], tried: {} } }));
  renderWithProviders(<VeoSavingChoice />);
  const box = await screen.findByRole("checkbox", { name: /Riverside/ });
  expect(box).not.toBeChecked();
  fireEvent.click(box);
  await waitFor(() => expect(sent(SAVING)).toEqual([{ on: true, clubs: ["Riverside"] }]));
});
it("lists, plays and deletes what a Veo-only library saved through the Veo routes", async () => {
  stubFetch(routes({ [INDEX]: [saved("Newtown", "Newtown.mp4")], [`${H}/veo/downloads/remove`]: { trashed_as: "x" } }));
  renderWithProviders(<DownloadedPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Delete Newtown.mp4" }));
  fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: /Move to/ }));
  await waitFor(() => expect(sent(`${H}/veo/downloads/remove`)).toEqual([{ file: "Newtown.mp4" }]));
});
