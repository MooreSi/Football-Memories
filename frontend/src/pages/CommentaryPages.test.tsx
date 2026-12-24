import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setHostedPermissions } from "../api/hostedPermissions";
import { renderWithProviders, stubFetch } from "../test/render";
import { HudlMatchPage } from "./HudlMatchPage";
import { VeoMatchFull } from "./VeoMatchFullPage";

// Spec 1560: which numbers each page has a commentary written from, and where it is kept.
const H = "http://127.0.0.1:8766";
const NONE = { available: true, left_today: 30, state: "none", error: null, commentary: null };
const veo = { id: "veo-a", source: "veo", title: "261101 U11 v Derby County", age_group: "U11", tag_status: "synced", duration_s: 3300, team: "RJ", score: { ours: 2, theirs: 1 },
  halves: [[0, 1500], [1800, 3300]], moments: [], team_data: { stats: { corners: { own: 7, opponent: 2 } }, events: [{ type: "SHOT", side: "own", time_s: 700, period: 1 }] } };
const common = { "/api/commentary": NONE, "/api/notes": [], "/api/settings/home-teams": { hudl: null, veo: null } };
const veoRoutes = { ...common, [`${H}/veo/library`]: [veo],
  [`${H}/veo/account`]: { configured: true, busy: false, state: "ready", message: "", summary: null, match_id: "veo-a", stream_url: `${H}/veo/stream/tok` },
  "/_portal/api/connections": { wording: "", hudl: { confirmed_at: null }, veo: { confirmed_at: "2026-12-01T00:00:00Z" } } };
beforeEach(() => setHostedPermissions({ hudl: false, veo: true }));
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

async function asked() {
  await userEvent.click(await screen.findByRole("tab", { name: "AI Commentary" }));
  await userEvent.click(await screen.findByRole("button", { name: "Write commentary" }));
  const post = vi.mocked(fetch).mock.calls.find(([url, init]) => url === "/api/commentary" && init?.method === "POST")!;
  return JSON.parse(String(post[1]!.body));
}

it("writes a Hudl match from its tags and players", async () => {
  setHostedPermissions({ hudl: true, veo: false });
  const t = (id: string, category: string, time_s: number, duration_s = 25) => ({ id, category, time_s, duration_s });
  stubFetch({ ...common, [`${H}/library`]: [{ id: "a", title: "261101 U11 v Derby County", age_group: "U11", tag_status: "synced",
    moments: [t("g", "ROVERS GOAL", 100), t("c", "OPPOSITION CHANCE", 300), t("p", "SAM EXAMPLE", 105, 15)] }],
    [`${H}/account`]: { configured: true, state: "ready", busy: false, match_id: "a", stream_url: `${H}/stream/x/playlist.m3u8` },
    [`${H}/account/action`]: { accepted: true }, "/api/scores": {}, "/api/watching": { ok: true }, "/api/players": [] });
  renderWithProviders(<Routes><Route path="/hudl/:id" element={<HudlMatchPage />} /></Routes>, "/hudl/a");
  const { match_id, facts } = await asked();
  expect(match_id).toBe("a");
  expect(facts).toMatchObject({ source: "hudl", theirs: "Derby County", age_group: "U11", players: [{ name: "Sam Example", moments: 1 }] });
  expect(facts.moments.map((m: { kind: string; side: string }) => [m.kind, m.side])).toEqual([["goal", "ours"], ["attempt", "theirs"]]);
});

it("writes a Veo match from Veo's own events", async () => {
  stubFetch(veoRoutes);
  renderWithProviders(<VeoMatchFull id="veo-a" />);
  const { match_id, facts } = await asked();
  expect(match_id).toBe("veo-a");
  expect(facts).toMatchObject({ source: "veo", theirs: "Derby County", score: { ours: 2, theirs: 1 }, moments: [{ kind: "attempt", side: "ours", clock: "1H 11:40" }] });
  expect(facts.stats).toContainEqual({ label: "Corners", ours: 7, theirs: 2 });
});
