import { describe, expect, it } from "vitest";
import { appHudlMoments, type AppTag } from "./appMatch";
import { matchGoals, type GoalsEntry } from "./goals";
import { keepingOf, seasonKeeping, withKeepingRows } from "./keeping";
import { matchGoalLines } from "./goals";
import { summarizeFootballRecords, footballRecordData } from "./playerRecords";
import { teamSplit, type VeoTeamEvent } from "./veoTeamSplit";

/* Spec 1450 (owner, 22 December 2026): shots saved and shots faced for both teams of a Veo match. Synthetic. */

const e = (type: string, side: "own" | "opponent" | null, time_s: number): VeoTeamEvent => ({ type, side, time_s, period: 1 });
/** Eight of their shots that stayed in play (.75 each), one of ours that went straight out for a goal kick, a goal each. */
const EVENTS = [
  ...Array.from({ length: 8 }, (_, i) => e("SHOT", "opponent", 100 + i * 100)),
  e("SHOT", "own", 1300), e("OUT OF PLAY", "own", 1301), e("GOAL KICK", "opponent", 1310),
  e("SHOT", "own", 1500), e("GOAL", "own", 1501), e("SHOT", "opponent", 1800), e("GOAL", "opponent", 1801),
];
const veo = (events: VeoTeamEvent[] = EVENTS) => ({ id: "v", source: "veo", moments: [], team_data: { stats: {}, events } });
const named = (keepers: GoalsEntry["keepers"]): GoalsEntry => ({ scorers: {}, added: [], removed: [], keepers, beaten: {} });

describe("a Veo match's goalkeeping", () => {
  it("gives both teams saves, shots faced and save rate, called an estimate", () => {
    expect(keepingOf(matchGoals(veo(), null))).toEqual({ estimated: true,
      ours: { saves: 6, conceded: 1, faced: 7, pct: 86 }, theirs: { saves: 0, conceded: 1, faced: 1, pct: 0 } });
  });

  it("knows no saves where Veo logged no shots", () => {
    expect(keepingOf(matchGoals(veo([e("GOAL", "opponent", 5)]), null))).toEqual({ estimated: false,
      ours: { saves: null, conceded: 1, faced: null, pct: null }, theirs: { saves: null, conceded: 0, faced: null, pct: null } });
  });

  it("knows no saves for a side with a goal Veo logged no shot for: its shots are not all there", () => {
    const k = keepingOf(matchGoals(veo([...EVENTS, e("GOAL", "opponent", 3000)]), null));
    expect([k.ours.saves, k.theirs.saves]).toEqual([null, 0]);
  });

  it("gives the one keeper the owner named the estimate, and the owner's own count wins", () => {
    expect(matchGoals(veo(), null, named([{ name: "Sam Gloves", saves: null }])).keepers)
      .toEqual([{ name: "Sam Gloves", saves: 6, conceded: 1, confirmed: true, estimated: true }]);
    const typed = matchGoals(veo(), null, named([{ name: "Sam Gloves", saves: 9 }]));
    expect(typed.keepers).toEqual([{ name: "Sam Gloves", saves: 9, conceded: 1, confirmed: true }]);
    expect(keepingOf(typed).ours).toEqual({ saves: 9, conceded: 1, faced: 10, pct: 90 });
    expect(keepingOf(typed).theirs.saves).toBe(0);
  });

  it("does not split the estimate between two keepers, but the team still has it", () => {
    const two = matchGoals(veo(), null, named([{ name: "Sam Gloves", saves: null }, { name: "Jo Palms", saves: 2 }]));
    expect(two.keepers.filter(k => k.name).map(k => k.saves)).toEqual([null, 2]);
    expect(keepingOf(two).ours.saves).toBe(6);
  });

  it("says so where the estimate reaches a report line or a player's record", () => {
    const one = matchGoals(veo(), null, named([{ name: "Sam Gloves", saves: null }]));
    expect(matchGoalLines(one)).toContainEqual({ label: "Keeper", value: "Sam Gloves: about 6 saves, 1 conceded" });
    const cards = summarizeFootballRecords(footballRecordData([veo()], "Sam Gloves", null, {}, { v: one }), "Sam Gloves", true).cards;
    expect(cards.find(c => c.label === "Shots faced")).toMatchObject({ value: 7, note: "Saves + conceded · 1 match · includes estimates" });
  });
});

it("puts on target and saves with Veo's own team stats, on target being goals plus the other keeper's saves", () => {
  const rows = withKeepingRows(teamSplit(veo().team_data), keepingOf(matchGoals(veo(), null)));
  expect(rows.map(r => r.label).slice(0, 4)).toEqual(["Goals", "Attempts", "On target (estimate)", "Saves (estimate)"]);
  expect(rows.slice(2, 4)).toEqual([{ label: "On target (estimate)", own: 1, opponent: 7 }, { label: "Saves (estimate)", own: 6, opponent: 0 }]);
  const none = teamSplit(veo([e("GOAL", "opponent", 5)]).team_data);
  expect(withKeepingRows(none, keepingOf(matchGoals(veo([e("GOAL", "opponent", 5)]), null)))).toEqual(none);
});

it("an analysed match's saves are the shots its on-target estimate counts, less the goals", () => {
  const tag = (type: AppTag["type"], team: "own" | "opponent", time_s: number): AppTag => ({ id: `${type}-${team}-${time_s}`, type, team, time_s, end_s: time_s, job_id: "j", run_time_s: time_s, evidence: "" });
  const tags = [...Array.from({ length: 10 }, (_, i) => tag("shot", "opponent", 100 + i * 100)), tag("shot", "opponent", 1800), tag("goal", "opponent", 1801), tag("shot", "own", 2000)];
  const moments = appHudlMoments(tags, [], "Us");
  const goals = matchGoals({ moments, team_data: { stats: {}, events: [e("GOAL", "opponent", 1801)] } }, "Us");
  const onTarget = moments.filter(m => m.category === "OPP ON TARGET").length;
  expect(keepingOf(goals)).toMatchObject({ estimated: true, ours: { saves: onTarget - 1, conceded: 1, faced: onTarget } });
});

it("a Hudl match counts both keepers from its on-target tags, not an estimate", () => {
  const m = (id: string, category: string, time_s: number) => ({ id, category, time_s, duration_s: 15 });
  const hudl = { source: "hudl", moments: [m("a", "OPPOSITION ON TARGET", 100), m("b", "OPPOSITION ON TARGET", 300), m("c", "ASTON VILLA ON TARGET", 500), m("g", "ASTON VILLA GOAL", 495)] };
  expect(keepingOf(matchGoals(hudl, "Aston Villa"))).toEqual({ estimated: false,
    ours: { saves: 2, conceded: 0, faced: 2, pct: 100 }, theirs: { saves: 0, conceded: 1, faced: 1, pct: 0 } });
});

it("adds a season up over the matches whose saves are known", () => {
  const season = seasonKeeping([matchGoals(veo(), null), matchGoals(veo([e("GOAL", "opponent", 5)]), null)]);
  expect(season).toEqual({ matches: 1, of: 2, estimated: true, ours: { saves: 6, conceded: 1, faced: 7, pct: 86 }, theirs: { saves: 0, conceded: 1, faced: 1, pct: 0 } });
  expect(seasonKeeping([matchGoals(veo([]), null)])).toBeNull();
});
