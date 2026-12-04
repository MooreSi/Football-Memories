import { expect, it } from "vitest";
import type { HudlMatch } from "../api/hudl";
import { EMPTY_BOOK, labRows } from "./playerLab";
import { roleMetrics } from "./playerLabTrends";
import { defaultGroup, groupsFor, roleRows, roleSplit } from "./playerLabLayout";

// Owner request 2026-12-04: a new admin-only Player Lab layout with metrics grouped for
// keepers and outfield players. Made-up names.
const sam = "Sam Example";
const match = (id: string, day: number): HudlMatch => ({ id, title: `2611${String(day).padStart(2, "0")} U11 v Rovers`, age_group: "U11", capture_key: id, moments: [{ id: `${id}s`, category: sam, time_s: 10, duration_s: 10, actions: ["passes"] }] });

it("puts every outfield metric in exactly one outfield group, and no keeper metric", () => {
  const keys = groupsFor("outfield").flatMap(g => g.metrics);
  expect(new Set(keys).size).toBe(keys.length);
  expect([...keys].sort()).toEqual(roleMetrics("outfield").map(m => m.key).sort());
  expect(groupsFor("outfield").map(g => g.label)).toEqual(["Attacking", "Possession", "Defending"]);
});

it("gives keepers goalkeeping first and leaves out attacking and dribbling numbers", () => {
  const groups = groupsFor("keeper");
  expect(groups.map(g => g.label)).toEqual(["Goalkeeping", "On the ball"]);
  expect(groups[0].metrics).toEqual(["saves", "savePercentage", "conceded", "faced", "cleanSheets", "penaltiesSaved"]);
  const keys = groups.flatMap(g => g.metrics);
  for (const k of ["conversion", "shotAccuracy", "dribbleSuccess", "attacking1v1", "crosses"]) expect(keys).not.toContain(k);
  expect(keys).toContain("passes");
});

it("opens on the group that fits the position", () => {
  expect(defaultGroup("keeper", "Goalkeeper")).toBe("goalkeeping");
  expect(defaultGroup("outfield", "Centre back")).toBe("defending");
  expect(defaultGroup("outfield", "CB")).toBe("defending");
  expect(defaultGroup("outfield", "Left back")).toBe("defending");
  expect(defaultGroup("outfield", "Central midfield")).toBe("possession");
  expect(defaultGroup("outfield", "CM")).toBe("possession");
  expect(defaultGroup("outfield", "Striker")).toBe("attacking");
  expect(defaultGroup("outfield", null)).toBe("attacking");
});

it("splits a player's matches into games in goal and outfield games", () => {
  const rows = labRows([1, 2, 3, 4, 5].map(d => match(`m${d}`, d)), sam, null, null,
    { ...EMPTY_BOOK, records: [{ match: "m1", player: sam, position: "", minutes: null, counts: { saves: 3, conceded: 1 }, note: "" }, { match: "m2", player: sam, position: "GK", minutes: null, counts: {}, note: "" }] });
  expect(roleSplit(rows)).toEqual({ keeper: 2, outfield: 3 });
  expect(roleRows(rows, "keeper").map(r => r.match.id).sort()).toEqual(["m1", "m2"]);
  expect(roleRows(rows, "outfield").map(r => r.match.id).sort()).toEqual(["m3", "m4", "m5"]);
});

it("keeps every match when the player never played the chosen role", () => {
  const rows = labRows([match("a", 1), match("b", 2)], sam, null, null, EMPTY_BOOK);
  expect(roleRows(rows, "keeper")).toHaveLength(2);
});
