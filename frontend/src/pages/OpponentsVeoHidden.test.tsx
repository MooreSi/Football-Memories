import { screen } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithProviders, stubFetch } from "../test/render";

// Spec 1770: "Show Veo matches" is kept by the browser, so one account's choice followed every other account signed in there
// and emptied the Stats page of a library with only Veo. Stats reads Veo there whatever the switch says. Synthetic data.
const DIRECT = "http://127.0.0.1:8766";
const hosted = vi.hoisted(() => ({ on: false, hudl: true, veo: true }));
vi.mock("../api/hostedFlag", () => ({ get HOSTED() { return hosted.on; } }));
// A hosted page reaches its own library's helper; the address is read once, so each test loads the page afresh.
vi.mock("../api/hostedPermissions", async (original) => ({
  ...(await original<typeof import("../api/hostedPermissions")>()),
  hostedAllows: (s: "hudl" | "veo") => hosted[s],
  useHelperEnabled: (s: "hudl" | "veo") => !hosted.on || hosted[s],
}));

const account = (configured: boolean) => ({ configured, state: "idle", busy: false, message: "", summary: null });
const veo = (id: string, title: string) => ({
  id, source: "veo", title, age_group: "Unclassified", season_label: "2026/27", available: true, score: { ours: 2, theirs: 1 }, moments: [], team_data: null });
const hudlMatch = { id: "h1", title: "261108 RJ vs Hudltown U11", age_group: "U11", season_label: "2026/27", capture_key: "k", moments: [] };
async function open({ hudl, veoLogin = true, hidden, library = [] }: { hudl: boolean; veoLogin?: boolean; hidden: string[]; library?: unknown[] }) {
  localStorage.setItem("fm.connections.hidden", JSON.stringify(hidden));
  const H = hosted.on ? `${window.location.origin}/helper` : DIRECT;
  stubFetch({
    [`${H}/library`]: library, [`${H}/account`]: account(hudl), [`${H}/veo/account`]: account(veoLogin),
    [`${H}/veo/library`]: [veo("v1", "261108 RJ vs Northgate CB"), veo("v2", "261101 RJ vs Town")],
    "/api/settings/home-teams": { hudl: "RJ", veo: "RJ" }, "/api/preferences": { primary_player_id: null }, "/api/players": [], "/api/scores": {},
    "/api/matches": { items: [], total: 0 },
  });
  vi.resetModules();
  const { OpponentsPage } = await import("./OpponentsPage");
  renderWithProviders(<Routes><Route path="/opponents" element={<OpponentsPage />} /></Routes>, "/opponents");
}
beforeEach(() => Object.assign(hosted, { on: false, hudl: true, veo: true }));
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });
const opponents = () => screen.findByRole("list", { name: "Opponents" });

it("fills from Veo with Veo hidden, where only a Veo login is saved", async () => {
  await open({ hudl: false, hidden: ["veo"] });
  expect(await opponents()).toHaveTextContent("Northgate CB");
});
it("fills from Veo with both hidden, where only a Veo login is saved", async () => {
  await open({ hudl: false, hidden: ["hudl", "veo"] });
  expect(await opponents()).toHaveTextContent("Northgate CB");
});
it("fills from Veo with Veo hidden, in a hosted library that never allowed Hudl", async () => {
  Object.assign(hosted, { on: true, hudl: false });
  await open({ hudl: false, hidden: ["veo"] });
  expect(await opponents()).toHaveTextContent("Northgate CB");
});
it("stays on Hudl with Veo hidden, where Hudl matches are in the library", async () => {
  await open({ hudl: false, hidden: ["veo"], library: [hudlMatch] });
  expect(await opponents()).toHaveTextContent("Hudltown");
  expect(screen.queryByRole("combobox", { name: "Club" })).toBeNull();
});
it("stays on Hudl with Veo hidden, where a Hudl login is saved", async () => {
  await open({ hudl: true, hidden: ["veo"] });
  expect(await screen.findByText("No dated matches yet")).toBeInTheDocument();
});
it("does not read Veo in a hosted library that never allowed it", async () => {
  Object.assign(hosted, { on: true, veo: false });
  await open({ hudl: false, hidden: [] });
  expect(await screen.findByText("No dated matches yet")).toBeInTheDocument();
});
