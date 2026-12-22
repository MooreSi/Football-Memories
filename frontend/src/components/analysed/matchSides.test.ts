import { describe, expect, it } from "vitest";
import { partSide, staleParts, taughtSide, versionSide } from "./matchSides";
import type { KitPrototype } from "../videoLab/kits";
import type { LibraryVersion } from "./libraryVersion";
import type { MatchMoments } from "../videoLab/matchMoments";

/* Spec 1290: which kit is ours in each part of a published match follows the team kits you taught
 * in any part. Kit colours are the real Easington ones (14 December 2026): the record said red on
 * every part; the owner's part 1 labels said our players are in yellow. */

const kit = (team: KitPrototype["team"], role: KitPrototype["role"], lab: number[], examples = 50): KitPrototype => ({ team, role, lab, examples });
const OURS_YELLOW = kit("own", "player", [201, 129, 191], 49);
const THEIRS_RED = kit("opponent", "player", [132, 193, 158], 270);
const PART1 = [[139.7, 177.1], [188.7, 149.2]]; // yellow, red
const PART2 = [[165.2, 154.5], [122.2, 159.3]]; // red, yellow

describe("which of a part's two kits is ours, from kits taught (taughtSide)", () => {
  it("follows the owner's Easington labels on both parts, whichever order the worker gave the kits", () => {
    expect(taughtSide(PART1, [OURS_YELLOW, THEIRS_RED])).toBe(0);
    expect(taughtSide(PART2, [OURS_YELLOW, THEIRS_RED])).toBe(1);
  });

  it("decides from one team's kit alone", () => {
    expect(taughtSide(PART2, [OURS_YELLOW])).toBe(1);
    expect(taughtSide(PART2, [THEIRS_RED])).toBe(1);
  });

  it("gives no answer without a taught team player kit, without two kits, or when it is too close to call", () => {
    expect(taughtSide(PART2, [])).toBeNull();
    expect(taughtSide(PART2, [kit("own", "goalkeeper", [46, 129, 117]), kit(null, "referee", [47, 131, 117])])).toBeNull();
    expect(taughtSide(null, [OURS_YELLOW])).toBeNull();
    expect(taughtSide([[150, 160]], [OURS_YELLOW])).toBeNull();
    expect(taughtSide([[150, 160], [152, 162]], [kit("own", "player", [150, 151, 161])])).toBeNull();
  });
});

describe("a part's side (partSide): this part's labels, then the other parts', then the record", () => {
  it("uses the kits taught in the other parts over the record", () => {
    expect(partSide(PART2, [], [OURS_YELLOW, THEIRS_RED], 0)).toBe(1);
  });

  it("uses this part's own labels over the other parts'", () => {
    expect(partSide(PART2, [kit("own", "player", [150, 165, 154])], [OURS_YELLOW, THEIRS_RED], 1)).toBe(0);
  });

  it("keeps the record's side when nothing taught decides", () => {
    expect(partSide(PART2, [], [], 0)).toBe(0);
    expect(partSide(PART2, [kit(null, "referee", [47, 131, 117])], [], null)).toBeNull();
  });
});

const moments = (sides: ("own" | "opponent")[]): MatchMoments => ({ version: 1, label_origin: "model", model_sha256: null, kits_ab: PART2, own_ref_ab: null,
  moments: sides.map((side, i) => ({ type: "SHOT", side, time_s: 10 + i, source_time_s: 10 + i, score: 0.9, rule: null, label_origin: "model", confirmed: false })) });
const version = (tags: [string, "own" | "opponent" | null][]): LibraryVersion => ({ source_sha256: "a".repeat(64), review_revision: 0,
  tags: tags.map(([id, team]) => ({ id, type: "shot", team, time_s: 1, end_s: 1, track_id: null, evidence: "" })) });

describe("the side a stored library version used (versionSide)", () => {
  it("reads it from the model moments' teams", () => {
    const file = moments(["own", "opponent", "own"]);
    expect(versionSide(version([["moment-shot-0-1000", "own"], ["moment-shot-1-1100", "opponent"], ["pass-4", "own"]]), file)).toBe(0);
    expect(versionSide(version([["moment-shot-0-1000", "opponent"], ["moment-shot-2-1200", "opponent"]]), file)).toBe(1);
  });

  it("is unknown with no model moment that has a team", () => {
    expect(versionSide(version([["pass-4", "own"], ["moment-shot-0-1000", null]]), moments(["own"]))).toBeNull();
    expect(versionSide(null, moments(["own"]))).toBeNull();
    expect(versionSide(version([["moment-shot-0-1000", "own"]]), null)).toBeNull();
  });
});

describe("the parts whose library version is out of date (staleParts)", () => {
  it("lists the parts whose stored side is not the side your labels give", () => {
    const parts = [
      { job_id: "p1", own_kit_index: 1 as const, file: { ...moments(["own"]), kits_ab: PART1 }, version: { ...version([["moment-shot-0-1", "own"]]), job_id: "p1", kits: [OURS_YELLOW, THEIRS_RED] } },
      { job_id: "p2", own_kit_index: 0 as const, file: moments(["own"]), version: { ...version([["moment-shot-0-1", "own"]]), job_id: "p2" } },
      { job_id: "p3", own_kit_index: 0 as const, file: moments(["opponent"]), version: { ...version([["moment-shot-0-1", "own"]]), job_id: "p3" } },
      { job_id: "p4", own_kit_index: 0 as const, file: moments(["own"]), version: null },
    ];
    // p1: its labels say index 0 and it used 0. p2: should be 1, used 0. p3: should be 1, used 1. p4: no version yet.
    expect(staleParts(parts)).toEqual(["p2", "p4"]);
  });

  it("lists a version saved before the keepers decided the attacking direction (spec 1410), not one saved since", () => {
    const part = (job_id: string, saved_at: string) => ({ job_id, own_kit_index: 0 as const, file: moments(["own"]), version: { ...version([["moment-shot-0-1", "own"]]), job_id, saved_at } });
    expect(staleParts([part("before", "2026-12-22T07:17:41.644688+00:00"), part("since", "2026-12-23T07:00:00+00:00")])).toEqual(["before"]);
  });
});
