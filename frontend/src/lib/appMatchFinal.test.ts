import { describe, expect, it } from "vitest";
import { appAnalytics, appHudlMoments, listedMoments, matchAtVideo, segmentAtVideo, shiftOf, videoAtMatch, type MatchTimeline } from "./appMatch";
import type { MatchMoments } from "../components/videoLab/matchMoments";
import type { LibraryVersion } from "../components/analysed/libraryVersion";
import { teamProfile } from "./matchProfile";
import { possession } from "./insights";
import { matchRestarts } from "../components/videoLab/goalRestart";
import { matchSetPieces } from "../components/videoLab/setPieceRestart";
import type { JoinedGoal } from "../components/videoLab/oneGoal";

/* App spec 1280 (revision 2): the library's final version of a whole match analysed by the app. */

const timeline: MatchTimeline = { segments: [
  { job_id: "a", match_from: 568, match_to: 1162, run_from: 0, video_from: 0 },
  { job_id: "b", match_from: 1162, match_to: 2122, run_from: 6, video_from: 594 },
  { job_id: "c", match_from: 2389, match_to: 3000, run_from: 0, video_from: 1554 },
] };

describe("one continuous video (timeline)", () => {
  it("finds the run behind each moment of the video and its shift", () => {
    expect(segmentAtVideo(timeline, 10)?.job_id).toBe("a");
    expect(segmentAtVideo(timeline, 594)?.job_id).toBe("b");
    expect(segmentAtVideo(timeline, 1600)?.job_id).toBe("c");
    // Run time 6 of run b is video time 594: run time 0 is at 588.
    expect(shiftOf(timeline.segments[1])).toBe(588);
  });

  it("maps match time to video time and back, the half-time gap left out", () => {
    expect(videoAtMatch(timeline, 600)).toBe(32);
    expect(videoAtMatch(timeline, 1200)).toBe(632);
    expect(matchAtVideo(timeline, 632)).toBe(1200);
    // In the gap between the halves the video goes on to the second half's kick-off.
    expect(videoAtMatch(timeline, 2200)).toBe(1554);
    expect(matchAtVideo(timeline, 1554)).toBe(2389);
    expect(videoAtMatch(timeline, 4000)).toBeNull();
    expect(videoAtMatch(timeline, 100)).toBe(0);
  });
});

const file = (moments: [string, "own" | "opponent", number][]): MatchMoments => ({
  version: 1, label_origin: "analytics_model", model_sha256: null, kits_ab: [[150, 160], [157, 79]], own_ref_ab: null,
  moments: moments.map(([type, side, time_s]) => ({ type, side, time_s, source_time_s: time_s, score: 0.9, rule: null, label_origin: "analytics_model", confirmed: false })),
});
const version = (tags: [string, "own" | "opponent" | null, number, number?][]): LibraryVersion => ({
  source_sha256: "f".repeat(64), review_revision: 3,
  tags: tags.map(([type, team, t, end], i) => ({ id: `t${i}`, type: type as never, team, time_s: t, end_s: end ?? t, track_id: null, evidence: "Lab" })),
  possession: { own: 100, opponent: 300 },
});
const w = (job_id: string, offset_s: number, duration_s: number, own_kit_index: 0 | 1 | null = 0) => ({ job_id, offset_s, duration_s, own_kit_index });

describe("every app analytic of the match (appAnalytics)", () => {
  it("takes each window's library version (the Lab's analytics with its teams) in match time", () => {
    const got = appAnalytics([
      { window: w("a", 100, 600, 1), version: version([["pass", "own", 10, 12], ["goal", "opponent", 50]]), file: file([["GOAL", "own", 50]]) },
    ], null);
    expect(got.map(t => [t.type, t.team, t.time_s, t.end_s, t.job_id, t.run_time_s])).toEqual([
      ["pass", "own", 110, 112, "a", 10], ["goal", "opponent", 150, 150, "a", 50],
    ]);
  });

  it("falls back to the window's match moments, sides by the record, where no library version was saved", () => {
    const got = appAnalytics([
      { window: w("a", 100, 600, 1), version: null, file: file([["CORNER KICK", "own", 10], ["DANCE", "own", 20]]) },
    ], null);
    expect(got.map(t => [t.type, t.team, t.time_s])).toEqual([["corner", "opponent", 110]]);
  });

  it("counts overlaps once and nothing before kick-off", () => {
    const got = appAnalytics([
      { window: w("a", 0, 600), version: version([["pass", "own", 50], ["pass", "own", 590], ["throw", "own", 596]]), file: null },
      { window: w("b", 588, 600), version: version([["pass", "own", 2], ["throw", "own", 8]]), file: null },
    ], 60);
    expect(got.map(t => [t.time_s, t.job_id])).toEqual([[590, "a"], [596, "b"]]);
  });
});

