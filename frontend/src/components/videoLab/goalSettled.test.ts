import { describe, expect, it } from "vitest";
import type { AnalyticsTag, AnalyticsType } from "./analyticsTags";
import { addMissedGoals, confirmedGoals, settledGoals } from "./goalSettled";
import { matchRestarts } from "./goalRestart";
import type { Team } from "./labTypes";
import { matchSetPieces } from "./setPieceRestart";

const tag = (type: AnalyticsType, team: Team | null, time_s: number, end_s = time_s): AnalyticsTag =>
  ({ id: `${type}-${time_s}`, type, team, time_s, end_s, track_id: null, evidence: "test" });
const at = (tags: AnalyticsTag[]) => tags.map(t => `${t.type}@${t.time_s}:${t.team}`);
const settle = (tags: AnalyticsTag[], events: { type: string; side?: string; time_s: number }[] | null) =>
  at(settledGoals(tags, matchRestarts(events), matchSetPieces(events)));

/* Norton Lindsey v Studley, 20 Dec 2026, match seconds. The app called a Studley goal at 41:58: the shot was
 * saved and the next restart was a goal kick. The goal at 42:53 with a kick-off at 43:51 stands here for a goal of
 * the club's with its kick-off; on the day it was no goal (owner, 27 Dec 2026: see addMissedGoals below). */
const VEO = [
  { type: "GOAL", side: "own", time_s: 2484.1 }, { type: "KICK OFF", side: "opponent", time_s: 2506.8 }, { type: "OUT OF PLAY", side: "own", time_s: 2534 },
  { type: "GOAL KICK", side: "opponent", time_s: 2546.8 }, { type: "GOAL", side: "opponent", time_s: 2572.9 }, { type: "KICK OFF", side: "own", time_s: 2631.4 },
];

describe("settledGoals: a goal is only a goal when the next restart is a kick-off (owner, 25 Dec 2026)", () => {
  it("drops the goal play went on from, and keeps its shot", () => {
    const tags = [tag("goal", "own", 2484.3), tag("kick_off", "opponent", 2507), tag("shot", "opponent", 2517.6), tag("goal", "opponent", 2518.3)];
    expect(settle(tags, VEO)).toEqual(["goal@2484.3:own", "kick_off@2507:opponent", "shot@2517.6:opponent"]);
  });

  it("does the same from the app's own restarts where the club tagged nothing", () => {
    expect(settle([tag("kick_off", "own", 1), tag("goal", "opponent", 100), tag("goal_kick", "own", 128)], null)).toEqual(["kick_off@1:own", "goal_kick@128:own"]);
    expect(settle([tag("goal", "opponent", 100), tag("throw", "own", 110), tag("kick_off", "own", 230)], null)).toEqual(["throw@110:own", "kick_off@230:own"]);
  });

  it("keeps a goal whose kick-off is the next restart, however long it took", () => {
    // Stratford 44:45: the kick-off came 67 s later.
    expect(settle([tag("goal", "own", 100), tag("kick_off", "opponent", 167)], null)).toHaveLength(2);
  });

  /* Owner, 27 December 2026 (decision 042, "Yes"): "the next moment will be a kick-off this is the absolute identification
   * of a real goal". Until then this test kept a goal with a kick-off after it "however the restarts between were read". */
  it("drops a goal when another restart was read before its kick-off", () => {
    expect(settle([tag("goal", "own", 100), tag("goal_kick", "opponent", 110), tag("kick_off", "opponent", 167)], null)).toEqual(["goal_kick@110:opponent", "kick_off@167:opponent"]);
  });

  it("drops it too where the club tagged the kick-off and the app read the restart before it", () => {
    expect(settle([tag("goal", "own", 100), tag("goal_kick", "opponent", 130)], [{ type: "KICK OFF", side: "opponent", time_s: 160 }])).toEqual(["goal_kick@130:opponent"]);
  });

  it("keeps it when the other restart is the one before the goal tagged late, or the kick-off itself read early", () => {
    expect(settle([tag("goal", "own", 100), tag("corner", "own", 102), tag("free_kick", "opponent", 164), tag("kick_off", "opponent", 167)], null)).toHaveLength(4);
  });

  it("does not lend a goal the kick-off of the next one", () => {
    expect(settle([tag("goal", "own", 100), tag("goal_kick", "opponent", 120), tag("goal", "own", 150), tag("kick_off", "opponent", 168)], null))
      .toEqual(["goal_kick@120:opponent", "goal@150:own", "kick_off@168:opponent"]);
  });

  /* Easington, 7 Dec 2026, 19:56: the kick-off after the goal was not read, the next goal came 39 s later with its own
   * kick-off, and a throw-in 95 s on, after both, was taken for the restart of the first. It was a real goal. */
  it("does not judge a goal by a restart that came after the next goal", () => {
    expect(settle([tag("goal", "own", 1196.3), tag("goal", "own", 1235.7), tag("kick_off", "opponent", 1252), tag("throw", "opponent", 1291.3)], null)).toHaveLength(4);
  });

  it("does not take the scorers' own kick-off for the restart", () => {
    expect(settle([tag("goal", "own", 100), tag("corner", "own", 120), tag("kick_off", "own", 160)], null)).toEqual(["corner@120:own", "kick_off@160:own"]);
  });

  it("keeps a goal as the half or the match ends: no restart is seen before the break", () => {
    // Leamington 36:24 (the half ended; the next kick-off came 233 s later) and 59:28 (the match ended).
    expect(settle([tag("goal", "own", 100), tag("kick_off", "own", 333), tag("throw", "opponent", 350), tag("goal", "own", 900)], null)).toHaveLength(4);
  });

  it("judges nothing where no kick-off was read at all", () => {
    expect(settle([tag("goal", "own", 130), tag("corner", "opponent", 200)], null)).toEqual(["goal@130:own", "corner@200:opponent"]);
  });

  it("trusts a goal the club has too", () => {
    expect(settle([tag("goal", "own", 2484.3), tag("goal_kick", "own", 2490), tag("goal", "opponent", 2573.5)], VEO)).toEqual(["goal@2484.3:own", "goal_kick@2490:own", "goal@2573.5:opponent"]);
  });
});

