import { describe, expect, it } from "vitest";
import { trialFrom, type AnalysedRecord } from "../api/analysedMatches";
import type { LibraryVersion } from "../components/analysed/libraryVersion";
import type { MatchMoments } from "../components/videoLab/matchMoments";

/* Spec 2640: the worker writes, at each shot and goal, who had the ball in the picture before it; the page takes
 * that onto the shot or goal, from the part's library version (which keeps no word of it) or from the moments
 * alone. Synthetic. */

const SPELLS: [number, number, number, number][] = [[3, 26.2, 27.0, 5], [2, 27.6, 27.9, 2]];
const m = (type: string, time_s: number, holders?: unknown) => ({ type, side: "own" as const, time_s, source_time_s: time_s, score: 0.9, rule: null, label_origin: "analytics_model", confirmed: false,
  ...(holders === undefined ? {} : { holders }) });
const JOB = "c".repeat(32);
const record = { id: "r", title: "261115 RJ vs Northgate", label: "Trial", veo_match_id: "v", created_at: "2026-12-23T00:00:00Z", kit_runs: [], mine: true,
  windows: [{ job_id: JOB, offset_s: 600, duration_s: 600, own_kit_index: 0 }], match: { team: "RJ" } } as AnalysedRecord;
const file: MatchMoments = { version: 1, label_origin: "analytics_model", model_sha256: null, kits_ab: null, own_ref_ab: null,
  moments: [m("SHOT", 28, SPELLS), m("GOAL", 29, SPELLS), m("SHOT", 90), m("SHOT", 150, [[1, 2, 3]])] };
const kinds = { SHOT: "shot", GOAL: "goal" } as const;
const saved: LibraryVersion = { source_sha256: "s", review_revision: 1, saved_at: "2027-01-01T00:00:00Z", tags: file.moments.map((x, i) => {
  const type = kinds[x.type as keyof typeof kinds];
  return { id: `moment-${type}-${i}-${Math.round(x.time_s * 100)}`, type, team: "own" as const, time_s: x.time_s, end_s: x.time_s, track_id: 2, evidence: "" }; }) };
const held = (version: LibraryVersion | null, f: MatchMoments = file) =>
  trialFrom(record, [f], [version]).analytics.filter(t => t.type === "shot" || t.type === "goal").map(t => [t.type, t.time_s, t.holders]);

describe("who had the ball before a shot", () => {
  it.each([["from the library version", saved], ["from the moments alone", null]])("comes onto each shot and goal, %s", (_, version) => {
    expect(held(version)).toEqual([["shot", 628, SPELLS], ["goal", 629, SPELLS], ["shot", 690, undefined], ["shot", 750, undefined]]);
  });
  it("is not taken from a moment whose time does not agree with the version's", () => {
    const moved = { ...file, moments: [m("SHOT", 31, SPELLS), ...file.moments.slice(1)] };
    expect(held(saved, moved)[0]).toEqual(["shot", 628, undefined]);
  });
});
