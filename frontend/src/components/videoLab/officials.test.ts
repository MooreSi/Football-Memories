import { describe, expect, it } from "vitest";
import type { KitPrototype, TeamTimeline } from "./kits";
import type { Assignment } from "./labTypes";
import { officialsTimeline, officialsView, pitchOfficials, stretches } from "./officials";
import type { PitchPerson } from "./veoPitch";

/* App spec 1410: the keepers and the referee, moment by moment. Synthetic, pitch 60 x 40 m, three
 * samples a second. */
const SIZE = { length_m: 60, width_m: 40 };
const RED = [50, 60, 40], BLUE = [40, 10, -50], GREEN = [60, -50, 40], PINK = [65, 55, -5], BLACK = [15, 0, 0];
const KITS: KitPrototype[] = [{ team: "own", role: "player", lab: RED, examples: 10 }, { team: "opponent", role: "player", lab: BLUE, examples: 10 }];

type At = (t: number) => [number, number];
const person = (id: number, at: At, lab: number[] | ((t: number) => number[]), from = 0, to = 60, follow: number | null = null): PitchPerson =>
  ({ id, samples: Array.from({ length: (to - from) * 3 }, (_, n) => { const t = from + n / 3, [x, y] = at(t); return { t, x, y, vx: 0, vy: 0, follow, lab: typeof lab === "function" ? lab(t) : lab }; }) });
/** Up and down the pitch at `pace` metres a second, about `x`. */
const roam = (x: number, y: number, pace: number, half = 12): At => t => { const p = (t * pace) % (4 * half); return [x + (p < 2 * half ? p - half : 3 * half - p), y]; };
const stand = (x: number, y: number): At => t => [x + 0.2 * Math.sin(t), y];
const teams = [0, 1, 2].flatMap(i => [person(100 + i, roam(24, 8 + 10 * i, 2), RED, 0, 60, 100 + i), person(200 + i, roam(34, 12 + 10 * i, 2), BLUE, 0, 60, 200 + i)]);
const keepers = [person(1, stand(2, 20), GREEN, 0, 60, 1), person(2, stand(58, 20), PINK, 0, 60, 2)];
const referee = person(3, roam(30, 18, 1.2), BLACK, 0, 60, 3);
const refs = (people: PitchPerson[], kits = KITS) => [...pitchOfficials(people, SIZE, kits, [])].filter(([, l]) => l.some(o => o.role === "referee")).map(([id]) => id).sort((a, b) => a - b);

describe("stretches", () => {
  it("cuts a track where the shirt changes for good, not where someone crosses for a moment", () => {
    expect(stretches(person(1, stand(2, 20), t => (t < 30 ? GREEN : RED))).map(s => Math.round(s.samples[0].t))).toEqual([0, 30]);
    expect(stretches(person(1, stand(2, 20), t => (t > 30 && t < 32 ? RED : GREEN)))).toHaveLength(1);
  });
});

describe("pitchOfficials", () => {
  it("finds both keepers and the one other person working inside the pitch", () => {
    const found = pitchOfficials([...teams, ...keepers, referee], SIZE, KITS, []);
    expect(found.get(1)).toMatchObject([{ role: "goalkeeper", team: "own", end: "low" }]);
    expect(found.get(2)).toMatchObject([{ role: "goalkeeper", team: "opponent", end: "high" }]);
    expect(found.get(3)).toMatchObject([{ role: "referee", team: null }]);
    expect(found.size).toBe(3);
  });
  it("is not misled by people in the referee's colour strolling or standing on the pitch, or walking the touchline", () => {
    // Wolverhampton, 24 October: dark coats at 0.7 m/s made the referee's black look like a kit.
    const strollers = [person(20, roam(25, 34, 0.7), BLACK), person(21, stand(28, 30), BLACK), person(22, roam(30, 38.5, 1.2), BLACK)];
    expect(refs([...teams, ...keepers, referee, ...strollers])).toEqual([3]);
  });
  it("does not make a referee of a coach standing on the pitch when none is seen", () => {
    expect(refs([...teams, ...keepers, person(21, stand(28, 30), BLACK)])).toEqual([]);
  });
  it("names no referee without both teams' kits, and never a colour several people play in", () => {
    expect(refs([...teams, ...keepers, referee], KITS.slice(0, 1))).toEqual([]);
    expect(refs([...teams, ...keepers])).toEqual([]);
  });
  it("follows a track that passes from the keeper to an outfield player only while it is the keeper", () => {
    const swapped = person(1, t => (t < 40 ? [2, 20] : [20 + (t % 6), 20]), t => (t < 40 ? GREEN : RED), 0, 60, 1);
    const spans = pitchOfficials([...teams, swapped, keepers[1]], SIZE, KITS, []).get(1)!;
    expect(spans).toHaveLength(1);
    expect(spans[0].to).toBeLessThan(41);
  });
});

