import { expect, it } from "vitest";
import type { VeoMatch } from "../api/veo";
import { inSeason, seasonsOf, seriesOf, teamForm, veoTeamOf, veoTeamsOf } from "./veoPlayer";

// Spec 1840: a player with more than one team, and never the team of a club nobody chose. Made-up clubs.
const m = (id: string, title: string, score?: [number, number], season: string | null = "2026/27"): VeoMatch =>
  ({ id, source: "veo", title, age_group: "U11", ...(season ? { season_label: season } : {}), available: true, ...(score ? { score: { ours: score[0], theirs: score[1] } } : {}) }) as VeoMatch;
// The account's most filmed club is an old one: five matches of Old Town two seasons ago.
const old = Array.from({ length: 5 }, (_, i) => m(`o${i}`, `25010${i + 1} Old Town vs Club ${i}`, [0, 3], "2024/25"));
const now = [m("a", "261108 RJ vs Northgate", [4, 0]), m("b", "261101 RJ vs Ash", [1, 2]), m("c", "261025 RJ vs Elm"), m("d", "261018 Hill Town vs Oak", [2, 2]), m("e", "250920 Hill Town vs Fir", [3, 1], "2025/26")];
const veo = [...old, ...now];

it("reads each of the player's teams, in the order they were given", () => {
  const teams = veoTeamsOf(veo, ["Hill Town", "Riverside Juniors"], null, undefined);
  expect(teams.map(t => [t.club, t.played, t.won, t.drawn, t.lost, t.goalsFor, t.goalsAgainst])).toEqual([["Hill Town", 2, 1, 1, 0, 5, 3], ["Riverside Juniors", 3, 1, 0, 1, 5, 2]]);
});
it("shows a chosen team Veo has no match of as empty, never as another club", () => {
  expect(veoTeamsOf(veo, ["Elsewhere Rovers"], null, undefined)).toMatchObject([{ club: "Elsewhere Rovers", played: 0, games: [] }]);
  expect(veoTeamsOf(veo, ["Hill Town", "Elsewhere Rovers"], "Old Town", undefined).map(t => [t.club, t.played])).toEqual([["Hill Town", 2], ["Elsewhere Rovers", 0]]);
});
it("counts a team given twice once", () => {
  expect(veoTeamsOf(veo, ["Hill Town", "hill town"], null, undefined)).toHaveLength(1);
});
it("guesses the club filmed most this season, not the one filmed most years ago", () => {
  expect(veoTeamOf(veo, null, null, undefined).club).toBe("RJ");
  // Negative control: with only the old matches there, that club is the answer.
  expect(veoTeamOf(old, null, null, undefined).club).toBe("Old Town");
});
it("lists the seasons newest first and counts one of them", () => {
  const [hill] = veoTeamsOf(veo, ["Hill Town"], null, undefined);
  expect(seasonsOf([hill])).toEqual(["2026/27", "2025/26"]);
  expect(inSeason(hill, "2025/26")).toMatchObject({ club: "Hill Town", played: 1, won: 1, drawn: 0, goalsFor: 3, goalsAgainst: 1 });
  expect(inSeason(hill, null)).toMatchObject({ played: 2 });
});
it("takes the season from the date where Veo gives none", () => {
  const undated = [m("x", "260630 RJ vs A", undefined, null), m("y", "260701 RJ vs B", undefined, null), m("z", "270101 RJ vs C", undefined, null)];
  expect(veoTeamOf(undated, "Riverside Juniors", null, undefined).games.map(g => g.season)).toEqual(["2026/27", "2026/27", "2025/26"]);
});
it("puts two teams' matches in one dated series with an id each", () => {
  const series = seriesOf(veoTeamsOf(veo, ["Hill Town", "Riverside Juniors"], null, undefined));
  expect(series.map(s => s.match_date)).toEqual(["2025-09-20", "2026-10-18", "2026-10-25", "2026-11-01", "2026-11-08"]);
  expect(new Set(series.map(s => s.match_id)).size).toBe(5);
});
it("reads a team's form from its results", () => {
  const [rj] = veoTeamsOf(veo, ["Riverside Juniors"], null, undefined);
  expect(teamForm(rj)).toMatchObject({ last: [{ word: "Lost" }, { word: "Won" }], cleanSheets: 1, goalsAGame: 2.5, biggestWin: { opponent: "Northgate" } });
  expect(teamForm({ ...rj, games: [] })).toBeNull();
});
