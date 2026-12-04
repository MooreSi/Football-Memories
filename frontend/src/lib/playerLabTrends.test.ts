import { expect, it } from "vitest";
import type { HudlMatch } from "../api/hudl";
import { EMPTY_BOOK, labRows } from "./playerLab";
import { LAB_METRICS } from "./playerLab";
import { bestRow, labRole, lowerIsBetter, mainSquad, recentSummary, roleMetrics, sharedComparison, teammatesBySharedMatches, trendGood } from "./playerLabTrends";

// Owner request 2026-11-27: "fix Performance Over Time, Recent Five Matches, Compare on
// fair terms". Made-up names.
const sam = "Sam Example", ali = "Ali Demo";
const tag = (id: string, category: string, time_s: number, actions?: string[]) => ({ id, category, time_s, duration_s: 10, ...(actions ? { actions } : {}) });
const match = (id: string, day: number, age: string, moments: ReturnType<typeof tag>[]): HudlMatch =>
  ({ id, title: `2611${String(day).padStart(2, "0")} ${age} v Rovers`, age_group: age, capture_key: id, moments });

it("picks the squad the player appears in most that season, not the first alphabetically", () => {
  const rows = labRows([
    match("a", 1, "U10", [tag("s", sam, 10)]),
    match("b", 2, "U11", [tag("s", sam, 10)]), match("c", 3, "U11", [tag("s", sam, 10)]),
  ], sam, null, null, EMPTY_BOOK);
  expect(mainSquad(rows, rows[0].season)).toBe("U11");
  expect(mainSquad([], "2026/27")).toBe("");
});

it("summarises a selection too short for the ten-match comparison", () => {
  const undated: HudlMatch = { id: "u", title: "U11 v Rovers", age_group: "U11", capture_key: "u", moments: Array.from({ length: 9 }, (_, i) => tag(`u${i}`, sam, 10 + i * 20, ["passes"])) };
  const rows = labRows([undated, ...[1, 2, 3].map(d => match(`m${d}`, d, "U11", Array.from({ length: d }, (_, i) => tag(`p${i}`, sam, 10 + i * 20, ["passes"]))))], sam, null, null, EMPTY_BOOK);
  expect(rows).toHaveLength(4); // the undated match is a row, but not part of the dated summary
  expect(recentSummary(rows, "passes", false)).toEqual({ latest: 3, average: 2, best: 3, matches: 3 });
  expect(recentSummary(rows, "assists", false)).toBeNull();
});

const shared = [1, 2, 3].map(d => match(`m${d}`, d, "U11", [tag("s", sam, 10, ["passes", "passes"].slice(0, 1)), tag("s2", sam, 30, d > 1 ? ["passes"] : undefined), tag("a", ali, 60, ["passes"])]));

it("compares teammates per shared match when no lab minutes are confirmed, never on team-tag overlap", () => {
  const own = labRows(shared, sam, null, null, EMPTY_BOOK), other = labRows(shared, ali, null, null, EMPTY_BOOK);
  expect(sharedComparison(own, other, "passes")).toEqual({ ours: 5 / 3, theirs: 1, matches: 3, basis: "match", percent: false });
  // Both players' tags overlap the same team tackle: involvement for both, attribution for neither.
  const tackles = shared.map(m => ({ ...m, moments: [...m.moments!, tag("s3", sam, 58), tag("t", "ASTON VILLA TACKLE", 62)] }));
  const [samT, aliT] = [sam, ali].map(n => labRows(tackles, n, null, "Aston Villa", EMPTY_BOOK));
  expect(samT[0].stats.tackles).toMatchObject({ value: 1, source: "overlap" });
  expect(aliT[0].stats.tackles).toMatchObject({ value: 1, source: "overlap" });
  expect(sharedComparison(samT, aliT, "tackles")).toBeNull();
  expect(sharedComparison(own.slice(0, 2), other, "passes")).toBeNull();
});

it("lists teammates by shared appearances, most first, leaving the player out", () => {
  const lib = [...shared, match("x", 9, "U11", [tag("s", sam, 10), tag("z", "Zed Other", 40)])];
  expect(teammatesBySharedMatches(labRows(lib, sam, null, null, EMPTY_BOOK), [sam, ali, "Zed Other", "Nobody Here"], sam))
    .toEqual([{ name: ali, shared: 3 }, { name: "Zed Other", shared: 1 }]);
});