describe("officialsTimeline", () => {
  const people = [...teams, ...keepers, referee], found = pitchOfficials(people, SIZE, KITS, []);
  const said = new Map<number, Assignment>([
    [1, { team: "opponent", role: "player", source: "kit", confidence: 0.6 }],
    [2, { team: "own", role: "player", source: "you", confidence: 1 }],
    [3, { team: "opponent", role: "goalkeeper", source: "kit", confidence: 0.6 }],
    [100, { team: null, role: "referee", source: "kit", confidence: 0.6 }],
    [101, { team: "own", role: "player", source: "kit", confidence: 0.6 }],
  ]);
  const inner: TeamTimeline = { at: track => said.get(track), tracks: said };
  const t = officialsTimeline(inner, track => track, people, found, new Set([2]));
  it("puts position over shirt colour, and your label over both", () => {
    expect(t.at(1, 20)).toMatchObject({ team: "own", role: "goalkeeper" });
    expect(t.at(3, 20)).toMatchObject({ team: null, role: "referee" });
    expect(t.at(2, 20)).toMatchObject({ team: "own", role: "player", source: "you" });
  });
  it("takes a second referee's tag off a player, and leaves players alone", () => {
    expect(t.at(100, 20)).toBeUndefined();
    expect(t.at(101, 20)).toEqual(said.get(101));
    expect(t.at(100, 90)).toEqual(said.get(100)); // the referee is not on the pitch then
  });
});

describe("a keeper found on the pitch and joined to nobody else in the picture (spec 2150)", () => {
  // Birmingham: their keeper was known by his green shirt, and his whole-pitch track lost its link to him for a second or more.
  const lost = person(1, stand(2, 20), GREEN, 0, 60, 50), samples = lost.samples.map(s => ({ ...s, follow: s.t > 15 && s.t < 25 ? null : 50 }));
  const people = [...teams, { ...lost, samples }, keepers[1], referee], found = pitchOfficials(people, SIZE, KITS, []);
  const green: Assignment = { team: "own", role: "goalkeeper", source: "kit", confidence: 0.6 };
  const inner: TeamTimeline = { at: track => track === 50 || track === 52 ? green : track === 51 ? { ...green, team: "opponent" } : undefined, tracks: new Map() };
  const t = officialsTimeline(inner, track => track, people, found, new Set());
  it("leaves his ring on him through the gap", () => {
    expect(t.at(50, 18)).toEqual(green);
    expect(t.at(50, 23)).toEqual(green);
  });
  it("gives it to nobody else in his colour: a coach or a referee in black is no keeper", () => {
    expect(t.at(52, 18)).toBeUndefined();
  });
  it("still takes it off a second one while the keeper himself is in the picture", () => {
    expect(t.at(51, 20)).toBeUndefined();
    expect(t.at(52, 40)).toBeUndefined();
  });
});

describe("officialsView", () => {
  const view = officialsView(pitchOfficials([...teams, ...keepers, referee], SIZE, KITS, []));
  const byKit: Assignment = { team: "own", role: "player", source: "kit", confidence: 0.5 };
  it("shows a keeper as the goalkeeper of the team defending that goal, whatever the kit said", () => {
    expect(view(1, 10, { info: byKit, basis: "kit" })).toEqual({ info: { team: "own", role: "goalkeeper", source: "model", confidence: 0.8 }, basis: "keeper" });
    expect(view(2, 10, { basis: null }).info).toMatchObject({ team: "opponent", role: "goalkeeper" });
  });
  it("shows the referee, and nobody else as one", () => {
    expect(view(3, 10, { info: byKit, basis: "kit" })).toMatchObject({ info: { team: null, role: "referee" }, basis: "referee" });
    expect(view(9, 10, { info: { team: null, role: "referee", source: "kit", confidence: 0.5 }, basis: "kit" })).toEqual({ basis: null });
  });
  it("keeps your own label", () => {
    const yours: Assignment = { team: "own", role: "player", source: "you", confidence: 1 };
    expect(view(1, 10, { info: yours, basis: "follow" })).toEqual({ info: yours, basis: "follow" });
  });
  it("shows no third keeper while both goals have one, and leaves outfield players alone", () => {
    const lookAlike: Assignment = { team: "own", role: "goalkeeper", source: "similar", confidence: 0.6 };
    expect(view(9, 10, { info: lookAlike, basis: "follow" })).toEqual({ basis: null });
    expect(view(9, 10, { info: byKit, basis: "kit" })).toEqual({ info: byKit, basis: "kit" });
    expect(view(9, 70, { info: lookAlike, basis: "follow" })).toEqual({ info: lookAlike, basis: "follow" }); // no keeper on the pitch then
  });
});
