import { expect, it } from "vitest";
import type { Axis } from "./matchProfile";
import { hudlRadar, radarKinds, veoRadar } from "./radarAxes";

// Spec 1160: the Match Profile radar shows the situations that say how a match went,
// in a fixed order per source, rather than whichever codes were tagged most.
const ax = (name: string, ours: number, theirs: number): Axis => ({ name, ours, theirs });

it("puts the telling Hudl situations on the radar and leaves out throws and build-up thirds", () => {
  // The usual Hudl match: throws and the midfield and defensive thirds out-count everything.
  const axes = [
    ax("Midfield third entry", 60, 70), ax("Defensive third entry", 40, 50), ax("Attacking third entry", 35, 40),
    ax("Throw", 20, 18), ax("Chance", 25, 20), ax("Goal kick", 10, 9), ax("Penalty area entry", 12, 9),
    ax("Corner", 6, 7), ax("Goal", 4, 3), ax("Kick off", 4, 5), { name: "Possession", ours: 55, theirs: 45, unit: "%" as const },
  ];
  // Owner request 2026-12-08: where the game was played replaced Corner as point 6.
  expect(hudlRadar(axes, { ours: 100, middle: 120, theirs: 230, oursPct: 22, middlePct: 27, theirsPct: 51 })).toEqual([
    { name: "Possession", ours: 55, theirs: 45, unit: "%" }, ax("Attacking third entry", 35, 40), ax("Penalty area entry", 12, 9),
    ax("Chance", 25, 20), { name: "Territory", ours: 51, theirs: 22, unit: "%" }, ax("Goal", 4, 3),
  ]);
  // No third entries: Goal fills the gap and Corner stays off.
  expect(hudlRadar(axes).map((a) => a.name)).toEqual([
    "Possession", "Attacking third entry", "Penalty area entry", "Chance", "Goal",
  ]);
});

it("shows shots on target when they are tagged, and goals only when there is room", () => {
  const axes = [ax("Goal", 2, 1), ax("On target", 6, 4), ax("Corner", 3, 2), ax("Chance", 9, 7),
    ax("Penalty area entry", 8, 6), ax("Attacking third entry", 20, 18), ax("Possession", 60, 40)];
  expect(hudlRadar(axes).map((a) => a.name)).toEqual([
    "Possession", "Attacking third entry", "Penalty area entry", "Chance", "On target", "Goal",
  ]);
  expect(hudlRadar(axes, { ours: 10, middle: 10, theirs: 10, oursPct: 33, middlePct: 34, theirsPct: 33 }).map((a) => a.name)).toEqual([
    "Possession", "Attacking third entry", "Penalty area entry", "Chance", "On target", "Territory",
  ]);
});

it("leaves a situation off when this match has none of it on either side", () => {
  const axes = [ax("Possession", 50, 50), ax("Chance", 4, 3), ax("On target", 0, 0), ax("Corner", 1, 0), ax("Throw", 30, 30)];
  expect(hudlRadar(axes).map((a) => a.name)).toEqual(["Possession", "Chance", "Corner"]);
});

it("tops up from the other codes, busiest first and still without throws, when a club codes differently", () => {
  const axes = [ax("Chance", 5, 4), ax("Throw", 30, 30), ax("Press", 12, 10), ax("Turnover", 8, 9), ax("Kick off", 3, 3)];
  expect(hudlRadar(axes).map((a) => a.name)).toEqual(["Chance", "Press", "Turnover"]);
});

it("keeps Veo's goals, attempts, corners and free kicks, with penalties only when there were any", () => {
  const rows = [
    { label: "Goals", own: 3, opponent: 1 }, { label: "Attempts", own: 18, opponent: 6 },
    { label: "Corners", own: 4, opponent: 2 }, { label: "Fouls", own: 7, opponent: 6 },
    { label: "Free kicks", own: 5, opponent: 9 }, { label: "Missed shots", own: 14, opponent: 5 },
    { label: "Throw-ins", own: 5, opponent: 1 }, { label: "Goal kicks", own: 9, opponent: 12 },
    { label: "Out of play", own: 40, opponent: 41 },
  ];
  expect(veoRadar(rows)).toEqual([
    { name: "Goals", ours: 3, theirs: 1 }, { name: "Attempts", ours: 18, theirs: 6 },
    { name: "Corners", ours: 4, theirs: 2 }, { name: "Free kicks", ours: 5, theirs: 9 },
  ]);
  expect(veoRadar([...rows, { label: "Penalties", own: 0, opponent: 1 }]).map((a) => a.name))
    .toEqual(["Goals", "Attempts", "Corners", "Free kicks", "Penalties"]);
});

it("leaves throws, kick offs, goal kicks and build-up thirds out of a radar without sides", () => {
  const kinds = [
    { name: "OPPOSITION THROW", count: 40 }, { name: "THROW IN", count: 30 }, { name: "MIDFIELD THIRD ENTRY", count: 25 },
    { name: "GOAL KICK", count: 20 }, { name: "KICK OFF", count: 9 }, { name: "CHANCE", count: 12 }, { name: "GOAL", count: 3 },
  ];
  expect(radarKinds(kinds).map((k) => k.name)).toEqual(["CHANCE", "GOAL"]);
});
