import { describe, expect, it } from "vitest";
import type { HudlMatch } from "../api/hudl";
import { EMPTY_ENTRY } from "./goals";
import { playerReel, playerReelMoments, playerReelRows } from "./playerReel";

/** Spec 1310 (owner request 2026-12-15): a reel of one player's moments of one kind from
 *  their last N games. Synthetic tags only. */
const t = (id: string, category: string, time_s: number, duration_s = 10) => ({ id, category, time_s, duration_s });
const match = (id: string, date: string, moments: ReturnType<typeof t>[]): HudlMatch =>
  ({ id, title: `${date} U11 v Rovers ${id} (H)`, age_group: "U11", capture_key: id, moments });

// Newest first: m4 (no Sam), m3, m2, m1. Sam scores in m3 (twice) and m1; tackles in m2.
const library = [
  match("m1", "261001", [t("s1", "Sam Example", 100, 30), t("g1", "ASTON VILLA GOAL", 100, 25)]),
  match("m2", "261008", [t("s2", "Sam Example", 40), t("tk", "ASTON VILLA TACKLE", 42, 0)]),
  match("m3", "261015", [t("s3", "Sam Example", 200, 30), t("g3", "ASTON VILLA GOAL", 200, 25),
    t("s4", "Sam Example", 500, 30), t("g4", "ASTON VILLA GOAL", 500, 25)]),
  match("m4", "261022", [t("a1", "Ali Demo", 10), t("g5", "ASTON VILLA GOAL", 10, 25)]),
];
const entries = { m1: { ...EMPTY_ENTRY, scorers: { g1: "Sam Example" } }, m3: { ...EMPTY_ENTRY, scorers: { g3: "Sam Example", g4: "Sam Example" } } };
const rows = playerReelRows(library, "Sam Example", "Aston Villa", entries);

describe("player reel", () => {
  it("counts only the games the player played, newest first", () => {
    expect(rows.map((r) => r.match.id)).toEqual(["m3", "m2", "m1"]);
  });

  it("offers the moments the player has in those games, with counts", () => {
    const all = playerReelMoments(rows, "Sam Example", 0);
    expect(all.find((m) => m.key === "goals")).toMatchObject({ label: "Goals", count: 3 });
    expect(all.find((m) => m.key === "tackles")).toMatchObject({ count: 1 });
    expect(all.find((m) => m.key === "tagged")).toMatchObject({ count: 4 });
    // Nothing the player has no moment of.
    expect(all.some((m) => m.key === "passes")).toBe(false);
    // In the last game only, two goals and no tackle.
    const last = playerReelMoments(rows, "Sam Example", 1);
    expect(last.find((m) => m.key === "goals")?.count).toBe(2);
    expect(last.some((m) => m.key === "tackles")).toBe(false);
  });

  it("makes a reel of that moment from the last N games, oldest match first", () => {
    const reel = playerReel(rows, "Sam Example", "goals", 3);
    expect(reel.items).toEqual([
      { match_id: "m1", moment_ids: ["g1"] },
      { match_id: "m3", moment_ids: ["g3", "g4"] },
    ]);
    expect(reel).toMatchObject({ moments: 3, games: 3, name: "Sam Example: goals, last 3 games" });
    const two = playerReel(rows, "Sam Example", "goals", 2);
    expect(two.items).toEqual([{ match_id: "m3", moment_ids: ["g3", "g4"] }]);
    expect(two.games).toBe(2);
  });

  it("a reel of every tagged moment uses the player's own tags", () => {
    expect(playerReel(rows, "Sam Example", "tagged", 1).items).toEqual([{ match_id: "m3", moment_ids: ["s3", "s4"] }]);
  });

  it("leaves out a goal the owner added by hand (it has no clip) and says so", () => {
    const added = { ...entries, m2: { ...EMPTY_ENTRY, added: [{ id: "manual", side: "ours" as const }], scorers: { manual: "Sam Example" } } };
    const reel = playerReel(playerReelRows(library, "Sam Example", "Aston Villa", added), "Sam Example", "goals", 0);
    expect(reel.moments).toBe(3);
    expect(reel.unclipped).toBe(1);
    expect(reel.name).toBe("Sam Example: goals, every game");
  });

  it("a keeper's saves are the opposition's shots on target in their spell that were not goals", () => {
    const keeper = [match("k1", "261101", [
      t("shot1", "OPPOSITION ON TARGET", 50, 0), t("shot2", "OPPOSITION ON TARGET", 300, 0),
      t("conceded", "OPPOSITION GOAL", 290, 25), t("ours", "ASTON VILLA ON TARGET", 120, 0),
    ])];
    const named = { k1: { ...EMPTY_ENTRY, keepers: [{ name: "Kit Keeper", saves: null }] } };
    const keeperRows = playerReelRows(keeper, "Kit Keeper", "Aston Villa", named);
    expect(playerReelMoments(keeperRows, "Kit Keeper", 0).find((m) => m.key === "saves")).toMatchObject({ label: "Saves", count: 1 });
    expect(playerReel(keeperRows, "Kit Keeper", "saves", 0).items).toEqual([{ match_id: "k1", moment_ids: ["shot1"] }]);
    // An outfield player in the same match makes no saves.
    expect(playerReel(rows, "Sam Example", "saves", 0).items).toEqual([]);
  });

  it("Veo matches name no players", () => {
    const veo = [{ ...library[0], source: "veo" as const }];
    expect(playerReelRows(veo, "Sam Example", "Aston Villa", entries)).toEqual([]);
  });
});
