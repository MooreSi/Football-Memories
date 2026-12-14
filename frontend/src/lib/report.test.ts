import { expect, it } from "vitest";
import type { HudlMatch } from "../api/hudl";
import { matchReport, seasonReport } from "./report";
import { matchGoals } from "./goals";

const t = (id: string, category: string, time_s: number, duration_s = 0) => ({ id, category, time_s, duration_s });
const a: HudlMatch = { id: "a", title: "261101 U11 v Derby County", age_group: "U11", capture_key: "a", moments: [
  t("1", "ASTON VILLA POSSESSION", 0, 60), t("2", "OPPOSITION POSSESSION", 60, 20), t("3", "ASTON VILLA GOAL", 10), t("4", "ASTON VILLA GOAL", 30),
  t("5", "OPPOSITION GOAL", 70), t("6", "ASTON VILLA CHANCE", 9), t("7", "PAT EXAMPLE", 8, 5),
] };
const b: HudlMatch = { id: "b", title: "261108 U11 v Stoke City", age_group: "U11", capture_key: "b", moments: [t("8", "PRESSING", 1)] };

// Owner request 2026-12-08: the match report draws the key stats and the radar, not text
// rows, and has no selected player.
it("puts the score, the key match stats and the radar on a match report, with no selected player", () => {
  const r = matchReport(a, "Aston Villa", {});
  expect(r).toMatchObject({ title: "Aston Villa v Derby County", subtitle: "1 November 2026", headline: "2 - 1", possession: { ours: 75, theirs: 25 } });
  expect(r.stats).toEqual([
    { label: "Possession", ours: 75, theirs: 25, unit: "%" }, { label: "Goals", ours: 2, theirs: 1 }, { label: "Chances", ours: 1, theirs: 0 },
  ]);
  expect(r.radar?.map((x) => x.name)).toEqual(["Possession", "Chance", "Goal"]);
  expect(r.lines).toEqual([]);
  expect(r.player).toBeNull();
});

it("leaves the score out of a match report when it is unknown", () => {
  expect(matchReport(b, "Aston Villa", {}).headline).toBeNull();
});

it("adds up a season, counting only scored matches as results", () => {
  const r = seasonReport([a, b], "U11 · 2026-27", "Aston Villa", {}, "Pat Example");
  expect(r.headline).toBe("W1 D0 L0");
  expect(r.lines).toEqual([
    { label: "Matches", value: "2" }, { label: "Goals", value: "2 - 1" }, { label: "Opponents", value: "2" }, { label: "Most played", value: "Derby County (1)" },
  ]);
  expect(r.player?.lines[0]).toEqual({ label: "Games played", value: "1" });
});

// Owner request 2026-11-15: the season report shows games played, won, drawn and lost.
it("counts a season's games played, won, drawn and lost, and those without a score", () => {
  const draw: HudlMatch = { id: "d", source: "veo", title: "261115 U11 v Leek Town", age_group: "U11", capture_key: "d", score: { ours: 1, theirs: 1 }, moments: [] };
  const loss: HudlMatch = { id: "l", source: "veo", title: "261122 U11 v Crewe", age_group: "U11", capture_key: "l", score: { ours: 0, theirs: 3 }, moments: [] };
  expect(seasonReport([a, b, draw, loss], "U11", "Aston Villa", {}, null).record).toEqual({ played: 4, won: 1, drawn: 1, lost: 1, unscored: 1 });
  expect(matchReport(a, "Aston Villa", {}).record).toBeNull();
});

// Owner request 2026-11-15: the season report lists the games won and lost.
it("lists a season's games won, drawn and lost, newest first, with the scores", () => {
  const win: HudlMatch = { id: "w", source: "veo", title: "261129 U11 v Leek Town", age_group: "U11", capture_key: "w", score: { ours: 3, theirs: 0 }, moments: [] };
  const loss: HudlMatch = { id: "l", source: "veo", title: "261122 U11 v Crewe", age_group: "U11", capture_key: "l", score: { ours: 0, theirs: 3 }, moments: [] };
  expect(seasonReport([a, b, win, loss], "U11", "Aston Villa", {}, null).results).toEqual({
    won: ["Leek Town 3-0", "Derby County 2-1"], drawn: [], lost: ["Crewe Alexandra 0-3"],
  });
  expect(matchReport(a, "Aston Villa", {}).results).toBeNull();
});

// Owner request 2026-11-15: a Veo match report carries Veo's team stats, penalties included.
it("puts Veo's team stats on a Veo match report, shots on goal and penalties included", () => {
  const veo: HudlMatch = { id: "v", source: "veo", title: "261115 RJ vs Northgate", age_group: "U11", capture_key: "v", score: { ours: 1, theirs: 4 }, moments: [] };
  const rows = [{ label: "Goals", own: 1, opponent: 4 }, { label: "Attempts", own: 10, opponent: 28 }, { label: "Corners", own: 5, opponent: 8 }, { label: "Fouls", own: 6, opponent: 3 }];
  const r = matchReport(veo, "Riverside Juniors", {}, rows);
  expect(r.stats).toEqual([
    { label: "Goals", ours: 1, theirs: 4 }, { label: "Shots on goal", ours: 10, theirs: 28 }, { label: "Corners", ours: 5, theirs: 8 },
    { label: "Fouls", ours: 6, theirs: 3 }, { label: "Penalties", ours: 0, theirs: 0 },
  ]);
  expect(r.radar?.map((x) => x.name)).toEqual(["Goals", "Shots on goal", "Corners"]);
});