describe("the Hudl-style match profile from the app's analytics (appHudlMoments)", () => {
  it("names each tag as a Hudl code of our club or OPP, with each team's time on the ball", () => {
    const tags = appAnalytics([{ window: w("a", 0, 600), version: version([["chance", "own", 10], ["on_target", "opponent", 20], ["penalty_area_entry", "own", 30], ["pass", null, 40]]), file: null }], null);
    const moments = appHudlMoments(tags, [{ window: w("a", 0, 600), version: version([]) }], "Racing Club Warwick");
    expect(moments.map(m => m.category)).toEqual(expect.arrayContaining(["Racing Club Warwick CHANCE", "OPP ON TARGET", "Racing Club Warwick PENALTY AREA ENTRY"]));
    expect(moments.some(m => m.category.endsWith(" PASS"))).toBe(false);
    const profile = teamProfile(moments, "Racing Club Warwick");
    expect(profile.axes.find(a => a.name === "Chance")).toMatchObject({ ours: 1, theirs: 0 });
    expect(profile.axes.find(a => a.name === "On target")).toMatchObject({ ours: 0, theirs: 1 });
    expect(possession(moments, "Racing Club Warwick")).toMatchObject({ oursPct: 25 });
    // The time on the ball feeds the profile only: lists and counts show the analytics themselves.
    expect(listedMoments(moments).map(m => m.id)).toEqual(tags.filter(t => t.team).map(t => t.id));
  });
});

describe("the whole match from its parts, checked against Veo (14 Dec 2026)", () => {
  it("keeps a moment only the later part saw in an overlap (Easington: the goal at 49:27 was lost)", () => {
    const got = appAnalytics([
      { window: w("a", 0, 600), version: version([["corner", "own", 591]]), file: null },
      { window: w("b", 588, 600), version: version([["goal", "opponent", 0.3], ["corner", "own", 3.4]]), file: null },
    ], null);
    // The goal at 588.3 is on part a's side of the cut (594) but part a has no goal near it: kept.
    // The corner both parts saw is counted once, from the part that owns that side of the cut.
    expect(got.map(t => [t.type, t.time_s, t.job_id])).toEqual([["goal", 588.3, "b"], ["corner", 591, "a"]]);
  });

  it("counts a goal once when each part puts it on its own side of the cut (Sutton United, 30 Dec 2026: 4-2 for a 3-2)", () => {
    const got = appAnalytics([
      { window: w("a", 555, 600), version: version([["goal", "own", 593.65]]), file: null },
      { window: w("b", 1143, 600), version: version([["goal", "own", 6.01]]), file: null },
    ], null);
    // The cut is at 1149: part a has the goal at 1148.65, part b at 1149.01.
    expect(got.map(t => [t.type, t.time_s, t.job_id])).toEqual([["goal", 1148.65, "a"]]);
  });

  it("counts it once when the two parts do not agree whose it was, wherever the cut falls (spec 2280)", () => {
    for (const cutAt of [-7, -3, -0.2, 0.2, 3, 7]) {
      const t = 594 - cutAt, joined: JoinedGoal[] = [];
      const got = appAnalytics([
        { window: w("a", 0, 600), version: version([["goal", "own", t]].filter(([, , at]) => (at as number) < 600) as never), file: null },
        { window: w("b", 588, 600), version: version([["goal", "opponent", t + 0.7 - 588]].filter(([, , at]) => (at as number) >= 0) as never), file: null },
      ], null, null, null, null, j => joined.push(j));
      expect(got.filter(g => g.type === "goal"), `goal ${cutAt} s before the cut`).toHaveLength(1);
      expect(joined.length).toBe(t < 600 && t + 0.7 >= 588 ? 1 : 0);
    }
  });

  it("counts a shot or a restart once when the parts do not agree whose it was", () => {
    const got = appAnalytics([
      { window: w("a", 0, 600), version: version([["shot", "own", 593.8], ["kick_off", "own", 596]]), file: null },
      { window: w("b", 588, 600), version: version([["shot", "opponent", 6.2], ["kick_off", "opponent", 8.1]]), file: null },
    ], null);
    expect(got.map(t => [t.type, t.job_id])).toEqual([["shot", "a"], ["kick_off", "b"]]);
  });

  it("keeps two moments either side of the cut that are not one: both parts saw both, or the teams differ, or they are far apart", () => {
    const join = (a: Parameters<typeof version>[0], b: Parameters<typeof version>[0]) => appAnalytics([
      { window: w("a", 0, 600), version: version(a), file: null }, { window: w("b", 588, 600), version: version(b), file: null }], null).map(t => [t.team, t.time_s]);
    expect(join([["pass", "own", 593.5], ["pass", "own", 594.6]], [["pass", "own", 5.5], ["pass", "own", 6.6]])).toEqual([["own", 593.5], ["own", 594.6]]);
    expect(join([["pass", "own", 593.8]], [["pass", "opponent", 6.3]])).toEqual([["own", 593.8], ["opponent", 594.3]]);
    expect(join([["shot", "own", 591]], [["shot", "own", 8]])).toEqual([["own", 591], ["own", 596]]);
  });

  it("counts every goal as a shot on target in the match's figures, not as a listed moment (Easington: 10 goals, 1 on target)", () => {
    const tags = appAnalytics([{ window: w("a", 0, 600), version: version([["goal", "own", 50], ["on_target", "opponent", 196], ["goal", "opponent", 200]]), file: null }], null);
    const moments = appHudlMoments(tags, [], "Racing Club Warwick");
    // The opponent's goal already has its effort on target just before it; ours gets one.
    expect(teamProfile(moments, "Racing Club Warwick").axes.find(a => a.name === "On target")).toMatchObject({ ours: 1, theirs: 1 });
    expect(listedMoments(moments).filter(m => m.category.endsWith("ON TARGET"))).toHaveLength(1);
  });

  it("counts each team's time on the ball once where parts overlap", () => {
    const parts = [
      { window: w("a", 0, 600), version: { ...version([]), possession: { own: 120, opponent: 480 } } },
      { window: w("b", 588, 600), version: { ...version([]), possession: { own: 300, opponent: 300 } } },
    ];
    const moments = appHudlMoments([], parts, "Racing Club Warwick");
    const total = (side: string) => moments.filter(m => m.category.startsWith(side) && m.category.endsWith("POSSESSION")).reduce((n, m) => n + m.duration_s, 0);
    // Part a keeps 594 of its 600 s, part b 594 of its 600 s.
    expect(total("Racing Club Warwick")).toBeCloseTo(120 * 594 / 600 + 300 * 594 / 600, 6);
    expect(total("OPP")).toBeCloseTo(480 * 594 / 600 + 300 * 594 / 600, 6);
  });
});

