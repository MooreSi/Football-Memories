import { describe, expect, it } from "vitest";
import { libraryVersion } from "./libraryVersion";
import { windowKits } from "../videoLab/kits";
import type { AnalyticsTag } from "../videoLab/analyticsTags";

/* App spec 1280 (revision 2): what a published window keeps for the library, and the kits a
 * published window starts from. */

const tag = (over: Partial<AnalyticsTag>): AnalyticsTag => ({ id: "x", type: "pass", team: "own", time_s: 1, end_s: 2, track_id: 4, evidence: "near the ball", ...over });

describe("a window's library version (libraryVersion)", () => {
  it("keeps the moments and turns possession spells into each team's seconds on the ball", () => {
    const v = libraryVersion([
      tag({ id: "p1", type: "possession", team: "own", time_s: 0, end_s: 30 }),
      tag({ id: "p2", type: "possession", team: "opponent", time_s: 30, end_s: 40 }),
      tag({ id: "c1", type: "corner", team: "opponent", time_s: 12.34567, end_s: 12.34567 }),
    ], "a".repeat(64), 7);
    expect(v.tags.map(t => [t.id, t.type, t.team, t.time_s])).toEqual([["c1", "corner", "opponent", 12.346]]);
    expect(v.possession).toEqual({ own: 30, opponent: 10 });
    expect(v).toMatchObject({ source_sha256: "a".repeat(64), review_revision: 7 });
  });

  it("fits what the server accepts: ids of safe characters, short evidence, distances in range", () => {
    const v = libraryVersion([tag({ id: "pass/7 at 3s", evidence: "e".repeat(400), metres: 900, end_s: 0.5, time_s: 1 })], "b".repeat(64), 0);
    const t = v.tags[0];
    expect(t.id).toMatch(/^[A-Za-z0-9_.:-]{1,96}$/);
    expect(t.evidence.length).toBe(300);
    expect(t.metres).toBe(500);
    expect(t.end_s).toBe(1);
    expect(v.possession).toBeUndefined();
  });

  it("leaves out a moment placed before the run starts (a rule that looks back from the first seconds)", () => {
    const v = libraryVersion([tag({ id: "early", type: "shot", time_s: -0.367, end_s: -0.367 }), tag({ id: "ok", time_s: 0, end_s: 0 })], "c".repeat(64), 0);
    expect(v.tags.map(t => t.id)).toEqual(["ok"]);
  });
});

describe("the kits a published window starts from (windowKits)", () => {
  const reading = (a: number, b: number, l = 150) => ({ track_id: 1, time_s: 0, team_id: null, role: "unknown", colour_lab: [l, a, b] });
  const yellow = [139.7, 177.1], red = [188.7, 149.2];
  const rows = [...Array(6)].flatMap(() => [reading(140, 177), reading(189, 149), reading(128, 128)]);

  it("makes our kit the one the record says, from the players' own readings", () => {
    const kits = windowKits(rows, [yellow, red], 1);
    expect(kits.map(k => [k.team, k.role, k.lab.slice(1)])).toEqual([["opponent", "player", [140, 177]], ["own", "player", [189, 149]]]);
    expect(windowKits(rows, [yellow, red], 0).map(k => k.team)).toEqual(["own", "opponent"]);
  });

  it("gives nothing when the record does not know our kit or the run has no kit colours", () => {
    expect(windowKits(rows, [yellow, red], null)).toEqual([]);
    expect(windowKits(rows, null, 0)).toEqual([]);
    expect(windowKits([reading(189, 149)], [yellow, red], 0)).toEqual([]);
  });
});
