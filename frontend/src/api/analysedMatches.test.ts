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