it("leaves the model's unsure goals out where a part has no library version (Cropredy, 14 Dec 2026)", () => {
  const unsure = file([["GOAL", "own", 10], ["GOAL", "opponent", 200]]);
  unsure.moments[1].score = 0.47;
  const got = appAnalytics([{ window: w("a", 0, 600, 0), version: null, file: unsure }], null);
  expect(got.map(t => [t.type, t.team, t.time_s])).toEqual([["goal", "own", 10]]);
});

describe("after a goal the next call is the kick-off, in the library too (rule 90)", () => {
  // Cropredy, 14 Dec 2026, part 1 (offset 1329 s): Veo's second goal at 29:34 and its kick-off at 29:59.
  // The part's saved library version still had passes and an entry between them (saved by a Lab tab
  // opened before the after-goal rule was released), and the library listed them.
  const club = { goals: [{ time_s: 1774.84, team: "own" as const }], kickOffs: [{ time_s: 1799.131, team: "opponent" as const }] };
  const part = version([["shot", "own", 444.7], ["goal", "own", 445.7], ["pass", "opponent", 454.8, 455.6], ["midfield_third_entry", "opponent", 456.2],
    ["pass", "opponent", 461.8, 463.8], ["midfield_third_entry", "own", 468.6], ["kick_off", "opponent", 470.3], ["pass", "opponent", 473.6, 475]]);

  it("drops what a saved part called between the club's goal and kick-off", () => {
    const got = appAnalytics([{ window: w("a", 1329, 600), version: part, file: null }], null, club);
    expect(got.map(t => [t.type, t.team, t.time_s])).toEqual([
      ["shot", "own", 1773.7], ["goal", "own", 1774.7], ["kick_off", "opponent", 1799.3], ["pass", "opponent", 1802.6],
    ]);
  });

  it("lists the kick-off before a pass that starts at the same moment (Easington 23:37, the kick-off pass)", () => {
    const v = version([["goal", "own", 445.7], ["pass", "opponent", 470.131, 472]]);
    v.tags[1].id = "1416.988-pass"; // the real pass's id sorted before the added kick-off's
    const got = appAnalytics([{ window: w("a", 1329, 600), version: v, file: null }], null, club);
    expect(got.map(t => t.type)).toEqual(["goal", "kick_off", "pass"]);
  });

  it("calls the club's kick-off where the part has none, in that part's run time", () => {
    const noKick = { ...part, tags: part.tags.filter(t => t.type !== "kick_off") };
    const got = appAnalytics([{ window: w("a", 1329, 600), version: noKick, file: null }], null, club);
    const kick = got.find(t => t.type === "kick_off");
    expect(kick && [kick.team, kick.time_s, kick.job_id, kick.run_time_s]).toEqual(["opponent", 1799.131, "a", 470.131]);
    expect(got.filter(t => t.time_s > 1774.7 && t.time_s < 1799.131)).toEqual([]);
  });
});