// Spec 270 (owner requests 2026-11-16): confirmed scorers and keepers, season top three.
// Owner request 2026-11-17: who scored is on the match report, a likely scorer marked as such.
// Owner request 2026-12-08: goalkeeping for the team, whoever was in goal.
it("adds the scorers and the team's goalkeeping to a match report, a likely scorer marked", () => {
  const confirmed = matchGoals(a, "Aston Villa", { scorers: { "3": "Pat Example", "4": "Pat Example" }, added: [], removed: [],
    keepers: [{ name: "Chris Hands", saves: 2 }], beaten: {} });
  const r = matchReport(a, "Aston Villa", {}, undefined, confirmed);
  expect(r.lines).toEqual([{ label: "Scorers", value: "Pat Example 2" }]);
  expect(r.keeping).toEqual({ lines: [
    { label: "Shots saved", value: "2" }, { label: "Goals conceded", value: "1" }, { label: "Shots faced", value: "3" }, { label: "Save %", value: "67%" },
  ], note: "All keepers in this match together · saved keepers" });
  const c = { ...b, moments: [t("g", "ASTON VILLA GOAL", 100, 25), t("p", "Ali Test", 110, 15)] };
  expect(matchReport(c, "Aston Villa", {}, undefined, matchGoals(c, "Aston Villa")).lines).toContainEqual({ label: "Scorers", value: "Ali Test (likely)" });
});

it("adds two keepers' saves together and says when saves are not recorded", () => {
  const two = matchGoals(a, "Aston Villa", { scorers: {}, added: [], removed: [], keepers: [{ name: "Chris Hands", saves: 2 }, { name: "Pat Example", saves: 1 }],
    beaten: { "5": "Pat Example" } });
  expect(matchReport(a, "Aston Villa", {}, undefined, two).keeping?.lines).toEqual([
    { label: "Shots saved", value: "3" }, { label: "Goals conceded", value: "1" }, { label: "Shots faced", value: "4" }, { label: "Save %", value: "75%" },
  ]);
  const veo: HudlMatch = { id: "v", source: "veo", title: "261115 RJ vs Northgate", age_group: "U11", capture_key: "v", score: { ours: 0, theirs: 1 }, moments: [],
    team_data: { stats: {}, events: [{ type: "GOAL", side: "opponent", time_s: 50, period: 1 }] } } as HudlMatch;
  expect(matchReport(veo, "RJ", {}, undefined, matchGoals(veo, "RJ")).keeping).toEqual({ lines: [
    { label: "Shots saved", value: "—" }, { label: "Goals conceded", value: "1" }, { label: "Shots faced", value: "—" }, { label: "Save %", value: "—" },
  ], note: "All keepers in this match together · saves not recorded" });
});

// Owner request 2026-11-17: top scorers use the likely scorer until one is confirmed.
it("lists a season's top three scorers, saying how many are likely and how many have none", () => {
  const goals = {
    a: matchGoals(a, "Aston Villa", { scorers: { "3": "Pat Example" }, added: [], removed: [], keepers: [], beaten: {} }),
    b: matchGoals(b, "Aston Villa", { scorers: { x: "Ali Test", y: "Pat Example", z: "Zed Other", w: "Bo Demo" },
      added: ["x", "y", "z", "w"].map((id) => ({ id, side: "ours" as const })), removed: [], keepers: [], beaten: {} }),
  };
  const r = seasonReport([a, b], "U11", "Aston Villa", {}, null, goals);
  expect(r.scorers).toEqual({ lines: [
    { label: "1. Pat Example", value: "2 goals" }, { label: "2. Ali Test", value: "1 goal" }, { label: "3. Bo Demo", value: "1 goal" },
  ], note: "1 goal with no scorer" });
  expect(seasonReport([a, b], "U11", "Aston Villa", {}, null).scorers).toBeNull();
  expect(seasonReport([b], "U11", "Aston Villa", {}, null, { b: matchGoals(b, "Aston Villa") }).scorers).toBeNull();
});

