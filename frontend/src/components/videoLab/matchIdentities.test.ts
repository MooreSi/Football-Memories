import { describe, expect, it } from "vitest";
import { isMatchIdentities, matchWindows, playerLabel, wholeMatchPlan, type MatchIdentities } from "./matchIdentities";

describe("wholeMatchPlan", () => {
  it("covers each half in windows of at most ten minutes that overlap by 12 s", () => {
    const plan = wholeMatchPlan(3904, [[600, 2156], [2314, 3831]]);
    expect(plan.every(w => w.duration_s <= 600 && w.duration_s >= 30)).toBe(true);
    const first = plan.filter(w => w.start_s < 2314);
    expect(first[0].start_s).toBe(600);
    expect(first[1].start_s).toBe(1188);
    expect(first.at(-1)!.start_s + first.at(-1)!.duration_s).toBeCloseTo(2156);
    const second = plan.filter(w => w.start_s >= 2314);
    expect(second[0].start_s).toBe(2314);
    expect(second.at(-1)!.start_s + second.at(-1)!.duration_s).toBeCloseTo(3831);
    expect(plan.length).toBe(6);
  });
  it("skips a fragment before the real first half and a sliver at the end of a half", () => {
    const plan = wholeMatchPlan(4750, [[0, 227], [1116, 2930], [3190, 4722]]);
    expect(plan[0].start_s).toBe(1116);
    expect(wholeMatchPlan(2000, [[0, 1185]]).map(w => w.duration_s)).toEqual([600, 597]);
    expect(wholeMatchPlan(2000, [[0, 1190]]).length).toBe(2); // the last 2 s are left out
    expect(wholeMatchPlan(2000, [[0, 1250]]).map(w => w.duration_s)).toEqual([600, 600, 74]);
  });
  it("covers the whole recording when Veo lists no halves", () => {
    const plan = wholeMatchPlan(1500);
    expect(plan[0].start_s).toBe(0);
    expect(plan.at(-1)!.start_s + plan.at(-1)!.duration_s).toBeCloseTo(1500);
  });
  it("plans nothing without a length", () => {
    expect(wholeMatchPlan(null)).toEqual([]);
  });
});

type J = Parameters<typeof matchWindows>[0];
const run = (id: string, sample: string, extra: Partial<J> = {}): J => ({ id, sample_id: sample, state: "complete", created_at: "2026-12-01T10:00:00Z", artifacts: ["pitch_tracks.json", "veo_geometry.json"], ...extra });
const SAMPLES = [
  { id: "veo-a", veo_match_id: "m1", source_offset_s: 600 },
  { id: "veo-b", veo_match_id: "m1", source_offset_s: 1188 },
  { id: "veo-c", veo_match_id: "m2", source_offset_s: 600 },
  { id: "veo-d", veo_match_id: "m1", source_offset_s: 1776 },
];

describe("matchWindows", () => {
  it("lists one finished whole-pitch run per window of this match, in match order", () => {
    const jobs = [run("b1", "veo-b"), run("a1", "veo-a"), run("c1", "veo-c"), run("d1", "veo-d", { state: "running" })];
    expect(matchWindows(jobs[1], jobs, SAMPLES).map(w => w.job.id)).toEqual(["a1", "b1"]);
  });
  it("prefers a window's run with shirt numbers, then the latest", () => {
    const jobs = [
      run("a1", "veo-a"),
      run("a2", "veo-a", { mode: "shirt-numbers", artifacts: ["pitch_tracks.json", "veo_geometry.json", "jersey_observations.json"], created_at: "2026-12-01T09:00:00Z" }),
      run("b1", "veo-b"), run("b2", "veo-b", { created_at: "2026-12-02T10:00:00Z" }),
    ];
    const windows = matchWindows(jobs[0], jobs, SAMPLES);
    expect(windows.map(w => w.job.id)).toEqual(["a2", "b2"]);
    expect(windows[0].numbers).toBe(true);
  });
  it("leaves out follow-cam-only runs and earlier match identity runs", () => {
    const jobs = [run("a1", "veo-a", { artifacts: ["tracks.json"] }), run("a2", "veo-a", { mode: "match-identities" }), run("b1", "veo-b")];
    expect(matchWindows(jobs[2], jobs, SAMPLES).map(w => w.job.id)).toEqual(["b1"]);
  });
  it("finds nothing for a run with no Veo match", () => {
    expect(matchWindows(run("x", "hudl-x"), [run("x", "hudl-x")], SAMPLES)).toEqual([]);
  });
});

const DOC: MatchIdentities = {
  version: 1, pitch: { length_m: 60, width_m: 40 }, analysed_s: 2400,
  windows: [{ job_id: "a".repeat(32), offset_s: 600, duration_s: 600, own_from_s: 0, own_to_s: 594, sideline_tracks: 2 }],
  kits: [], meetings: { kept: 3 }, summary: { people: 2, seconds: 100, median_s: 50, share_at_least: { "60": 0.5 } },
  people: [{ id: 1, team: "own", number: 8, number_votes: 3, number_source: "read", player_id: null, seconds: 50, stretches: [] }],
  players: [{ people: [1], player_id: null, number: 8, team: "own", distance_m: 1234, top_speed_ms: 5.2, sprints: 3, seconds: 1800, coverage: 0.75, heat: [[1]], average_position: [30, 20] }],
  checks: [], limitations: [],
};

describe("isMatchIdentities", () => {
  it("accepts the worker's document and refuses others", () => {
    expect(isMatchIdentities(DOC)).toBe(true);
    expect(isMatchIdentities({ ...DOC, players: "x" })).toBe(false);
    expect(isMatchIdentities({ ...DOC, version: 2 })).toBe(false);
    expect(isMatchIdentities(null)).toBe(false);
  });
});

describe("playerLabel", () => {
  const squad = [{ id: 12, display_name: "Sam", shirt_number: "8" }, { id: 13, display_name: "Alex", shirt_number: null }];
  const player = DOC.players[0];
  it("names our number from the squad list", () => {
    expect(playerLabel(player, squad, [])).toBe("Sam (8)");
  });
  it("uses the owner's choice for this match over the squad's usual number", () => {
    expect(playerLabel(player, squad, [{ number: 8, player_id: 13 }])).toBe("Alex (8)");
  });
  it("never names an opponent or a kit that is not known to be ours", () => {
    expect(playerLabel({ ...player, team: "opponent" }, squad, [{ number: 8, player_id: 12 }])).toBe("Opponent 8");
    expect(playerLabel({ ...player, team: "kit 1" }, squad, [])).toBe("Kit 1 · 8");
  });
  it("says our number when the squad has nobody with it", () => {
    expect(playerLabel({ ...player, number: 4 }, squad, [])).toBe("Our 4");
  });
  it("names the owner's own player identity", () => {
    expect(playerLabel({ ...player, number: null, player_id: "13" }, squad, [])).toBe("Alex");
  });  it("says when the player kept goal (spec 1260)", () => {
    expect(playerLabel({ ...player, role: "goalkeeper" }, squad, [])).toBe("Sam (8) · GK");
    expect(playerLabel({ ...player, team: "opponent", role: "goalkeeper" }, squad, [])).toBe("Opponent 8 · GK");
    expect(playerLabel({ ...player, role: "player" }, squad, [])).toBe("Sam (8)");
  });
});