describe("from the ball going out to the throw-in, only the throw (library, rule 90)", () => {
  // Cropredy, 14 Dec 2026, part 2 (offset 1917 s): Veo's out-of-play at 33:26.0 and throw-in at 33:33.7;
  // the saved part had an entry at 33:32.4 and a pass at 33:32.6.
  const throwIns = { outs: [2006], throws: [{ time_s: 2013.7, team: "own" as const }], restarts: [] };
  it("drops the part's calls while the ball is out", () => {
    const v = version([["ball_out_of_play", "opponent", 89], ["midfield_third_entry", "own", 95.4], ["pass", "own", 95.6, 96], ["throw", "own", 96.7], ["pass", "own", 98, 99]]);
    const got = appAnalytics([{ window: w("b", 1917, 600), version: v, file: null }], null, null, throwIns);
    expect(got.map(t => [t.type, t.time_s])).toEqual([["ball_out_of_play", 2006], ["throw", 2013.7], ["pass", 2015]]);
  });

  it("calls the club's throw where the part has none, in that part's run time", () => {
    const v = version([["corner", "own", 90], ["pass", "own", 98, 99]]);
    const got = appAnalytics([{ window: w("b", 1917, 600), version: v, file: null }], null, null, throwIns);
    expect(got.map(t => [t.type, t.team, t.time_s, t.job_id, t.run_time_s])).toEqual([["throw", "own", 2013.7, "b", 96.7], ["pass", "own", 2015, "b", 98]]);
  });
});

describe("from the ball going out to a goal kick or corner, only the restart (library, rule 90)", () => {
  // Easington, 15 Dec 2026, a part from 3000 s: Veo's out-of-play at 54:08.7 and corner at 54:21.7; the
  // saved part had an entry, a pass and a chance while the ball was out, and no corner.
  const setPieces = {
    goal_kick: { outs: [3248.7], takes: [], restarts: [3261.7] },
    corner: { outs: [3248.7], takes: [{ time_s: 3261.7, team: "opponent" as const }], restarts: [] },
  };
  it("drops the part's calls while the ball is out and calls the club's corner in that part's run time", () => {
    const v = version([["defensive_third_entry", "opponent", 249.9], ["pass", "opponent", 250.5, 251], ["chance", "opponent", 252.6], ["pass", "opponent", 263, 264]]);
    const got = appAnalytics([{ window: w("c", 3000, 600), version: v, file: null }], null, null, null, setPieces);
    expect(got.map(t => [t.type, t.team, t.time_s, t.job_id, t.run_time_s])).toEqual([["corner", "opponent", 3261.7, "c", 261.7], ["pass", "opponent", 3263, "c", 263]]);
  });
});

describe("a goal is only a goal when the next restart is a kick-off (library, rule 90)", () => {
  // Norton Lindsey v Studley, 20 Dec 2026. Part 2 ends five seconds after its false goal at 41:58, so only
  // the whole match shows the goal kick after it; part 3 saw neither Studley's goal nor NL's kick-off.
  const events = [{ type: "KICK OFF", side: "opponent", time_s: 2506.8 }, { type: "GOAL KICK", side: "opponent", time_s: 2546.8 },
    { type: "GOAL", side: "opponent", time_s: 2572.9 }, { type: "KICK OFF", side: "own", time_s: 2631.4 }];
  const windows = [{ window: w("b", 1923, 600), version: version([["kick_off", "opponent", 584], ["shot", "opponent", 594.6], ["goal", "opponent", 595.3]]), file: null },
    { window: w("c", 2511, 600), version: version([["goal_kick", "opponent", 35.8], ["pass", "own", 140, 141]]), file: null }];
  it("drops the part's false goal and adds the one it missed, in its part's run time", () => {
    const got = appAnalytics(windows, null, matchRestarts(events), null, matchSetPieces(events));
    expect(got.filter(t => t.type === "goal").map(t => [t.team, t.time_s, t.job_id, t.run_time_s])).toEqual([["opponent", 2572.9, "c", 61.9]]);
    expect(got.some(t => t.type === "shot")).toBe(true);
  });
});
