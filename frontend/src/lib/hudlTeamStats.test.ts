import { expect, it } from "vitest";
import { hudlTeamStats } from "./hudlTeamStats";

// Owner request 2026-11-15: team stats for a Hudl match, as on a Veo match, from the
// tags that name a side ("ASTON VILLA CORNER", "OPPOSITION CORNER", "AVFC GOAL KICK").
// Synthetic data only.
const m = (category: string, time_s: number, duration_s = 1) => ({ id: `${category}-${time_s}`, category, time_s, duration_s });

it("counts each side's tags into named rows, with possession first", () => {
  const moments = [
    m("RIVERSIDE FC POSSESSION", 0, 60), m("OPPOSITION POSSESSION", 60, 20),
    m("RIVERSIDE FC GOAL", 10), m("OPPOSITION GOAL", 70),
    m("RIVERSIDE FC CORNER", 20), m("RIVERSIDE FC CORNER", 30), m("OPPOSITION CORNER", 80),
    m("RFC GOAL KICK", 40), m("OPP GOAL KICK", 90), m("SAM EXAMPLE", 95), m("BALL OUT OF PLAY", 99),
  ];
  expect(hudlTeamStats(moments, "Riverside")).toEqual([
    { label: "Possession %", own: 75, opponent: 25 },
    { label: "Goals", own: 1, opponent: 1 },
    { label: "Corners", own: 2, opponent: 1 },
    { label: "Goal kicks", own: 1, opponent: 1 },
  ]);
});

it("has no rows when no tag names a side", () => {
  expect(hudlTeamStats([m("SAM EXAMPLE", 1)], "Riverside")).toEqual([]);
});

// Spec 1030 (2026-12-03): an ON TARGET tag more than a second over the match's usual length
// holds two shots, as the keepers' saves count them, so the row agrees with saves + conceded.
it("counts two shots on target in a tag longer than the match's usual one", () => {
  const moments = [
    ...[100, 200, 300].map((at) => m("RIVERSIDE FC ON TARGET", at, 25)),
    ...[400, 500, 600].map((at) => m("OPPOSITION ON TARGET", at, 25)), m("OPPOSITION ON TARGET", 700, 46),
  ];
  expect(hudlTeamStats(moments, "Riverside FC")).toEqual([{ label: "On target", own: 3, opponent: 5 }]);
});

// A CHANCE tag more than a second over the match's usual length holds a second attempt too:
// measured 2026-12-03, its end lines up with an ON TARGET or GOAL tag about as often as an
// ordinary chance is on target, and where Hudl marks each player's finishing, 8 of 27 long
// chance tags hold two or three separate shots (0 of 117 ordinary ones).
it("counts two chances in a chance tag longer than the match's usual one", () => {
  const moments = [
    ...[100, 200, 300].map((at) => m("RIVERSIDE FC CHANCE", at, 25)),
    ...[400, 500, 600].map((at) => m("OPPOSITION CHANCE", at, 25)), m("OPPOSITION CHANCE", 700, 46),
  ];
  expect(hudlTeamStats(moments, "Riverside FC")).toEqual([{ label: "Chances", own: 3, opponent: 5 }]);
});
