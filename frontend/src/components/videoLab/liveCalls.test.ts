import { describe, expect, it } from "vitest";
import type { AnalyticsTag, AnalyticsType } from "./analyticsTags";
import type { HudlTag } from "./hudlTags";
import type { Team, VeoTags } from "./labTypes";
import { appCallAt, callWindow, hudlCallAt, referenceCallAt, veoCallAt } from "./liveCalls";

/* Spec 980: the one call shown on the video at the playhead, and the club's tag under it. */
const tag = (type: AnalyticsType, team: Team | null, time_s: number, end_s = time_s): AnalyticsTag =>
  ({ id: `analytics-${type}-${team ?? "none"}-${Math.round(time_s * 100)}`, type, team, time_s, end_s, track_id: null, evidence: "" });
const hudl = (label: string, type: AnalyticsType | null, team: Team | null, time_s: number, end_s: number): HudlTag =>
  ({ id: `hudl-${label}-${time_s}`, code: label.toUpperCase(), label, type, team, time_s, end_s, source_time_s: time_s + 100 });

describe("the app's call at the playhead", () => {
  const tags = [
    tag("possession", "own", 0, 10), tag("pass", "own", 2, 3), tag("midfield_third_entry", "own", 2.5),
    tag("ball_out_of_play", null, 10, 16), tag("throw", "opponent", 16), tag("possession", "opponent", 16, 30),
  ];

  it("is the possession while nothing else is happening, with its team", () => {
    expect(appCallAt(tags, 1)).toMatchObject({ source: "app", type: "possession", team: "own", label: "Possession" });
    expect(appCallAt(tags, 25)).toMatchObject({ type: "possession", team: "opponent" });
  });

  it("is the pass while the ball travels and for a moment after it arrives, then the entry, then possession again", () => {
    expect(appCallAt(tags, 2.4)).toMatchObject({ type: "pass", team: "own", label: "Pass" });
    expect(appCallAt(tags, 3.9)).toMatchObject({ type: "pass" });           // arrived at 3.0, still up at 3.9
    expect(appCallAt(tags, 4.5)).toMatchObject({ type: "midfield_third_entry", label: "Midfield third entry" });  // a moment tag stays 2.5 s
    expect(appCallAt(tags, 5.5)).toMatchObject({ type: "possession", team: "own" });
  });

  it("is ball out of play with no team, then the restart with the team taking it", () => {
    expect(appCallAt(tags, 12)).toMatchObject({ type: "ball_out_of_play", team: null, label: "Ball out of play" });
    expect(appCallAt(tags, 17)).toMatchObject({ type: "throw", team: "opponent", label: "Throw-in" });
    expect(appCallAt(tags, 20)).toMatchObject({ type: "possession", team: "opponent" });
  });

  it("puts a goal above a shot above a pass, and counts what else is in force", () => {
    const busy = [tag("possession", "own", 0, 20), tag("pass", "own", 5, 6), tag("chance", "own", 5.5, 6.5), tag("goal", "own", 6)];
    expect(appCallAt(busy, 5.2)).toMatchObject({ type: "pass", also: 1 });
    expect(appCallAt(busy, 5.8)).toMatchObject({ type: "chance", also: 2 });
    expect(appCallAt(busy, 6.2)).toMatchObject({ type: "goal", label: "Goal", also: 3 });
    // A goal from a single moment stays up 6 s.
    expect(appCallAt(busy, 11.5)).toMatchObject({ type: "goal" });
    expect(appCallAt(busy, 12.5)).toMatchObject({ type: "possession" });
  });

  it("says nothing when nothing is in force", () => {
    expect(appCallAt(tags, 40)).toBeNull();
    expect(appCallAt([], 1)).toBeNull();
    expect(appCallAt([tag("throw", "own", 50)], 49.9)).toBeNull();
    expect(appCallAt([tag("throw", "own", 50)], 53.5)).toBeNull();
  });

  it("hands back the tag it called, for drawing", () => {
    expect(appCallAt(tags, 2.4)?.tag).toBe(tags[1]);
  });

  it("gives each kind its window", () => {
    expect(callWindow(tag("pass", "own", 2, 3))).toEqual([2, 4.2]);
    expect(callWindow(tag("possession", "own", 0, 10))).toEqual([0, 10]);
    expect(callWindow(tag("throw", "own", 16))).toEqual([16, 19]);
    expect(callWindow(tag("goal", "own", 6))).toEqual([6, 12]);
  });
});

