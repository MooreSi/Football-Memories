import { describe, expect, it } from "vitest";
import { trialFrom, type AnalysedRecord } from "./analysedMatches";
import type { MatchMoments } from "../components/videoLab/matchMoments";
import type { LibraryVersion } from "../components/analysed/libraryVersion";

/* Spec 1290: a part with no library version yet takes its side from the kits taught in the match's
 * other parts, not the record's (real Easington kits: the record said red, the owner taught yellow). */

const record: AnalysedRecord = {
  id: "r1", title: "261207 Racing Club Warwick vs. Easington sports", label: "Trial", veo_match_id: "veo-1", created_at: "2026-12-13T00:00:00Z",
  windows: [
    { job_id: "p1", offset_s: 0, duration_s: 600, own_kit_index: 1 },
    { job_id: "p2", offset_s: 600, duration_s: 600, own_kit_index: 0 },
  ],
  kit_runs: [], match: { team: "Racing Club Warwick" }, mine: true,
};
const part2: MatchMoments = { version: 1, label_origin: "model", model_sha256: null, kits_ab: [[165.2, 154.5], [122.2, 159.3]], own_ref_ab: null,
  moments: [{ type: "GOAL", side: "own", time_s: 100, source_time_s: 700, score: 0.99, rule: null, label_origin: "model", confirmed: false }] };
const part1Version: LibraryVersion = { source_sha256: "a".repeat(64), review_revision: 8, tags: [], job_id: "p1",
  kits: [{ team: "own", role: "player", lab: [201, 129, 191], examples: 49 }, { team: "opponent", role: "player", lab: [132, 193, 158], examples: 270 }] };

describe("a published match's sides (trialFrom)", () => {
  it("credits a part's model moments by the kits taught in another part", () => {
    const trial = trialFrom(record, [null, part2], [part1Version, null]);
    expect(trial.analytics.filter(t => t.type === "goal").map(t => t.team)).toEqual(["opponent"]);
    expect(trial.score).toEqual({ ours: 0, theirs: 1 });
  });

  it("keeps the record's side when nothing was taught", () => {
    const trial = trialFrom(record, [null, part2], [null, null]);
    expect(trial.analytics.filter(t => t.type === "goal").map(t => t.team)).toEqual(["own"]);
  });
});

describe("after a goal the next call is the kick-off (trialFrom, rule 90)", () => {
  it("holds a part's saved analytics from Veo's goal to its kick-off", () => {
    const withVeo: AnalysedRecord = { ...record, match: { ...record.match, team_data: { stats: {}, events: [
      { type: "GOAL", side: "own", time_s: 104, period: 1 }, { type: "KICK OFF", side: "opponent", time_s: 132.5, period: 1 }] } } };
    const saved: LibraryVersion = { source_sha256: "a".repeat(64), review_revision: 1, job_id: "p1", tags: [
      { id: "g", type: "goal", team: "own", time_s: 104.3, end_s: 104.3, track_id: null, evidence: "model" },
      { id: "p", type: "pass", team: "opponent", time_s: 116.2, end_s: 117.2, track_id: null, evidence: "reader" },
      { id: "q", type: "pass", team: "opponent", time_s: 140, end_s: 141, track_id: null, evidence: "reader" }] };
    const trial = trialFrom(withVeo, [null, null], [saved, null]);
    expect(trial.analytics.map(t => [t.type, t.time_s])).toEqual([["goal", 104.3], ["kick_off", 132.5], ["pass", 140]]);
  });
});

describe("from the ball going out to the throw-in, only the throw (trialFrom, rule 90)", () => {
  it("holds a part's saved analytics from Veo's out-of-play to its throw-in", () => {
    const withVeo: AnalysedRecord = { ...record, match: { ...record.match, team_data: { stats: {}, events: [
      { type: "OUT OF PLAY", side: "own", time_s: 200, period: 1 }, { type: "THROW IN", side: "own", time_s: 207.7, period: 1 }] } } };
    const saved: LibraryVersion = { source_sha256: "a".repeat(64), review_revision: 1, job_id: "p1", tags: [
      { id: "e", type: "midfield_third_entry", team: "own", time_s: 206.4, end_s: 206.4, track_id: null, evidence: "reader" },
      { id: "t", type: "throw", team: "own", time_s: 207.7, end_s: 207.7, track_id: null, evidence: "model" },
      { id: "q", type: "pass", team: "own", time_s: 210, end_s: 211, track_id: null, evidence: "reader" }] };
    const trial = trialFrom(withVeo, [null, null], [saved, null]);
    expect(trial.analytics.map(t => [t.type, t.time_s])).toEqual([["throw", 207.7], ["pass", 210]]);
  });
});

