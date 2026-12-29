import { describe, expect, it } from "vitest";
import { numbersInPicture, ringsWith, sideOf } from "./filmPeople";
import { filmOf } from "./filmReads";
import { withSides } from "./filmSides";
import type { Assignment } from "./labTypes";
import type { SquadTracks } from "./squadNumbers";
import type { PitchPerson } from "./veoPitch";

/** App spec 2080. Rows: [follow, from, to, person, number, read]; number 0 is ours unnamed, -1 is not ours. */
const film = (...rows: number[][]) => filmOf({ windows: [{ job_id: "a" }], film: [{ w: 0, fields: ["track", "follow", "t", "number"], reads: [],
  people: { fields: ["follow", "from", "to", "person", "number", "read"], rows } }] } as unknown as SquadTracks, "a", new Map([["9", 9]]))!;
/** A whole-pitch track linked to follow-cam people: [follow, from, to]. */
const track = (id: number, ...spans: [number, number, number][]): PitchPerson => ({ id, samples: spans.flatMap(([follow, from, to]) =>
  Array.from({ length: Math.round((to - from) * 3) }, (_, i) => ({ t: from + i / 3, x: 30, y: 20, follow }))) }) as unknown as PitchPerson;
const OURS = 1, THEIRS = 2, ours = (id: number) => id === OURS;
const kit = (team: "own" | "opponent"): Assignment => ({ team, role: "player", source: "kit", confidence: 0.7 });

describe("the ring where shirt and person disagree", () => {
  it("is ours under one of ours the shirt colour gave to them, when both views have him as ours", () => {
    const at = (number: number, on: number) => ringsWith(() => kit("opponent"), withSides(film([5, 0, 10, 40, number, 0]), [track(on, [5, 0, 10])], ours))(5, 5)?.team;
    expect([at(9, OURS), at(0, OURS)]).toEqual(["own", "own"]);
    expect([at(9, THEIRS), at(-1, OURS)]).toEqual(["opponent", "opponent"]); // the two views differ, so the shirt stands
  });

  it("shows a link's number on one of ours turned from their ring only where it is sure", () => {
    const people = [track(OURS, [5, 0, 10])], f = withSides(film([5, 0, 10, 40, 0, 0]), people, ours);
    const number = (sure: boolean, ring: "own" | "opponent") => { const tagAt = () => ({ player: "9", tag: 9, sure, how: "carried" as const }), rings = ringsWith(() => kit(ring), f);
      return numbersInPicture(people, tagAt, ours, f)(5, follow => sideOf(rings(follow, 5))).get(5)?.player; };
    expect([number(true, "opponent"), number(false, "opponent"), number(false, "own")]).toEqual(["9", undefined, "9"]);
  });

  it("is not ours under a referee or a coach in our colour, when neither view has him as ours", () => {
    const coach = withSides(film([5, 0, 10, 40, -1, 0]), [track(THEIRS, [5, 0, 10])], ours);
    expect(ringsWith(() => kit("own"), coach)(5, 5)).toMatchObject({ team: null, source: "none" });
    expect(ringsWith(() => kit("own"), withSides(film([5, 0, 10, 40, -1, 0]), [], ours))(5, 5)?.team).toBeNull(); // never linked at all
  });

  it("is the other side's under their player where his shirt read as ours for a moment", () => {
    const passing = (_: number, t: number) => kit(t > 4 && t < 6 ? "own" : "opponent");
    const at = ringsWith(passing, withSides(film([5, 0, 10, 40, -1, 0]), [track(THEIRS, [5, 0, 10])], ours));
    expect([at(5, 5)?.team, at(5, 2)?.team]).toEqual(["opponent", "opponent"]);
  });

  it("stays where only one of the two says he is not ours", () => {
    const one = withSides(film([5, 0, 10, 40, -1, 0], [6, 0, 10, 41, 0, 0]), [track(OURS, [5, 0, 10]), track(THEIRS, [6, 0, 10])], ours), at = ringsWith(() => kit("own"), one);
    expect([at(5, 5)?.team, at(6, 5)?.team]).toEqual(["own", "own"]);
  });

  it("stays ours for the moment the whole-pitch view is on one of ours, or his shirt plainly is", () => {
    // Studley's player, and our number 5 for a second where the tracker's number went over to him.
    const f = withSides(film([5, 0, 20, 40, -1, 0]), [track(THEIRS, [5, 0, 9], [5, 10, 20]), track(OURS, [5, 9, 10])], ours);
    const at = (t: number, plain = false) => ringsWith(() => kit("own"), f, undefined, () => plain)(5, t)?.team;
    expect([at(5), at(9.4), at(15), at(15, true)]).toEqual([null, "own", null, "own"]);
  });

  it("is what you said it is, and a keeper's or a referee's is left alone", () => {
    const f = withSides(film([5, 0, 10, 40, -1, 0], [6, 0, 10, 41, 9, 0]), [track(THEIRS, [5, 0, 10]), track(OURS, [6, 0, 10])], ours);
    const is = (follow: number, info: Assignment) => ringsWith(() => info, f)(follow, 5);
    for (const [follow, info] of [[5, { ...kit("own"), source: "you" }], [6, { ...kit("opponent"), source: "you" }], [5, { ...kit("own"), role: "goalkeeper" }], [6, { ...kit("opponent"), role: "goalkeeper" }], [6, { team: null, role: "referee", source: "kit", confidence: 1 }]] as [number, Assignment][])
      expect(is(follow, info)).toEqual(info);
  });

  it("goes by the stretch, so the number passing to somebody else does not carry it over", () => {
    const f = withSides(film([5, 0, 10, 40, -1, 0], [5, 10, 20, 41, 9, 0]), [track(THEIRS, [5, 0, 10]), track(OURS, [5, 10, 20])], ours);
    expect([ringsWith(() => kit("own"), f)(5, 5)?.team, ringsWith(() => kit("opponent"), f)(5, 15)?.team]).toEqual([null, "own"]);
  });

  it("is as it was for a match whose players run does not say who the people are", () => {
    const f = withSides(film(), [track(THEIRS, [5, 0, 10])], ours);
    expect(ringsWith(() => kit("own"), f)(5, 5)).toEqual(kit("own"));
  });
});

