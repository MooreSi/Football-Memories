import { expect, it } from "vitest";
import type { VeoMatch } from "../api/veo";
import { veoClubChoices, veoTeamOf } from "./veoPlayer";

// Spec 1670: a player typed in by hand on a Veo library gets the club's Veo matches, as the
// team's and never as the player's own. Made-up clubs, in the shapes Veo titles take.
const m = (id: string, title: string, more: Partial<VeoMatch> = {}): VeoMatch =>
  ({ id, source: "veo", title, age_group: "U11", season_label: "2026/27", available: true, ...more });
const goal = (id: string) => ({ id, category: "GOAL", time_s: 60, duration_s: 20 });

const veo = [
  m("a", "261108 RJ vs Northgate CB", { score: { ours: 4, theirs: 2 }, moments: [goal("a1"), goal("a2")], poster_url: "/p/a" }),
  m("b", "261025 RJ vs Town"),
  m("c", "261101 Riverside Juniors vs Northgate", { score: { ours: 1, theirs: 1 }, moments: [goal("c1")] }),
  m("d", "261102 Hill Town vs Eagles", { score: { ours: 0, theirs: 3 } }),
  m("e", "261103 Hill Town vs Ash", { score: { ours: 0, theirs: 5 } }),
  m("f", "Untitled recording 2026-09-14_04-29-21", { team: "Riverside Juniors" }),
];

it("reads the club's record, goals and games from its Veo fixtures, newest first", () => {
  const team = veoTeamOf(veo, "Riverside Juniors", null, undefined);
  expect(team.club).toBe("Riverside Juniors");
  expect(team.games.map((g) => g.id)).toEqual(["a", "c", "b"]);
  expect(team).toMatchObject({ played: 3, scored: 2, won: 1, drawn: 1, lost: 0, goalsFor: 5, goalsAgainst: 3, moments: 3 });
  expect(team.games[0]).toMatchObject({ opponent: "Northgate CB", date: "2026-11-08", season: "2026/27", score: { ours: 4, theirs: 2 }, moments: 2, poster: "/p/a", href: "/veo/a" });
  // A match with no score is played, not a result; a recording that is not a fixture is no game.
  expect(team.games[2]).toMatchObject({ id: "b", score: null });
  expect(team.games.some((g) => g.id === "f")).toBe(false);
});

it("leaves another club's matches out", () => {
  const team = veoTeamOf(veo, "Riverside Juniors", null, undefined);
  expect(team.games.some((g) => g.id === "d" || g.id === "e")).toBe(false);
  // Negative control: the same matches are counted when the player is that club's.
  const other = veoTeamOf(veo, "Hill Town", null, undefined);
  expect(other).toMatchObject({ club: "Hill Town", played: 2, lost: 2, goalsFor: 0, goalsAgainst: 8 });
});

it("uses the Veo team when Plays for is empty or not a club the library films, then the club filmed most", () => {
  expect(veoTeamOf(veo, null, "Hill Town", undefined).club).toBe("Hill Town");
  expect(veoTeamOf(veo, "Elsewhere Rovers", "Hill Town", undefined).club).toBe("Hill Town");
  expect(veoTeamOf(veo, null, null, undefined).club).toBe("Riverside Juniors");
  expect(veoTeamOf(veo, "hill town", "Riverside Juniors", undefined).club).toBe("Hill Town");
});

it("reads titles that write the player's club as initials, with no Veo team saved", () => {
  const initials = [m("a", "261108 RJ vs Northgate"), m("b", "261025 RJ vs Town"), m("c", "261101 HT vs Ash")];
  expect(veoTeamOf(initials, "Riverside Juniors", null, undefined)).toMatchObject({ club: "Riverside Juniors", played: 2 });
  // Negative control: without the player's club nothing says what "RJ" is.
  expect(veoTeamOf(initials, null, null, undefined).club).toBe("RJ");
});

it("takes a corrected score over Veo's", () => {
  const team = veoTeamOf(veo, "Riverside Juniors", null, { b: { ours: 2, theirs: 0 }, a: { ours: 0, theirs: 1 } });
  expect(team).toMatchObject({ scored: 3, won: 1, drawn: 1, lost: 1, goalsFor: 3, goalsAgainst: 2 });
});

it("gives the hub a dated series that opens the Veo match", () => {
  const { series } = veoTeamOf(veo, "Riverside Juniors", null, undefined);
  expect(series.map((s) => [s.match_date, s.opponent, s.moments, s.href])).toEqual([
    ["2026-10-25", "Town", 0, "/veo/b"], ["2026-11-01", "Northgate", 1, "/veo/c"], ["2026-11-08", "Northgate CB", 2, "/veo/a"],
  ]);
  expect(new Set(series.map((s) => s.match_id)).size).toBe(3);
  expect(series.every((s) => s.match_id < 0)).toBe(true); // never an imported match's id
});

it("is empty, not wrong, with no Veo matches", () => {
  expect(veoTeamOf(undefined, "Riverside Juniors", "Riverside Juniors", undefined)).toMatchObject({ club: null, games: [], played: 0, series: [] });
  expect(veoTeamOf([], null, null, undefined).club).toBeNull();
});

it("offers the clubs the library films, most filmed first, with the Veo team included", () => {
  expect(veoClubChoices(veo, null)).toEqual(["Riverside Juniors", "Hill Town"]);
  expect(veoClubChoices([], "Hill Town")).toEqual(["Hill Town"]);
  expect(veoClubChoices(undefined, null)).toEqual([]);
});