describe("from the ball going out to a goal kick or corner, only the restart (trialFrom, rule 90)", () => {
  it("holds a part's saved analytics from Veo's out-of-play to its goal kick", () => {
    const withVeo: AnalysedRecord = { ...record, match: { ...record.match, team_data: { stats: {}, events: [
      { type: "OUT OF PLAY", side: "own", time_s: 300, period: 1 }, { type: "GOAL KICK", side: "opponent", time_s: 315, period: 1 }] } } };
    const saved: LibraryVersion = { source_sha256: "a".repeat(64), review_revision: 1, job_id: "p1", tags: [
      { id: "e", type: "defensive_third_entry", team: "opponent", time_s: 301.5, end_s: 301.5, track_id: null, evidence: "reader" },
      { id: "p", type: "pass", team: "opponent", time_s: 304, end_s: 305, track_id: null, evidence: "reader" },
      { id: "g", type: "goal_kick", team: "opponent", time_s: 315, end_s: 315, track_id: null, evidence: "model" },
      { id: "q", type: "pass", team: "opponent", time_s: 318, end_s: 319, track_id: null, evidence: "reader" }] };
    const trial = trialFrom(withVeo, [null, null], [saved, null]);
    expect(trial.analytics.map(t => [t.type, t.time_s])).toEqual([["goal_kick", 315], ["pass", 318]]);
  });
});

/* Owner, 31 December 2026: "veo is not always accurate and was only originally used for reference ... rely on your own stats". */
describe("the app's own reading leads, Veo only confirms (trialFrom, spec 2540)", () => {
  const events: NonNullable<AnalysedRecord["match"]["team_data"]>["events"] = [{ type: "THROW IN", side: "own", time_s: 60, period: 1 }, { type: "OUT OF PLAY", side: "own", time_s: 50, period: 1 },
    { type: "GOAL", side: "own", time_s: 200, period: 1 }, { type: "KICK OFF", side: "opponent", time_s: 230, period: 1 },
    { type: "GOAL", side: "own", time_s: 400, period: 1 }, { type: "KICK OFF", side: "opponent", time_s: 430, period: 1 }];
  const withVeo: AnalysedRecord = { ...record, match: { ...record.match, team_data: { stats: {}, events } } };
  const saved: LibraryVersion = { source_sha256: "a".repeat(64), review_revision: 1, job_id: "p1", tags: [
    { id: "p", type: "pass", team: "own", time_s: 55, end_s: 56, track_id: null, evidence: "reader" },
    { id: "s", type: "shot", team: "own", time_s: 200.1, end_s: 200.1, track_id: null, evidence: "model" },
    { id: "k", type: "kick_off", team: "opponent", time_s: 229.8, end_s: 229.8, track_id: null, evidence: "model" }] };
  const read: MatchMoments = { ...part2, moments: [] };
  it("takes no restart and no goal from Veo alone, and keeps the goal it read both halves of", () => {
    const got = trialFrom(withVeo, [read, read], [saved, null]);
    expect(got.analytics.map(t => [t.type, t.time_s])).toEqual([["pass", 55], ["goal", 200], ["shot", 200.1], ["kick_off", 229.8]]);
    expect(got.score).toEqual({ ours: 1, theirs: 0 });
  });
  it("still uses Veo's where the app's model has not read every part", () => {
    expect(trialFrom(withVeo, [read, null], [saved, null]).analytics.filter(t => t.type === "throw" || t.type === "goal").map(t => t.time_s)).toEqual([60, 200, 400]);
  });
});
