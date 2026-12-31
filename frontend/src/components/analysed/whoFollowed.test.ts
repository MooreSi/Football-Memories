import { describe, expect, it } from "vitest";
import type { Film } from "../videoLab/followNumbers";
import { KEEPER, type TagSeen } from "../videoLab/squadNumbers";
import type { PitchPerson } from "../videoLab/veoPitch";
import { carriedToShot, namedAtShot, whoFollowed, readAsStruck, sureSoon, whoByPerson } from "./whoFollowed";

/** Follow-cam people a pitch track is linked to, three times a second. */
const person = (id: number, links: (number | null)[]): PitchPerson => ({ id, samples: links.map((follow, i) => ({ t: i / 3, x: 10, y: 10, vx: 0, vy: 0, follow, lab: null })) });
const seen = (player: string, sure: boolean): TagSeen => ({ player, tag: Number(player), sure, how: sure ? "read" : "carried" }) as TagSeen;
/** Who each pitch track is, from when to when. */
const known = (rows: [number, number, number, TagSeen][]) => (track: number, t: number) => rows.find(([id, a, b]) => id === track && a <= t && t <= b)?.[3] ?? null;

describe("whoFollowed (spec 1690)", () => {
  const blink = [person(1, [4, 4, null, null, 4])];
  it("takes who the follow-cam person is linked to at that very moment", () => {
    const people = [person(1, [4, 4, 4]), person(2, [5, 5, 5])];
    expect(whoFollowed(people, 4, 0.34, known([[1, 0, 9, seen("8", true)], [2, 0, 9, seen("6", true)]]))).toEqual({ track: 1, who: seen("8", true) });
  });
  it("takes the link just before or after when it blinks", () => {
    expect(whoFollowed(blink, 4, 0.7, known([[1, 0, 9, seen("8", true)]]))).toEqual({ track: 1, who: seen("8", true) });
  });
  it("asks who the track was when the link was there, if it is on nobody now", () => {
    expect(whoFollowed(blink, 4, 0.7, known([[1, 0, 0.5, seen("8", true)]]))?.who).toEqual(seen("8", true));
  });
  it("never lets a neighbouring link that is itself unsure stand in", () => {
    expect(whoFollowed(blink, 4, 0.7, known([[1, 0, 9, seen("8", false)]]))).toBeNull();
  });
  it("keeps the unsure answer of the moment itself, which is counted as unsure", () => {
    expect(whoFollowed([person(1, [4, 4, 4])], 4, 0.34, known([[1, 0, 9, seen("8", false)]]))).toEqual({ track: 1, who: seen("8", false) });
  });
  it("knows nobody for a follow-cam person linked to no track", () => {
    expect(whoFollowed(blink, 7, 0.7, known([[1, 0, 9, seen("8", true)]]))).toBeNull();
  });
});

describe("who did it, by the person in the picture (spec 1860)", () => {
  const five: TagSeen = { player: "5", tag: 5, sure: true, how: "read" }, nine: TagSeen = { ...five, player: "9", tag: 9 };
  const person = (number: number, read = false) => ({ from: 0, to: 9, person: 1, number, read });
  const link = { track: 7, who: five }, none = new Map<number, TagSeen>(), nobody = () => false;
  it("is nobody of ours for somebody who is not, whatever track they are linked to", () => {
    expect(whoByPerson(link, 1, none, person(-1), nobody)).toEqual({ track: 7, who: null });
    const keeper = { track: 7, who: { ...five, player: KEEPER } };
    expect(whoByPerson(keeper, 1, none, person(-1), nobody)).toEqual(keeper);
  });
  it("is the player whose shirt was read on them, not the link's", () => {
    expect(whoByPerson(link, 1, new Map([[1, nine]]), person(9, true), () => true)).toEqual({ track: 7, who: nine });
  });
  it("is nobody's where looks and link say two players, and the link's where they agree", () => {
    expect(whoByPerson(link, 1, none, person(9), nobody)?.who).toBeNull();
    expect(whoByPerson(link, 1, none, person(5), nobody)).toEqual(link);
  });
  it("is whoever's shirt was read on them as the ball was struck, though they are more often another", () => {
    // RCW v Easington: 8 was read as he scored, then the tracker's number went on to 7 in the huddle.
    const film: Film = { reads: new Map([[1, [[205.2, "8"], [206.2, "8"], [214.2, "7"], [214.6, "7"]]], [2, [[205, "8"], [205.4, "7"]]], [4, [[205, "6"]]]]), tagOf: player => ({ ...five, player }) };
    expect(readAsStruck(film, 1, 205.3)?.player).toBe("8");
    expect(readAsStruck(film, 1, 210)).toBeNull();
    expect(readAsStruck(film, 2, 205.3)).toBeNull();
    expect(readAsStruck(film, 3, 205.3)).toBeNull();
    // One misreading among four does not undo the rest; two against one is not enough to go by.
    film.reads.set(5, [[204.5, "8"], [205.2, "8"], [205.5, "6"], [206.2, "8"]]);
    film.reads.set(6, [[204.5, "8"], [205.2, "8"], [205.5, "6"]]);
    expect(readAsStruck(film, 5, 205.3)?.player).toBe("8");
    expect(readAsStruck(film, 6, 205.3)).toBeNull();
    expect(readAsStruck(film, 4, 205.3)).toBeNull(); // one reading alone may be a 16 that lost a digit
  });
  it("is as before where nothing is known of the person", () => {
    expect(whoByPerson(link, 1, none, null, nobody)).toEqual(link);
    expect(whoByPerson(link, 1, none, person(0), nobody)).toEqual(link);
  });
});

