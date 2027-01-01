import { describe, expect, it } from "vitest";
import { trialFrom, type AnalysedRecord } from "../api/analysedMatches";
import type { LibraryVersion } from "../components/analysed/libraryVersion";
import type { MatchMoments } from "../components/videoLab/matchMoments";

/* Spec 2590: the worker times how long the ball was still before each corner and throw-in it read; the page
 * takes that time onto the restart, from the part's library version (which keeps no word of it) or from the
 * moments alone. Synthetic. */

const m = (type: string, time_s: number, ball_still_s?: number) => ({ type, side: "own" as const, time_s, source_time_s: time_s, score: 0.9, rule: null, label_origin: "analytics_model", confirmed: false,
  ...(ball_still_s === undefined ? {} : { ball_still_s }) });
const JOB = "b".repeat(32);
const record = { id: "r", title: "261115 RJ vs Northgate", label: "Trial", veo_match_id: "v", created_at: "2026-12-23T00:00:00Z", kit_runs: [], mine: true,
  windows: [{ job_id: JOB, offset_s: 600, duration_s: 600, own_kit_index: 0 }], match: { team: "RJ" } } as AnalysedRecord;
const file: MatchMoments = { version: 1, label_origin: "analytics_model", model_sha256: null, kits_ab: null, own_ref_ab: null,
  moments: [m("CORNER KICK", 30, 1.9), m("THROW IN", 90, 0.4), m("CORNER KICK", 150)] };
const kinds = { "CORNER KICK": "corner", "THROW IN": "throw" } as const;
const saved: LibraryVersion = { source_sha256: "s", review_revision: 1, saved_at: "2027-01-01T00:00:00Z", tags: file.moments.map((x, i) => {
  const type = kinds[x.type as keyof typeof kinds];
  return { id: `moment-${type}-${i}-${Math.round(x.time_s * 100)}`, type, team: "own" as const, time_s: x.time_s, end_s: x.time_s, track_id: null, evidence: "" }; }) };
const still = (version: LibraryVersion | null, f: MatchMoments = file) =>
  trialFrom(record, [f], [version]).analytics.filter(t => t.type === "corner" || t.type === "throw").map(t => [t.type, t.time_s, t.ball_still_s]);

describe("how long the ball was still before a restart", () => {
  it.each([["from the library version", saved], ["from the moments alone", null]])("comes onto each corner and throw-in, %s", (_, version) => {
    expect(still(version)).toEqual([["corner", 630, 1.9], ["throw", 690, 0.4], ["corner", 750, undefined]]);
  });
  it("is not taken from a moment whose time does not agree with the version's", () => {
    const moved = { ...file, moments: [m("CORNER KICK", 31, 1.9), ...file.moments.slice(1)] };
    expect(still(saved, moved)[0]).toEqual(["corner", 630, undefined]);
  });
});
