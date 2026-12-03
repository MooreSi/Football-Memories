import { describe, expect, it } from "vitest";
import type { HudlMoment } from "../../api/hudl";
import { hudlPossession, hudlWindowTags } from "./hudlTags";

const m = (id: string, category: string, time_s: number, duration_s = 5): HudlMoment => ({ id, category, time_s, duration_s });
// A synthetic match: the analysed window is 100 s to 220 s of the Hudl video.
const MATCH = [
  m("1", "RIVERSIDE ROVERS POSSESSION", 100, 20),
  m("2", "OPPOSITION POSSESSION", 120, 10),
  m("3", "RIVERSIDE ROVERS THROW", 131, 15),
  m("4", "OPPOSITION THROW", 300, 15),
  m("5", "BALL OUT OF PLAY", 125, 6),
  m("6", "Chris Demo", 110, 8),
  m("7", "OPP GOAL KICK", 80, 20),
  m("8", "PRESSING", 150, 20),
  m("9", "RIVERSIDE ROVERS POSSESSION", 215, 30),
  m("10", "OPPOSITION CORNER", 99.9, 15),
  m("11", "REGROUPING &amp; COMPACTNESS", 160, 20),
  m("12", "OPPOSITION KICK OFF", 219.9, 16),
];
const tags = hudlWindowTags(MATCH, "Riverside Rovers", 100, 120);
const byId = (id: string) => tags.find(t => t.id === `hudl-${id}`);

describe("hudlWindowTags", () => {
  it("keeps the tags that start inside the analysed window, in run seconds and in time order", () => {
    expect(tags.map(t => t.id)).toEqual(["hudl-1", "hudl-2", "hudl-5", "hudl-3", "hudl-8", "hudl-11", "hudl-9", "hudl-12"]);
    expect(byId("1")).toMatchObject({ time_s: 0, end_s: 20 });
    expect(byId("3")).toMatchObject({ time_s: 31, end_s: 46 });
  });
  it("leaves out tags before and after the window", () => {
    for (const id of ["4", "7", "10"]) expect(byId(id)).toBeUndefined();
  });
  it("ends a tag that runs past the window where the window ends", () => {
    expect(byId("9")).toMatchObject({ time_s: 115, end_s: 120 });
  });
  it("gives each tag its team from the code's prefix, and none to a shared code", () => {
    expect(byId("1")?.team).toBe("own");
    expect(byId("2")?.team).toBe("opponent");
    expect(byId("5")?.team).toBeNull();
    expect(byId("8")?.team).toBeNull();
  });
  it("names the analytics tag a code compares with, and keeps codes that have none", () => {
    expect(byId("1")).toMatchObject({ type: "possession", label: "possession", code: "RIVERSIDE ROVERS POSSESSION" });
    expect(byId("3")).toMatchObject({ type: "throw", label: "throw" });
    expect(byId("5")).toMatchObject({ type: "ball_out_of_play", label: "ball out of play" });
    expect(byId("12")).toMatchObject({ type: "kick_off", label: "kick off", team: "opponent" });
    expect(byId("8")).toMatchObject({ type: null, label: "pressing" });
    expect(byId("11")).toMatchObject({ type: null, label: "regrouping & compactness" });
  });
  it("leaves out codes that name a player: they say who, not what happened", () => {
    expect(byId("6")).toBeUndefined();
    expect(tags.some(t => /chris/i.test(t.code + t.label))).toBe(false);
  });
  it("judges whose a code is from the whole match, not only the window", () => {
    // No club name: "RR" is ours because it pairs with two opposition codes, one of them outside the window.
    const match = [m("a", "RR THROW", 10), m("b", "OPPOSITION THROW", 500), m("c", "RR CORNER", 600), m("d", "OPPOSITION CORNER", 700)];
    expect(hudlWindowTags(match, null, 0, 60)).toEqual([{ id: "hudl-a", code: "RR THROW", label: "throw", type: "throw", team: "own", time_s: 10, end_s: 15, source_time_s: 10 }]);
  });
  it("gives nothing for a window with no tags or a window of no length", () => {
    expect(hudlWindowTags(MATCH, "Riverside Rovers", 1000, 120)).toEqual([]);
    expect(hudlWindowTags(MATCH, "Riverside Rovers", 100, 0)).toEqual([]);
    expect(hudlWindowTags([], null, 0, 120)).toEqual([]);
  });
});

describe("hudlPossession", () => {
  it("shares the window between the teams by how long Hudl gave each the ball", () => {
    // Ours: 20 s + the 5 s of tag 9 inside the window; theirs: 10 s.
    expect(hudlPossession(tags)).toEqual({ own: 25, opponent: 10 });
  });
  it("is nothing when Hudl tagged no possession", () => {
    expect(hudlPossession(tags.filter(t => t.type !== "possession"))).toEqual({ own: 0, opponent: 0 });
  });
});