describe("the club's tag at the playhead", () => {
  const tags = [
    hudl("possession", "possession", "own", 0, 20), hudl("throw", "throw", "opponent", 35, 50),
    hudl("possession", "possession", "opponent", 20, 60), hudl("pressing", null, null, 22, 30),
  ];

  it("is Hudl's tag for as long as Hudl recorded it, in Hudl's words and team", () => {
    expect(hudlCallAt(tags, 5)).toMatchObject({ source: "hudl", label: "Possession", team: "own" });
    expect(hudlCallAt(tags, 40)).toMatchObject({ label: "Throw", team: "opponent", type: "throw", also: 1 });
    expect(hudlCallAt(tags, 55)).toMatchObject({ label: "Possession", team: "opponent" });
  });

  it("shows a code the app has no tag for above plain possession", () => {
    expect(hudlCallAt(tags, 25)).toMatchObject({ label: "Pressing", team: null, type: null });
  });

  it("is nothing where Hudl has no tag", () => {
    expect(hudlCallAt(tags, 70)).toBeNull();
    expect(hudlCallAt([], 5)).toBeNull();
  });

  const veo: VeoTags = {
    events: [{ id: "e1", type: "shot", time_s: 30, side: "own" }, { id: "e2", type: "goal", time_s: 31, side: "own" }, { id: "e3", type: "throw_in", time_s: 80, side: "opponent" }, { id: "e4", type: "out_of_play", time_s: 79 }],
    highlights: [{ source_id: "h1", source_label: "Great save", time_s: 120 }],
  };

  it("is a Veo event from a second before to four seconds after its time", () => {
    expect(veoCallAt(veo, 28.5)).toBeNull();
    expect(veoCallAt(veo, 29.5)).toMatchObject({ source: "veo", label: "Shot", team: "own", type: "shot" });
    expect(veoCallAt(veo, 32)).toMatchObject({ label: "Goal", team: "own", also: 1 });
    expect(veoCallAt(veo, 36)).toBeNull();
    expect(veoCallAt(veo, 81)).toMatchObject({ label: "Throw in", team: "opponent", type: "throw" });
    expect(veoCallAt(veo, 121)).toMatchObject({ label: "Great save", team: null, type: null });
    expect(veoCallAt(undefined, 30)).toBeNull();
  });

  it("prefers the club's tag of the same kind as the app's call, so like is compared with like", () => {
    // At 40 s Hudl has a throw clip and the opponent's possession in force.
    expect(referenceCallAt(tags, undefined, 40, "possession")).toMatchObject({ label: "Possession", team: "opponent", also: 1 });
    expect(referenceCallAt(tags, undefined, 40, "throw")).toMatchObject({ label: "Throw", team: "opponent" });
    // Nothing of the app's kind in force: the most telling tag, as without a call.
    expect(referenceCallAt(tags, undefined, 40, "pass")).toMatchObject({ label: "Throw" });
    expect(referenceCallAt(tags, undefined, 40, null)).toMatchObject({ label: "Throw" });
  });

  it("is Hudl's on a run made from a Hudl match, else Veo's", () => {
    expect(referenceCallAt(tags, veo, 30)).toMatchObject({ source: "hudl" });
    expect(referenceCallAt(null, veo, 29.5)).toMatchObject({ source: "veo", label: "Shot" });
    expect(referenceCallAt(undefined, undefined, 30)).toBeNull();
    // A Hudl run whose tags could not be read never falls back to an empty Veo file's silence as a tag.
    expect(referenceCallAt(null, { events: [], highlights: [] }, 30)).toBeNull();
  });
});
