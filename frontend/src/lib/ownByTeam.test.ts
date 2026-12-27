import { expect, it } from "vitest";
import type { TrialMatch } from "../api/analysedMatches";
import { finalScore, ownByTeam, teamOfMatch } from "./ownByTeam";
import { OWN_KEYS, type OwnLine } from "./namedPlayer";

// Spec 1840: the player's own numbers split by the team they played for. Made-up clubs.
type More = { team?: string; veo?: [number, number]; app?: [number, number] };
const score = (s?: [number, number]) => (s ? { ours: s[0], theirs: s[1] } : null);
const match = (id: string, title: string, { team, veo, app }: More = {}) =>
  ({ id: `analysed-${id}`, title, team: team ?? null, score: score(app), record: { id, veo_match_id: `veo-${id}`, match: { score: score(veo) } } }) as unknown as TrialMatch;
const line = (goals: number, passes: number): OwnLine => ({ players: ["8"], seconds: 600, counts: Object.fromEntries(OWN_KEYS.map(k => [k, k === "goals" ? goals : k === "passes" ? passes : 0])) as OwnLine["counts"] });

it("names the team from the title, in full where it is the player's or a known short form", () => {
  expect(teamOfMatch(match("a", "261108 RJ vs Ash"), ["Riverside Juniors"])).toBe("Riverside Juniors");
  expect(teamOfMatch(match("a", "261220 NL vs Ash", { team: "NL" }), [])).toBe("Norton Lindsey");
  // Veo's own team field is sometimes wrong: the title decides.
  expect(teamOfMatch(match("a", "261108 Hill Town vs Ash", { team: "Riverside Juniors" }), ["Riverside Juniors", "Hill Town"])).toBe("Hill Town");
});
it("takes the corrected score, then Veo's, then the app's count, and says when the app counted another", () => {
  const m = match("a", "261108 RJ vs Ash", { veo: [5, 0], app: [4, 0] });
  expect(finalScore(m, undefined)).toEqual({ ours: 5, theirs: 0, app: { ours: 4, theirs: 0 } });
  expect(finalScore(m, { "veo-a": { ours: 6, theirs: 1 } })).toMatchObject({ ours: 6, theirs: 1 });
  expect(finalScore(m, { "analysed-a": { ours: 7, theirs: 1 } })).toMatchObject({ ours: 7, theirs: 1 });
  expect(finalScore(match("b", "x", { veo: [4, 0], app: [4, 0] }), undefined)).toEqual({ ours: 4, theirs: 0, app: null });
  expect(finalScore(match("b", "x", { app: [2, 1] }), undefined)).toEqual({ ours: 2, theirs: 1, app: null, counted: true });
  expect(finalScore(match("b", "x"), undefined)).toBeNull();
});
it("splits the matches by team in the player's order, each with its totals and record", () => {
  const rows = [{ match: match("a", "261108 RJ vs Ash", { veo: [5, 0] }), line: line(1, 10) }, { match: match("b", "261101 Hill Town vs Elm", { veo: [1, 1] }), line: line(0, 4) }, { match: match("c", "261025 RJ vs Oak", { veo: [0, 2] }), line: line(2, 6) }];
  const teams = ownByTeam(rows, ["Hill Town", "Riverside Juniors"], undefined);
  expect(teams.map(t => [t.club, t.rows.map(r => r.opponent), t.totals.goals, t.totals.passes, t.won, t.drawn, t.lost])).toEqual([
    ["Hill Town", ["Elm"], 0, 4, 0, 1, 0], ["Riverside Juniors", ["Ash", "Oak"], 3, 16, 1, 0, 1]]);
});
