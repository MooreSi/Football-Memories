import { describe, expect, it } from "vitest";
import type { AnalysedRecord } from "../api/analysedMatches";
import type { VeoMatch } from "../api/veo";
import { runTagsSided, withCorrectedSides } from "./veoSides";
import { veoFixNote } from "../components/analysed/veoNote";

/* Easington: Veo has the two teams the wrong way round for the whole match (2-10 for a 10-2 win). The
 * published record carries the correction; every page reading Veo's library must follow it. Synthetic
 * events. */

const live = (over: Partial<VeoMatch> = {}): VeoMatch => ({
  id: "veo-1", source: "veo", title: "Racing Club Warwick vs. Easington", age_group: "U11", available: true,
  score: { ours: 2, theirs: 10 },
  team_data: { stats: { goals: { own: 2, opponent: 10 } }, totals: { corner_kick: { own: 11, opponent: 3 } }, events: [
    { type: "GOAL", side: "own", time_s: 1082, period: 1 }, { type: "KICK OFF", side: "opponent", time_s: 1110, period: 1 },
    { type: "SHOT", side: null, time_s: 1200, period: 1 }] },
  team_moments: [
    { id: "t-own-goal-1082000", category: "OUR GOAL", side: "own", time_s: 1072, duration_s: 15, team: true },
    { id: "t-opponent-corner-kick-1300000", category: "OPPONENT CORNER", side: "opponent", time_s: 1290, duration_s: 15, team: true }],
  ...over,
});
const record = (over: Partial<AnalysedRecord["match"]> = {}): AnalysedRecord => ({
  id: "r1", title: "Racing Club Warwick vs. Easington", label: "Trial", veo_match_id: "veo-1", created_at: "2026-12-22T00:00:00Z",
  windows: [], kit_runs: [], mine: true,
  match: { veo_sides_swapped: true, score: { ours: 10, theirs: 2 }, team_data: { stats: {}, events: [
    { type: "GOAL", side: "opponent", time_s: 1082, period: 1 }, { type: "KICK OFF", side: "own", time_s: 1110, period: 1 }] }, ...over },
});

describe("a Veo match whose teams Veo had the wrong way round", () => {
  it("turns the score, events, stats and totals round", () => {
    const [m] = withCorrectedSides([live()], [record()]);
    expect(m.score).toEqual({ ours: 10, theirs: 2 });
    expect(m.team_data!.events.map(e => e.side)).toEqual(["opponent", "own", null]);
    expect(m.team_data!.stats.goals).toEqual({ own: 10, opponent: 2 });
    expect(m.team_data!.totals!.corner_kick).toEqual({ own: 3, opponent: 11 });
  });

  it("renames the team moments but keeps their ids, which the helper downloads clips by", () => {
    const [m] = withCorrectedSides([live()], [record()]);
    expect(m.team_moments!.map(x => [x.id, x.category, x.side])).toEqual([
      ["t-own-goal-1082000", "OPPONENT GOAL", "opponent"], ["t-opponent-corner-kick-1300000", "OUR CORNER", "own"]]);
  });

  it("takes the real result when Veo's score was already put right by hand but its events were not", () => {
    const [m] = withCorrectedSides([live({ score: { ours: 10, theirs: 2 } })], [record()]);
    expect(m.score).toEqual({ ours: 10, theirs: 2 });
    expect(m.team_data!.events[0].side).toBe("opponent");
  });

  it("does not turn them twice once Veo itself has the teams right", () => {
    const right = withCorrectedSides([live()], [record()])[0];
    const again = withCorrectedSides([{ ...right, veo_sides_swapped: undefined, veo_score: undefined }], [record()])[0];
    expect(again.team_data!.events[0].side).toBe("opponent");
    expect(again.team_moments![0].category).toBe("OPPONENT GOAL");
  });

  it("says what Veo showed", () => {
    const [m] = withCorrectedSides([live()], [record()]);
    expect(veoFixNote(m)).toBe("Veo had the two teams the wrong way round for this match; Veo showed 2–10.");
  });

  it("leaves a match alone without a corrected record", () => {
    const m = live();
    expect(withCorrectedSides([m], [record({ veo_sides_swapped: undefined })])[0]).toBe(m);
    expect(withCorrectedSides([m], [{ ...record(), veo_match_id: "veo-2" }])[0]).toBe(m);
    expect(withCorrectedSides([m], undefined)[0]).toBe(m);
  });
});

// The Lab fills in the club's corners, goal kicks, throw-ins and kick-offs from the run's own copy of Veo's
// events. Easington's put 43 of them on the other team, so its corners were counted for both sides.
it("turns a run's copy of Veo's events round when its match had the teams reversed", () => {
  const tags = { events: [{ id: "a", type: "corner_kick", time_s: 5, side: "own" }, { id: "b", type: "goal_kick", time_s: 9, side: "opponent" }, { id: "c", type: "out_of_play", time_s: 8 }], highlights: [{ time_s: 4 }] };
  const of = (job_id: string, swapped: boolean) => [{ ...record({ veo_sides_swapped: swapped }), windows: [{ job_id, offset_s: 0, duration_s: 600, own_kit_index: 1 as const }] }];
  const turned = runTagsSided(tags, of("job-1", true), "job-1")!;
  expect(turned.events.map(e => e.side)).toEqual(["opponent", "own", undefined]);
  expect(turned.highlights).toEqual(tags.highlights);
  expect(runTagsSided(tags, of("job-1", false), "job-1")).toBe(tags);
  expect(runTagsSided(tags, of("job-2", true), "job-1")).toBe(tags);
  expect(runTagsSided(tags, undefined, "job-1")).toBe(tags);
  expect(runTagsSided(undefined, of("job-1", true), "job-1")).toBeUndefined();
});