describe("sureSoon (spec 2120)", () => {
  // Easington, 20:40: 16 tapped in half a second after the tracker's number came on to him, and was sure at the next look but one.
  const his = { from: 39.54, to: 47, person: 1, number: 16, read: true };
  const at = (rows: [number, TagSeen][]) => (t: number) => { const now = [...rows].reverse().find(([from]) => from <= t); return new Map(now ? [[15, now[1]]] : []); };
  const soon = at([[39, seen("16", false)], [40, seen("16", true)]]);
  it("is sure of him where the page is, of the same number, within a second of the same stretch", () => {
    expect(sureSoon(seen("16", false), 15, 39.55, his, soon)).toEqual(seen("16", true));
  });
  it("never makes him somebody else, nor looks past his stretch or for longer", () => {
    expect(sureSoon(seen("16", false), 15, 39.55, his, at([[39, seen("16", false)], [40, seen("6", true)]]))).toEqual(seen("16", false));
    expect(sureSoon(seen("16", false), 15, 39.55, { ...his, to: 39.8 }, soon)).toEqual(seen("16", false));
    expect(sureSoon(seen("16", false), 15, 39.55, his, at([[39, seen("16", false)], [42, seen("16", true)]]))).toEqual(seen("16", false));
  });
  it("leaves alone nobody, somebody sure, and a stretch no shirt was read in", () => {
    expect(sureSoon(null, 15, 39.55, his, soon)).toBeNull();
    expect(sureSoon(seen("4", true), 15, 39.55, his, soon)).toEqual(seen("4", true));
    expect(sureSoon(seen("16", false), 15, 39.55, { ...his, read: false }, soon)).toEqual(seen("16", false));
  });
});

describe("carriedToShot (spec 2540)", () => {
  // Leamington, 751.7 + 1:08.7: shirt 7 until half a second before the goal, then the tracker's number slid to the defender.
  const at = (rows: [number, TagSeen | null][]) => (t: number) => [...rows].reverse().find(([from]) => from <= t)?.[1] ?? null;
  it("is the number he surely carried up to a second before the shot", () => {
    expect(carriedToShot(at([[60, seen("7", true)], [68.3, null]]), 68.7)).toEqual(seen("7", true));
  });
  it("is nobody where the number was only his after it (Stratford 15.7: it had jumped from another boy)", () => {
    expect(carriedToShot(at([[60, null], [68.8, seen("4", true)]]), 68.7)).toBeNull();
  });
  it("is nobody where two numbers were sure round it (Wolverhampton 536: 7 before, 8 after)", () => {
    expect(carriedToShot(at([[60, seen("7", true)], [68.5, null], [68.8, seen("8", true)]]), 68.7)).toBeNull();
    expect(carriedToShot(at([[60, seen("8", true)], [68.1, seen("7", true)], [68.5, null]]), 68.7)).toBeNull();
  });
  it("is nobody where he was never sure, or longer ago than a second", () => {
    expect(carriedToShot(at([[60, seen("7", false)]]), 68.7)).toBeNull();
    expect(carriedToShot(at([[60, seen("7", true)], [67.6, null]]), 68.7)).toBeNull();
  });
});

describe("namedAtShot (spec 2560)", () => {
  const film = (rows: [number, number, number, number][], sure = 0.85): Film => ({ reads: new Map(), tagOf: player => player === "99" ? null : seen(player, true),
    shooters: { sure, rows: rows.map(([t, follow, number, chance]) => ({ t, follow, number: String(number), chance })) } });
  const nobody = () => false;
  it("is who the trained weights say the one who shot is, where they are sure (Sutton 593.7: 8)", () => {
    expect(namedAtShot(film([[593.667, 3727, 8, 0.957], [593.667, 12, 5, 0.99]]), 3727, 593.667, nobody)).toEqual(seen("8", true));
  });
  it("is nobody below the bar the worker wrote, at another moment, or for somebody else", () => {
    expect(namedAtShot(film([[593.667, 3727, 8, 0.84]]), 3727, 593.667, nobody)).toBeNull();
    expect(namedAtShot(film([[593.667, 3727, 8, 0.84]], 0.8), 3727, 593.667, nobody)).toEqual(seen("8", true));
    expect(namedAtShot(film([[590, 3727, 8, 0.99]]), 3727, 593.667, nobody)).toBeNull();
    expect(namedAtShot(film([[593.667, 12, 8, 0.99]]), 3727, 593.667, nobody)).toBeNull();
  });
  it("is the kicker nobody can see before anybody in view (Studley 121.3: 6 under the camera)", () => {
    expect(namedAtShot(film([[121.333, 820, 17, 0.99], [121.333, -1, 6, 0.937]]), 820, 121.333, nobody)).toEqual(seen("6", true));
    expect(namedAtShot(film([[121.333, 820, 17, 0.99], [121.333, -1, 6, 0.6]]), 820, 121.333, nobody)).toEqual(seen("17", true));
  });
  it("is never a player whose own shirt is on somebody else then, seen to shoot or not", () => {
    const worn = (player: string, but: number | null) => player === "8" && but !== 5;
    expect(namedAtShot(film([[60, 4, 8, 0.99]]), 4, 60, worn)).toBeNull();
    expect(namedAtShot(film([[60, 5, 8, 0.99]]), 5, 60, worn)).toEqual(seen("8", true));
    expect(namedAtShot(film([[60, -1, 8, 0.99]]), 5, 60, (player, but) => player === "8" && but === null)).toBeNull();
  });
  it("is nobody for a number the match has no player of, or a run made before the weights", () => {
    expect(namedAtShot(film([[60, 4, 99, 0.99]]), 4, 60, nobody)).toBeNull();
    expect(namedAtShot({ reads: new Map(), tagOf: () => null }, 4, 60, nobody)).toBeNull();
    expect(namedAtShot(undefined, 4, 60, nobody)).toBeNull();
  });
});