it("counts a likely scorer in the season's top scorers and says it is not yet confirmed", () => {
  const goals = { a: matchGoals(a, "Aston Villa", { scorers: { "3": "Pat Example" }, added: [], removed: [], keepers: [], beaten: {} }),
    b: matchGoals({ ...b, moments: [t("g", "ASTON VILLA GOAL", 100, 25), t("p", "Ali Test", 110, 15)] }, "Aston Villa") };
  const r = seasonReport([a, { ...b, moments: [t("g", "ASTON VILLA GOAL", 100, 25), t("p", "Ali Test", 110, 15)] }], "U11", "Aston Villa", {}, null, goals);
  expect(r.scorers?.lines).toEqual([{ label: "1. Ali Test", value: "1 goal" }, { label: "2. Pat Example", value: "1 goal" }]);
  expect(r.scorers?.note).toBe("1 goal by a likely scorer, not yet confirmed · 1 goal with no scorer");
});

// Owner request 2026-11-17: "Plays alongside" is not relevant on the season report.
it("leaves plays alongside off the season report's player lines", () => {
  const withMate = { ...a, moments: [...a.moments!, t("9", "JO TESTER", 8, 5)] };
  const r = seasonReport([withMate], "U11", "Aston Villa", {}, "Pat Example");
  expect(r.player?.lines.map((l) => l.label)).toEqual(["Games played", "Goals scored", "Penalties scored", "Passes", "Shots on target", "Chances", "Crosses", "Defensive 1v1s", "Attacking 1v1s", "Fouls", "Regains"]);
});

// Spec 290: how games went, from matches whose every goal has a time and adds up to the score.
it("adds scored first, clean sheets and how many matches they come from to a season with goals", () => {
  const r = seasonReport([a, b], "U11", "Aston Villa", {}, null, { a: matchGoals(a, "Aston Villa"), b: matchGoals(b, "Aston Villa") });
  expect(r.lines.slice(-3)).toEqual([
    { label: "Scored first", value: "1 (won 1, drew 0, lost 0)" }, { label: "Clean sheets", value: "0" }, { label: "Goal times known", value: "1 of 2 matches" },
  ]);
  expect(r.lines.slice(0, -3)).toEqual(seasonReport([a, b], "U11", "Aston Villa", {}, null).lines);
});

it("replaces player involvement rows with corrected goalkeeper performance in season reports", () => {
  const goals = matchGoals(a, "Aston Villa", { scorers: {}, added: [], removed: [], keepers: [{ name: "Pat Example", saves: 3 }], beaten: {} });
  const season = seasonReport([a, { ...a, id: "second" }], "2026/27", "Aston Villa", {}, "Pat Example", { a: goals, second: goals }, "GK");
  expect(season.player?.lines).toContainEqual({ label: "Shots saved", value: "6" });
  expect(season.player?.lines).toContainEqual({ label: "Goals conceded", value: "2" });
  expect(season.player?.lines).toContainEqual({ label: "Games played", value: "2" });
});

it("shows the selected outfield role even when keeper inference names the player", () => {
  const report = seasonReport([a], "U11", "Aston Villa", {}, "Pat Example", { a: matchGoals(a, "Aston Villa") }, "Forward");
  expect(report.player?.lines.some(l => l.label === "Goals scored")).toBe(true);
  expect(report.player?.lines.some(l => l.label === "Shots saved")).toBe(false);
  expect(report.player?.note).toContain("Sources");
});

// Owner request 2026-12-08: where the game was played, on the match report as on the match page.
it("puts where the game was played on a Hudl match report, and nowhere without third entries", () => {
  const played: HudlMatch = { ...a, moments: [...a.moments!,
    t("e1", "ASTON VILLA ATTACKING THIRD ENTRY", 100), t("e2", "OPPOSITION MIDFIELD THIRD ENTRY", 130),
    t("e3", "OPPOSITION ATTACKING THIRD ENTRY", 140), t("e4", "ASTON VILLA MIDFIELD THIRD ENTRY", 150)] };
  expect(matchReport(played, "Aston Villa", {}).territory).toMatchObject({ oursPct: 20, middlePct: 20, theirsPct: 60 });
  // Owner request 2026-12-08: and on the radar, where Corner was.
  expect(matchReport(played, "Aston Villa", {}).radar?.find((x) => x.name === "Territory")).toEqual({ name: "Territory", ours: 60, theirs: 20, unit: "%" });
  expect(matchReport(a, "Aston Villa", {}).territory).toBeNull();
  expect(seasonReport([played], "U11", "Aston Villa", {}, null).territory).toBeUndefined();
});

// Owner, 14 Dec 2026: a match the app analysed (a Trial match) has the same radar and key stats on
// its report as its Match Profile, which reads the app's analytics as Hudl metrics.
it("gives a match the app analysed the profile's Hudl metrics, not the Veo-style rows", () => {
  const trial: HudlMatch = { ...a, id: "analysed-2f6e", source: "veo" };
  const rows = [{ label: "Goals", own: 2, opponent: 10 }, { label: "Attempts", own: 11, opponent: 28 }, { label: "Corners", own: 8, opponent: 13 }];
  const r = matchReport(trial, "Aston Villa", {}, rows);
  expect(r.radar?.map((x) => x.name)).toEqual(matchReport(a, "Aston Villa", {}).radar?.map((x) => x.name));
  expect(r.stats).toEqual(matchReport(a, "Aston Villa", {}).stats);
});