describe("addMissedGoals: the club's goal the app did not see", () => {
  const add = (tags: AnalyticsTag[], events = VEO) => at(addMissedGoals(tags, matchRestarts(events), matchSetPieces(events), t => t));
  it("is added when a kick-off follows it", () => {
    expect(add([tag("goal", "own", 2484.3)])).toEqual(["goal@2484.3:own", "goal@2572.9:opponent"]);
  });
  it("is not added when another restart follows it", () => {
    expect(add([], [{ type: "GOAL", side: "own", time_s: 100 }, { type: "GOAL KICK", side: "opponent", time_s: 130 }])).toEqual([]);
  });
  /* Owner, 27 December 2026, on the same match at 42:53 (20:38 on the match clock): "this is just one of the players
   * kicking the ball into the goal after it had already gone out of play". An earlier session had written that goal
   * into the match record by hand; Veo logged a kick-off 58 s later, and the app had read a Norton Lindsey goal kick
   * between the two. The next restart after a goal is the kick-off, or it was no goal. */
  it("is not added when the app read another restart before the kick-off", () => {
    expect(add([tag("goal", "own", 2484.3), tag("goal_kick", "own", 2617.3), tag("kick_off", "own", 2631)]))
      .toEqual(["goal@2484.3:own", "goal_kick@2617.3:own", "kick_off@2631:own"]);
  });
  it("is not added when the club tagged another restart before the kick-off", () => {
    expect(add([], [{ type: "GOAL", side: "own", time_s: 100 }, { type: "GOAL KICK", side: "opponent", time_s: 130 }, { type: "KICK OFF", side: "opponent", time_s: 150 }])).toEqual([]);
  });
  it("is still added when the other restart is the one before the goal tagged late, the kick-off read early, or play after it", () => {
    expect(add([tag("goal", "own", 2484.3), tag("corner", "opponent", 2574.5), tag("free_kick", "own", 2629.5), tag("throw", "own", 2642.2)]))
      .toEqual(["goal@2484.3:own", "goal@2572.9:opponent", "corner@2574.5:opponent", "free_kick@2629.5:own", "throw@2642.2:own"]);
  });
  it("adds nothing where the app has every goal, or the club tagged nothing", () => {
    const tags = [tag("goal", "own", 2484.3), tag("goal", "opponent", 2573.5)];
    expect(addMissedGoals(tags, matchRestarts(VEO), matchSetPieces(VEO), t => t)).toBe(tags);
    expect(addMissedGoals(tags, null, null, t => t)).toBe(tags);
  });
});

