import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setHostedPermissions } from "../api/hostedPermissions";
import { renderWithProviders, stubFetch } from "../test/render";
import AnalysedMatchPage from "./AnalysedMatchPage";
import { VeoMatchFull } from "./VeoMatchFullPage";

// Spec 1560: which numbers each page has a commentary written from, and where it is kept.
vi.mock("../api/hostedFlag", () => ({ HOSTED: true }));
const H = `${window.location.origin}/helper`, RECORD = "e".repeat(32), JOB = "a".repeat(32), BASE = `/_portal/api/analysed-matches/${RECORD}`;
const NONE = { available: true, left_today: 30, state: "none", error: null, commentary: null };
const veo = { id: "veo-a", source: "veo", title: "261101 U11 v Derby County", age_group: "U11", tag_status: "synced", duration_s: 3300, team: "RJ", score: { ours: 2, theirs: 1 },
  halves: [[0, 1500], [1800, 3300]], moments: [], team_data: { stats: { corners: { own: 7, opponent: 2 } }, events: [{ type: "SHOT", side: "own", time_s: 700, period: 1 }] } };
const record = { id: RECORD, title: veo.title, label: "Trial", veo_match_id: "veo-a", created_at: "2026-12-13T22:00:00Z", kit_runs: [], mine: true, shared_count: 1,
  windows: [{ job_id: JOB, offset_s: 600, duration_s: 600, own_kit_index: 0 }], match: { halves: veo.halves, duration_s: 3300, team: "RJ", team_data: { stats: {}, events: [] } } };
const version = { source_sha256: "f".repeat(64), review_revision: 1, possession: { own: 300, opponent: 100 },
  tags: [["chance", "own", 10], ["corner", "opponent", 200]].map(([type, team, t], i) => ({ id: `t${i}`, type, team, time_s: t, end_s: t, track_id: null, evidence: "Lab" })) };
const common = { "/api/commentary": NONE, "/api/notes": [], "/api/settings/home-teams": { hudl: null, veo: null } };
const veoRoutes = (published: unknown[]) => ({ ...common, [`${H}/veo/library`]: [veo], "/_portal/api/analysed-matches": published, [`${BASE}/jobs/${JOB}/library-analytics`]: version,
  [`${H}/veo/account`]: { configured: true, busy: false, state: "ready", message: "", summary: null, match_id: "veo-a", stream_url: `${H}/veo/stream/tok` },
  "/_portal/api/connections": { wording: "", hudl: { confirmed_at: null }, veo: { confirmed_at: "2026-12-01T00:00:00Z" } } });
beforeEach(() => setHostedPermissions({ hudl: false, veo: true }));
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

async function asked() {
  await userEvent.click(await screen.findByRole("tab", { name: "AI Commentary" }));
  await userEvent.click(await screen.findByRole("button", { name: "Write commentary" }));
  const post = vi.mocked(fetch).mock.calls.find(([url, init]) => url === "/api/commentary" && init?.method === "POST")!;
  return JSON.parse(String(post[1]!.body));
}

it("writes a Veo match with app analytics from the app's, kept in one place with its analysed page", async () => {
  stubFetch(veoRoutes([record]));
  const page = renderWithProviders(<VeoMatchFull id="veo-a" />);
  await screen.findByRole("img", { name: "Match timeline" });
  const first = await asked();
  page.unmount();
  stubFetch({ ...veoRoutes([record]), [`${BASE}/media/timeline.json`]: { segments: [{ job_id: JOB, match_from: 600, match_to: 1200, run_from: 0, video_from: 0 }] },
    [`${BASE}/jobs/${JOB}`]: { id: JOB, state: "complete", progress: 1, artifacts: ["sample.mp4"], sample_id: "veo-x", created_at: "2026-12-13T20:00:00Z" }, [`${BASE}/samples`]: [] });
  renderWithProviders(<Routes><Route path="/analysed/:id" element={<AnalysedMatchPage />} /></Routes>, `/analysed/${RECORD}`);
  const second = await asked();
  for (const { facts } of [first, second]) {
    expect(facts.source).toBe("app");
    expect(facts.moments.map((m: { kind: string; clock: string }) => [m.kind, m.clock])).toEqual([["attempt", "1H 10:10"], ["corner", "1H 13:20"]]);
  }
  expect(second.match_id).toBe(first.match_id);
});