// Owner request 2026-11-27: "if i select an outfield player the stats need to reflect this".
// One estimated keeper match out of many made the whole lab show saves and goals conceded.
const tagged = (n: number, saves: number[]) => labRows(Array.from({ length: n }, (_, i) => match(`r${i}`, i + 1, "U11", [tag("s", sam, 10, ["passes"])])),
  sam, null, null, { ...EMPTY_BOOK, records: saves.map(i => ({ match: `r${i}`, player: sam, position: "", minutes: null, counts: { saves: 2 }, note: "" })) });

it("treats a player with only an occasional keeper record as outfield", () => {
  expect(labRole(tagged(10, [3]), null)).toBe("outfield");
  expect(labRole(tagged(10, []), null)).toBe("outfield");
});

it("treats a player in goal for at least half the selection as a keeper", () => {
  expect(labRole(tagged(10, [0, 1, 2, 3, 4]), null)).toBe("keeper");
});

it("follows a set position over the records", () => {
  expect(labRole(tagged(10, []), "Goalkeeper")).toBe("keeper");
  expect(labRole(tagged(10, [0, 1, 2, 3, 4, 5]), "Centre back")).toBe("outfield");
});

it("offers outfield players no keeper metrics, and keepers their own first", () => {
  const outfield = roleMetrics("outfield").map(m => m.key);
  for (const k of ["saves", "conceded", "faced", "savePercentage", "cleanSheets", "penaltiesSaved"]) expect(outfield).not.toContain(k);
  expect(outfield).toContain("goals");
  expect(roleMetrics("keeper").slice(0, 4).map(m => m.key)).toEqual(["saves", "conceded", "faced", "savePercentage"]);
  expect(roleMetrics("keeper")).toHaveLength(LAB_METRICS.length);
});

// Owner request 2026-12-04: goals conceded is better when lower. The personal best showed a
// keeper's heaviest defeat and the last-five trend went green when they conceded more.
const conceding = (goals: number[]) => labRows(goals.map((_, i) => match(`k${i}`, i + 1, "U11", [tag("s", sam, 10)])), sam, null, null,
  { ...EMPTY_BOOK, records: goals.map((conceded, i) => ({ match: `k${i}`, player: sam, position: "Goalkeeper", minutes: null, counts: { saves: 2, conceded }, note: "" })) });

// Owner, 2026-12-04: "make possession lost and offsides lower is better too".
it("marks goals conceded, fouls conceded, possession lost and offsides as better when lower, and nothing else", () => {
  expect(LAB_METRICS.filter(m => lowerIsBetter(m.key)).map(m => m.key).sort()).toEqual(["conceded", "foulsConceded", "offsides", "possessionLost"]);
  expect(trendGood("offsides", 1)).toBe(false);
  expect(trendGood("possessionLost", -1)).toBe(true);
});

it("takes the fewest goals conceded as the best, a clean sheet included", () => {
  const rows = conceding([3, 0, 1]);
  expect(recentSummary(rows, "conceded", false)?.best).toBe(0);
  expect(bestRow(rows, "conceded")?.match.id).toBe("k1");
  expect(recentSummary(rows, "saves", false)?.best).toBe(2);
});

it("still takes the highest positive count as the best for other metrics", () => {
  const rows = labRows([1, 3, 2].map(d => match(`m${d}`, d, "U11", Array.from({ length: d }, (_, i) => tag(`p${i}`, sam, 10 + i * 20, ["passes"])))), sam, null, null, EMPTY_BOOK);
  expect(bestRow(rows, "passes")?.match.id).toBe("m3");
  expect(bestRow(rows, "assists")).toBeNull();
  expect(bestRow(conceding([0, 0]), "goals")).toBeNull();
});

it("calls a trend good only when it moves the right way for the metric", () => {
  expect(trendGood("conceded", 1)).toBe(false);
  expect(trendGood("conceded", -1)).toBe(true);
  expect(trendGood("passes", 1)).toBe(true);
  expect(trendGood("passes", -1)).toBe(false);
});