/* Owner, 31 December 2026: "veo is not always accurate and was only originally used for reference ... rely on your own stats".
 * Studley, 20 Dec 2026, 68:06: the app read our shot and their kick-off 27 s later but no goal; it was one on the film. */
describe("confirmedGoals: Veo only confirms what the app read itself (spec 2540)", () => {
  const veo = matchRestarts([{ type: "GOAL", side: "own", time_s: 4086.3 }, { type: "KICK OFF", side: "opponent", time_s: 4113.6 }]);
  const confirm = (tags: AnalyticsTag[]) => at(confirmedGoals(tags, veo, t => t)).filter(t => t.startsWith("goal@"));
  const shot = tag("shot", "own", 4086.3), kick = tag("kick_off", "opponent", 4113.3);
  it("adds the goal when the app read the shot and the kick-off that answers it", () => {
    expect(confirm([shot, kick])).toEqual(["goal@4086.3:own"]);
  });
  it("adds nothing on Veo's word alone: no shot, the other team's shot, or no kick-off of the app's own", () => {
    expect(confirm([kick])).toEqual([]);
    expect(confirm([tag("shot", "opponent", 4086.3), kick])).toEqual([]);
    expect(confirm([tag("shot", "own", 4078), kick])).toEqual([]);
    expect(confirm([shot])).toEqual([]);
    expect(confirm([shot, tag("kick_off", "own", 4113.3)])).toEqual([]);
  });
  it("adds nothing when the app read another restart before the kick-off", () => {
    expect(confirm([shot, tag("goal_kick", "opponent", 4100), kick])).toEqual([]);
  });
  it("adds nothing beside a goal the app has, or with no Veo tags", () => {
    const tags = [shot, tag("goal", "own", 4086.6), kick];
    expect(confirmedGoals(tags, veo, t => t)).toBe(tags);
    expect(confirmedGoals([shot, kick], null, t => t)).toHaveLength(2);
  });
});

describe("one of the club's goals stands for one of the app's (spec 2280)", () => {
  const two = [{ type: "GOAL", side: "own", time_s: 1639 }, { type: "KICK OFF", side: "opponent", time_s: 1652 }, { type: "GOAL", side: "own", time_s: 1664 }, { type: "KICK OFF", side: "opponent", time_s: 1682 }];
  it("does not shelter a second app goal beside one the club has once", () => {
    const events = [{ type: "GOAL", side: "own", time_s: 1000 }, { type: "KICK OFF", side: "opponent", time_s: 1030 }];
    expect(settle([tag("goal", "own", 980), tag("goal", "own", 1000.5), tag("kick_off", "opponent", 1030)], events)).toEqual(["goal@1000.5:own", "kick_off@1030:opponent"]);
    expect(settle([tag("goal", "own", 1000.5), tag("goal", "own", 1018), tag("kick_off", "opponent", 1030)], events)).toEqual(["goal@1000.5:own", "kick_off@1030:opponent"]);
  });
  it("keeps both where the club has both", () => {
    expect(settle([tag("goal", "own", 1639.5), tag("goal", "own", 1664.2)], two)).toEqual(["goal@1639.5:own", "goal@1664.2:own"]);
  });
  it("adds the second of two quick goals when the app saw only the first (Bournville: 25 s apart)", () => {
    const added = addMissedGoals([tag("goal", "own", 1639.5)], matchRestarts(two), matchSetPieces(two), g => g);
    expect(at(added)).toEqual(["goal@1639.5:own", "goal@1664:own"]);
  });
});
