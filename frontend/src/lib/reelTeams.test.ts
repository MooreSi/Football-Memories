import { expect, it } from "vitest";
import { calledIn, titleTeams } from "./reelTeams";

/* Spec 1850: both teams read from a Veo match's name. */
const known = ["Norton Lindsay", "Racing Club Warwick"];

it("takes the side named first as the home team, short names written out", () => {
  expect(titleTeams({ title: "261219 RCW vs Stratford Town" }, known, null)).toEqual({ home: "Racing Club Warwick", away: "Stratford Town", ours: "home" });
  expect(titleTeams({ title: "261220 NL vs. Studley" }, [], null)).toEqual({ home: "Norton Lindsey", away: "Studley", ours: "home" });
});
it("knows our club when it is the away team", () => {
  expect(titleTeams({ title: "261219 Stratford Town vs RCW" }, known, "Norton Lindsay")).toEqual({ home: "Stratford Town", away: "Racing Club Warwick", ours: "away" });
  expect(titleTeams({ id: "analysed-1", title: "261219 Stratford Town vs RCW", team: "RCW" }, [], null)).toMatchObject({ ours: "away" });
});
it("reads an age group as our side, and a title that is no fixture as no teams", () => {
  expect(titleTeams({ title: "261108 U11 vs Stoke City" }, known, "Norton Lindsay")).toEqual({ home: "Norton Lindsay", away: "Stoke City", ours: "home" });
  expect(titleTeams({ title: "Training on Tuesday" }, known, "Norton Lindsay")).toBeNull();
});
it("uses the name typed for a team, and its own name when that is blank", () => {
  const called = calledIn({ "Northgate CB": "Northgate Colts Blues", Studley: "  " });
  expect([called("Northgate CB"), called("Studley"), called("Other")]).toEqual(["Northgate Colts Blues", "Studley", "Other"]);
});
