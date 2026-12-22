import { describe, expect, it } from "vitest";
import { appAnalytics, appHudlMoments, estimatesOnTarget, listedMoments, withEstimatedOnTarget, type AppTag } from "./appMatch";
import { appMatchStats } from "./appMatchStats";
import { summaryCells } from "./matchSummary";
import { teamProfile } from "./matchProfile";
import { hudlRadar } from "./radarAxes";
import { hudlTeamStats } from "./hudlTeamStats";
import { trustedMoment, withoutReaderAttempts } from "../components/videoLab/matchMoments";
import type { AnalyticsTag } from "../components/videoLab/analyticsTags";
import type { LibraryVersion } from "../components/analysed/libraryVersion";

/* Spec 1420 (owner, 22 December 2026): the Match Profile gave Warwick 10 chances and none on target in
 * a match they won 5-0. Chances come from the model's shots, and on target is estimated. Synthetic. */

type Row = [id: string, type: AnalyticsTag["type"], team: "own" | "opponent", time_s: number];
const window = { job_id: "a".repeat(32), offset_s: 0, duration_s: 600, own_kit_index: 0 as const };
const version = (rows: Row[]): LibraryVersion => ({ source_sha256: "f".repeat(64), review_revision: 1,
  tags: rows.map(([id, type, team, t]) => ({ id, type, team, time_s: t, end_s: t, track_id: null, evidence: "" })) });
const read = (rows: Row[]) => appAnalytics([{ window, version: version(rows), file: null }], null);
const row = (rows: Row[], label: string) => hudlTeamStats(appHudlMoments(read(rows), [], "Us"), "Us").find(r => r.label === label);

describe("chances are the model's shots where it read the match", () => {
  const rows: Row[] = [["moment-shot-0", "shot", "own", 50], ["moment-shot-1", "shot", "own", 90], ["moment-shot-2", "shot", "opponent", 200],
    ["chance-3", "chance", "opponent", 300], ["on_target-4", "on_target", "opponent", 301], ["entry-5", "penalty_area_entry", "own", 45]];

  it("counts shots as chances and leaves out the pitch reader's fast balls towards goal", () => {
    expect(row(rows, "Chances")).toMatchObject({ own: 2, opponent: 1 });
    expect(read(rows).map(t => t.type)).toEqual(["penalty_area_entry", "shot", "shot", "shot"]);
  });

  it("keeps the reader's chances where the model did not read the part (a Hudl run)", () => {
    const reader: Row[] = [["c", "chance", "own", 50], ["o", "on_target", "own", 51], ["d", "chance", "opponent", 80], ["e", "on_target", "opponent", 81]];
    expect(row(reader, "Chances")).toMatchObject({ own: 1, opponent: 1 });
    expect(row(reader, "On target")).toMatchObject({ own: 1, opponent: 1 });
  });

  it("does the same to the Lab's own list", () => {
    const tag = (id: string, type: AnalyticsTag["type"]): AnalyticsTag => ({ id, type, team: "own", time_s: 1, end_s: 1, track_id: null, evidence: "" });
    expect(withoutReaderAttempts([tag("moment-shot-0", "shot"), tag("x", "chance"), tag("y", "on_target"), tag("z", "pass")]).map(t => t.id)).toEqual(["moment-shot-0", "z"]);
    const reader = [tag("x", "chance"), tag("y", "on_target")];
    expect(withoutReaderAttempts(reader)).toEqual(reader);
  });
});

describe("on target is estimated from what followed each shot", () => {
  const tag = (type: AppTag["type"], team: "own" | "opponent", time_s: number): AppTag => ({ id: `${type}-${team}-${time_s}`, type, team, time_s, end_s: time_s, job_id: "j", run_time_s: time_s, evidence: "" });
  const onTarget = (tags: AppTag[], team = "own") => withEstimatedOnTarget(tags).filter(t => t.type === "on_target" && t.team === team);

  it("every goal is on target, its own shot not counted twice", () => {
    expect(onTarget([tag("shot", "own", 99), tag("goal", "own", 100), tag("shot", "own", 299), tag("goal", "own", 300)])).toHaveLength(2);
  });

  it("adds the share of other shots that Hudl's matches put on target, by the next restart", () => {
    // 10 shots followed by a goal kick: 14% on target. 10 followed by nothing: about half.
    const wide = Array.from({ length: 10 }, (_, i) => [tag("shot", "own", i * 100), tag("goal_kick", "opponent", i * 100 + 12)]).flat();
    expect(onTarget(wide)).toHaveLength(1);
    const open = Array.from({ length: 10 }, (_, i) => tag("shot", "own", i * 100));
    expect(onTarget(open)).toHaveLength(5);
    expect(onTarget([...open, tag("shot", "opponent", 5000)], "opponent")).toHaveLength(1);
  });

  it("a goal kick more than half a minute later says nothing about the shot", () => {
    const late = Array.from({ length: 10 }, (_, i) => [tag("shot", "own", i * 100), tag("goal_kick", "opponent", i * 100 + 40)]).flat();
    expect(onTarget(late)).toHaveLength(5);
  });

  it("is never listed as a moment, names itself an estimate and gives no saves", () => {
    const rows: Row[] = [["moment-shot-0", "shot", "own", 50], ["moment-shot-1", "shot", "own", 150], ["moment-goal-2", "goal", "own", 400]];
    const moments = appHudlMoments(read(rows), [], "Us");
    expect(moments.filter(m => m.category === "Us ON TARGET")).toHaveLength(2);
    expect(listedMoments(moments).some(m => m.category === "Us ON TARGET")).toBe(false);
    expect(estimatesOnTarget(moments)).toBe(true);
    expect(appMatchStats(moments, "Us", undefined, 600)).toMatchObject({ saves: { ours: null, theirs: null } });
    const both = appHudlMoments(read([...rows, ["moment-shot-3", "shot", "opponent", 500], ["moment-goal-4", "goal", "opponent", 501]]), [], "Us");
    const stats = hudlTeamStats(both, "Us");
    expect(stats.find(r => r.label.startsWith("On target"))).toEqual({ label: "On target (estimate)", own: 2, opponent: 1 });
    expect(hudlRadar(teamProfile(both, "Us").axes).map(a => a.name)).toContain("On target (estimate)");
    expect(summaryCells(stats)).toContainEqual({ label: "On target (estimate)", value: "2–1" });
    expect(estimatesOnTarget(appHudlMoments(read([["o", "on_target", "own", 51]]), [], "Us"))).toBe(false);
  });
});

it("a goal the worker already judged by its next restart counts at any score", () => {
  expect(trustedMoment({ type: "GOAL", score: 0.45, rule: "next restart" })).toBe(true);
  expect(trustedMoment({ type: "GOAL", score: 0.45, rule: null })).toBe(false);
  expect(trustedMoment({ type: "FOUL", score: 0.45, rule: "next restart" })).toBe(false);
});

it("draws a goal once on the attempts chart: its own shot is not a second attempt", () => {
  const rows: Row[] = [["moment-shot-0", "shot", "own", 50], ["moment-shot-1", "shot", "own", 399], ["moment-goal-2", "goal", "own", 400], ["moment-shot-3", "shot", "opponent", 398]];
  const { events } = appMatchStats(appHudlMoments(read(rows), [], "Us"), "Us", undefined, 600);
  expect(events.map(e => [e.side, e.kind, e.time_s])).toEqual([["ours", "attempt", 50], ["theirs", "attempt", 398], ["ours", "goal", 400]]);
});
