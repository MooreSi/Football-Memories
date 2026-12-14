import { describe, expect, it } from "vitest";
import { isMatchMoments, momentsAsAnalytics, type MatchMoments } from "./matchMoments";

const YELLOW = [150, 175], PURPLE = [137, 97];

function file(own_ref_ab: number[] | null, moments: MatchMoments["moments"]): MatchMoments {
  return { version: 1, label_origin: "analytics_model", model_sha256: "a".repeat(64), kits_ab: [YELLOW, PURPLE], own_ref_ab, moments };
}
const shot = (side: "own" | "opponent", time_s = 12.5) => ({ type: "SHOT", side, time_s, source_time_s: 745 + time_s, score: 0.81, rule: null, label_origin: "analytics_model", confirmed: false });

describe("match moments from a whole-pitch run (app spec 900)", () => {
  it("become pitch analytics tags of the matching kind, at the run's time, labelled as the model's", () => {
    const tags = momentsAsAnalytics(file(YELLOW, [
      shot("own"),
      { ...shot("opponent", 40), type: "KICK OFF" }, { ...shot("own", 60), type: "OUT OF PLAY" },
      { ...shot("own", 80), type: "CORNER KICK" }, { ...shot("own", 90), type: "GOAL" },
    ]));
    expect(tags.map(t => [t.type, t.time_s, t.team])).toEqual([
      ["shot", 12.5, "own"], ["kick_off", 40, "opponent"], ["ball_out_of_play", 60, "own"], ["corner", 80, "own"], ["goal", 90, "own"],
    ]);
    expect(new Set(tags.map(t => t.id)).size).toBe(tags.length);
    expect(tags[0].evidence).toMatch(/match moments model/i);
    expect(tags[0].evidence).toMatch(/81%/);
  });

  it("trust the file's teams only when a taught kit was used; otherwise map them by the kit you taught", () => {
    expect(momentsAsAnalytics(file(YELLOW, [shot("own")]))[0].team).toBe("own");
    // no reference colour: the file's "own" is only its first kit (yellow); you taught purple as ours
    expect(momentsAsAnalytics(file(null, [shot("own")]), [60, ...PURPLE])[0].team).toBe("opponent");
    expect(momentsAsAnalytics(file(null, [shot("own")]), [120, ...YELLOW])[0].team).toBe("own");
    // and with nothing taught, no team at all rather than a guess
    expect(momentsAsAnalytics(file(null, [shot("own")]))[0].team).toBeNull();
  });

  it("refuse a file that is not match moments", () => {
    expect(isMatchMoments(file(null, [shot("own")]))).toBe(true);
    expect(isMatchMoments({ moments: [{ type: "SHOT" }] })).toBe(false);
    expect(isMatchMoments({ version: 1, moments: "x" })).toBe(false);
    expect(isMatchMoments(null)).toBe(false);
  });
});

// Owner, 14 Dec 2026: the Cropredy trial read 5-2 against Veo's 4-0. The three goals Veo did not
// have were the model's least sure (37-50%); every goal Veo had, over two whole matches, was 75%+.
describe("a goal the model is unsure of", () => {
  it("is left out below 60%, with the shot it came from kept", () => {
    const tags = momentsAsAnalytics(file(YELLOW, [
      { ...shot("own", 10), score: 0.5 }, { ...shot("own", 11), type: "GOAL", score: 0.5 },
      { ...shot("own", 30), type: "GOAL", score: 0.75 }, { ...shot("opponent", 50), type: "GOAL", score: 0.37 },
    ]));
    expect(tags.map(t => [t.type, t.time_s])).toEqual([["shot", 10], ["goal", 30]]);
  });
});
