import { screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders, stubFetch } from "../../test/render";
import { VeoLibrary } from "../veo/VeoLibrary";

// App spec 1280: a match analysed by the app and published to this library. Synthetic data.
vi.mock("../../api/hostedFlag", () => ({ HOSTED: true }));
const RECORD = "e".repeat(32), JOB = "a".repeat(32);
const record = {
  id: RECORD, title: "261207 Riverside U11 vs. Rovers", label: "Trial", veo_match_id: "veo-x", created_at: "2026-12-13T22:00:00Z",
  windows: [{ job_id: JOB, offset_s: 500, duration_s: 600, own_kit_index: 0 }], kit_runs: [],
  match: { age_group: "U11", age_groups: ["U11"], season_label: "2026/27", halves: [[500, 1100]] },
  mine: false, shared_by: "Simon",
};
const moments = { version: 1, label_origin: "analytics_model", model_sha256: null, kits_ab: null, own_ref_ab: null, moments: [
  { type: "GOAL", side: "own", time_s: 30, source_time_s: 530, score: 0.9, rule: null, label_origin: "analytics_model", confirmed: false },
  { type: "SHOT", side: "opponent", time_s: 60, source_time_s: 560, score: 0.8, rule: null, label_origin: "analytics_model", confirmed: false },
] };
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

it("shows a published analysis as a Trial card that opens its own page, scored by the app", async () => {
  localStorage.setItem("fm.connections.hidden", JSON.stringify(["veo"]));
  stubFetch({
    "/_portal/api/analysed-matches": [record],
    [`/_portal/api/analysed-matches/${RECORD}/jobs/${JOB}/files/match_moments.json`]: moments,
  });
  renderWithProviders(<VeoLibrary filters={{ age: "", season: "", search: "" }} />);
  const card = await screen.findByRole("link", { name: /Rovers \(Trial\)/ });
  expect(card).toHaveAttribute("href", `/analysed/${RECORD}`);
  expect(card).toHaveTextContent("Trial");
  expect(card).toHaveTextContent("App analytics");
  expect(card).toHaveTextContent("1–0");
  expect(screen.getByText("Shared by Simon")).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Analysed matches" })).toBeInTheDocument();
});

it("shows no Trial section when nothing is published", async () => {
  localStorage.setItem("fm.connections.hidden", JSON.stringify(["veo"]));
  const calls = stubFetch({ "/_portal/api/analysed-matches": [] });
  renderWithProviders(<VeoLibrary filters={{ age: "", season: "", search: "" }} />);
  await vi.waitFor(() => expect(calls).toContain("/_portal/api/analysed-matches"));
  expect(screen.queryByRole("region", { name: "Analysed matches" })).toBeNull();
});