/** App spec 2130. `sides`: [follow, from, to, ours], what somebody's whole look says where it is plain. */
describe("the ring where the whole look says whose side somebody is on", () => {
  const seen = (people: number[][], sides: number[][]) => filmOf({ windows: [{ job_id: "a" }], pitch: { length_m: 80, width_m: 50 }, film: [{ w: 0, fields: ["track", "follow", "t", "number"], reads: [],
    people: { fields: ["follow", "from", "to", "person", "number", "read"], rows: people }, sides: { fields: ["follow", "from", "to", "ours"], rows: sides } }] } as unknown as SquadTracks, "a", new Map([["9", 9]]))!;
  const beside = (id: number, follow: number): PitchPerson => ({ id, samples: Array.from({ length: 30 }, (_, i) => ({ t: i / 3, x: 30, y: 49.5, follow })) }) as unknown as PitchPerson;

  it("is theirs under a player of theirs in our colour, though the whole-pitch view has him as ours", () => {
    // Easington: red shirts in low sun read orange, on the video and on the whole-pitch view alike.
    const f = withSides(seen([[5, 0, 10, 40, -1, 0]], [[5, 0, 10, 0]]), [track(OURS, [5, 0, 10])], ours);
    expect(ringsWith(() => kit("own"), f)(5, 5)?.team).toBe("opponent");
  });

  it("is nobody's under a coach by the line in our colour", () => {
    const f = withSides(seen([[5, 0, 10, 40, -1, 0]], [[5, 0, 10, 0]]), [beside(OURS, 5)], ours);
    expect(ringsWith(() => kit("own"), f)(5, 5)?.team).toBeNull();
  });

  it("is still nobody's under a referee or a coach on the pitch, whom neither view had as ours", () => {
    const f = withSides(seen([[5, 0, 10, 40, -1, 0]], [[5, 0, 10, 0]]), [track(THEIRS, [5, 0, 10])], ours);
    expect(ringsWith(() => kit("own"), f)(5, 5)?.team).toBeNull();
  });

  it("is ours under somebody no shirt colour was read on", () => {
    const f = withSides(seen([[5, 0, 10, 40, 0, 0]], [[5, 0, 10, 1]]), [], ours), none: Assignment = { team: null, role: null, source: "none", confidence: 0 };
    expect([none, undefined].map(info => ringsWith(() => info, f)(5, 5)?.team)).toEqual(["own", "own"]);
  });

  it("is ours in their colour only where his number or the whole-pitch view says so too", () => {
    const at = (number: number, linked: boolean) => ringsWith(() => kit("opponent"), withSides(seen([[5, 0, 10, 40, number, 0]], [[5, 0, 10, 1]]), linked ? [track(OURS, [5, 0, 10])] : [], ours))(5, 5)?.team;
    expect([at(7, false), at(0, true), at(0, false)]).toEqual(["own", "own", "opponent"]);
  });

  it("leaves a referee, somebody on the touchline and what you said", () => {
    const f = withSides(seen([[5, 0, 10, 40, 0, 0]], [[5, 0, 10, 1]]), [track(THEIRS, [5, 0, 10])], ours);
    for (const info of [{ team: null, role: "referee", source: "kit", confidence: 1 }, { team: null, role: "other", source: "model", confidence: 1 }, { ...kit("opponent"), source: "you" }] as Assignment[])
      expect(ringsWith(() => info, f)(5, 5)).toEqual(info);
  });

  it("goes by the two views where looks do not say", () => {
    const f = withSides(seen([[5, 0, 20, 40, -1, 0]], [[5, 0, 10, 0]]), [track(OURS, [5, 0, 20])], ours);
    expect([ringsWith(() => kit("own"), f)(5, 5)?.team, ringsWith(() => kit("own"), f)(5, 15)?.team]).toEqual(["opponent", "own"]);
  });

  it("is nobody's where looks say he is not ours and no stretch of his covers the moment", () => {
    const f = withSides(seen([[5, 0, 3, 40, -1, 0]], [[5, 0, 10, 0]]), [], ours);
    expect(ringsWith(() => kit("own"), f)(5, 8)?.team).toBeNull();
  });

  it("stays ours for the moment his shirt plainly is", () => {
    const f = withSides(seen([[5, 0, 10, 40, -1, 0]], [[5, 0, 10, 0]]), [track(THEIRS, [5, 0, 10])], ours);
    expect(ringsWith(() => kit("own"), f, undefined, () => true)(5, 5)?.team).toBe("own");
  });
});
