import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { useState } from "react";
import { renderWithProviders } from "../../test/render";
import { MatchIdentitiesPanel } from "./MatchIdentitiesPanel";
import type { MatchIdentities } from "./matchIdentities";
import type { Review } from "./labTypes";

afterEach(() => vi.unstubAllGlobals());
const W = "a".repeat(32), RUN = "d".repeat(32);
const DOC: MatchIdentities = {
  version: 1, pitch: { length_m: 60, width_m: 40 }, analysed_s: 240,
  windows: [{ job_id: W, offset_s: 1200, duration_s: 240, own_from_s: 0, own_to_s: 240, sideline_tracks: 3 }],
  kits: [{ team: "own", lab: [20, 120, 130] }, { team: "opponent", lab: [110, 140, 170] }], meetings: { kept: 27, swapped: 2, unknown: 112 },
  summary: { people: 3, seconds: 400, median_s: 7, share_at_least: { "60": 0.5 } },
  people: [
    { id: 1, team: "own", number: 8, number_votes: 9, number_source: "read", player_id: null, seconds: 180, stretches: [{ job_id: W, track: 4, from_s: 10, to_s: 190, match_from_s: 1210, match_to_s: 1390 }] },
    { id: 2, team: "opponent", number: 16, number_votes: 5, number_source: "read", player_id: null, seconds: 120, stretches: [] },
    { id: 3, team: null, number: null, number_votes: 0, number_source: null, player_id: null, seconds: 30, stretches: [] },
  ],
  players: [
    { people: [1], player_id: null, number: 8, team: "own", distance_m: 380, top_speed_ms: 6.2, sprints: 3, seconds: 180, coverage: 0.75, heat: [[1]], average_position: [30, 20] },
    { people: [2], player_id: null, number: 16, team: "opponent", distance_m: 430, top_speed_ms: 7.6, sprints: 2, seconds: 120, coverage: 0.5, heat: [[1]], average_position: [20, 20] },
  ],
  checks: [{ job_id: W, a: 4, b: 21, start_s: 61.3, end_s: 62.0, verdict: "kept" }],
  limitations: ["No face, voice, body-identity or gait model is used."],
};
const REVIEW: Review = { revision: 1, source_sha256: "b".repeat(64), events: [], identities: [], reviewed_intervals: [], review_complete: false, track_labels: [], group_labels: [], rejected_suggestions: [] };

function Harness() {
  const [review, setReview] = useState<Review>(REVIEW);
  return <>
    <MatchIdentitiesPanel job={{ id: RUN, state: "complete", mode: "match-identities", artifacts: ["match_identities.json"] }} others={[]} onQueued={() => undefined} review={review} update={change => setReview(r => change(r))} />
    <output aria-label="saved checks">{JSON.stringify(review.meeting_checks ?? [])}</output>
  </>;
}

it("shows the players of a match identities run, names our number from the squad, and keeps your answer", async () => {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url.endsWith("/files/match_identities.json")) return Response.json(DOC);
    if (url.endsWith("/api/players")) return Response.json([{ id: 12, display_name: "Sam", shirt_number: "8", position: null, photo_url: null, moments: 0, matches: 0 }]);
    return Response.json([]);
  }));
  renderWithProviders(<Harness />);
  expect(await screen.findByText(/1 window, 4 min analysed/)).toBeInTheDocument();
  expect(await screen.findByRole("button", { name: "Sam (8)" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Opponent 16" })).toBeInTheDocument();
  expect(screen.getByText("0.38 km")).toBeInTheDocument();
  expect(screen.getByText("22.3 km/h")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Sam (8)" }));
  expect(screen.getByRole("button", { name: "Stretch 20:10 to 23:10" })).toBeInTheDocument();
  await userEvent.click(screen.getByText(/Same player\? 0 of 1 checked/));
  await userEvent.click(screen.getByRole("button", { name: "They swapped" }));
  await waitFor(() => expect(JSON.parse(screen.getByRole("status", { name: "saved checks" }).textContent ?? "[]")).toEqual([{ job_id: W, a: 4, b: 21, start_s: 61.3, answer: "swapped" }]));
  expect(screen.getByText(/the app agreed with you on 0 of 1/)).toBeInTheDocument();
});

it("says what to do when nobody has shown which kit is ours, so nobody can be numbered", async () => {
  const show = (kits: MatchIdentities["kits"]) => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => url.endsWith("match_identities.json") ? Response.json({ ...DOC, kits }) : Response.json([])));
    return renderWithProviders(<MatchIdentitiesPanel job={{ id: RUN, state: "complete", mode: "match-identities", artifacts: ["match_identities.json"] }} others={[]} onQueued={() => undefined} review={REVIEW} update={() => undefined} />);
  };
  const { unmount } = show([{ team: "kit 1", lab: [20, 120, 130] }, { team: "kit 2", lab: [110, 140, 170] }]);
  expect(await screen.findByText(/does not know which kit is ours/)).toBeInTheDocument();
  unmount(); show(DOC.kits);
  expect(await screen.findByText("Players across the match")).toBeInTheDocument();
  expect(screen.queryByText(/does not know which kit is ours/)).toBeNull();
});
