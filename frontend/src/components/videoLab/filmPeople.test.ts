import { describe, expect, it } from "vitest";
import { filmPeople, handedOver, keepersOnFilm, momentIn, numbersInPicture, ringsWith, sideOf, stretchAt, strikerAt, wornAt, type Side } from "./filmPeople";
import { filmOf } from "./filmReads";
import { KEEPER, type SquadTracks, type TagSeen } from "./squadNumbers";
import type { PitchPerson } from "./veoPitch";

/** App spec 1860. Rows: [follow, from, to, person, number, read]. */
const FIELDS = ["follow", "from", "to", "person", "number", "read"], TAGS = new Map([["5", 5], ["9", 9]]);
const film = (rows?: number[][], reads: number[][] = []) => {
  const doc = { windows: [{ job_id: "a" }], film: [{ w: 0, fields: ["track", "follow", "t", "number"], reads, ...(rows ? { people: { fields: FIELDS, rows } } : {}) }] } as unknown as SquadTracks;
  return filmOf(doc, "a", TAGS)!;
};
/** One whole-pitch track the link puts the picture's people on: [follow, from, to]. */
const linked = (id: number, spans: [number, number, number][]): PitchPerson => ({ id, samples: spans.flatMap(([follow, from, to]) => Array.from({ length: Math.round((to - from) * 3) }, (_, i) => ({ t: from + i / 3, x: 0, y: 0, follow }))) }) as unknown as PitchPerson;
const tagOf = (player: string): TagSeen => ({ player, tag: 0, sure: true, how: "read" });
const always = (player: string) => () => tagOf(player), ours = () => true;
const reads = (follow: number, number: number, ...times: number[]) => times.map(t => [7, follow, t, number]);
const who = (at: Map<number, TagSeen>, follow: number) => at.get(follow)?.player ?? null;

describe("numbers on the match video by person", () => {
  it("gives our number to our player only, where the tracker's number goes over from theirs", () => {
    // Norton Lindsey v Studley, part 1: Studley's 8 to 15 seconds, then our 5.
    const at = numbersInPicture([linked(1, [[1, 0, 30]])], always("5"), ours, film([[1, 0, 15, 40, -1, 0], [1, 15, 30, 41, 5, 1]], reads(1, 5, 16, 18, 20, 22)));
    expect(who(at(3), 1)).toBeNull();
    expect(who(at(14), 1)).toBeNull();
    expect(who(at(17), 1)).toBe("5");
  });

  it("numbers a player from the first moment they are in view, by a shirt read later", () => {
    const at = numbersInPicture([], () => null, ours, film([[1, 0, 6, 40, 9, 1], [2, 40, 50, 40, 9, 1]], reads(2, 9, 41, 43, 45)));
    expect(who(at(1), 1)).toBe("9");
    expect(who(at(44), 2)).toBe("9");
  });

  it("names somebody by their looks, and says it is not sure", () => {
    const at = numbersInPicture([], () => null, ours, film([[1, 0, 6, 40, 9, 0]]));
    expect(at(1).get(1)).toMatchObject({ player: "9", sure: false, how: "look" });
  });

  it("puts no number on somebody by the fence, though the link says one of ours", () => {
    const at = numbersInPicture([linked(1, [[454, 60, 70]])], always("5"), ours, film([[454, 60, 70, 40, -1, 0]]));
    expect(at(65).size).toBe(0);
  });

  it("gives nobody off the pitch a number by their looks, so the player it belongs to can have it", () => {
    // Norton Lindsey v Studley at kick-off: a child in a yellow bib by the fence looked like our 9. A corner taker's shirt was read.
    const at = numbersInPicture([], () => null, ours, film([[23, 0, 6, 40, 9, 0], [1, 0, 6, 41, 9, 0], [2, 0, 6, 42, 5, 1]], reads(2, 5, 1, 2, 3)));
    const side = (follow: number): Side => follow === 1 ? "ours" : sideOf(undefined, true);
    expect([...at(2, side)].map(([f, tag]) => [f, tag.player]).sort()).toEqual([[1, "9"], [2, "5"]]);
    expect(sideOf({ team: "own", role: "player" }, true)).toBe("off");
  });

  it("never has one number on two people", () => {
    const at = numbersInPicture([], () => null, ours, film([[1, 0, 6, 40, 9, 1], [2, 0, 6, 41, 9, 0]], reads(1, 9, 1, 2, 3)));
    expect([...at(2)].map(([f, tag]) => [f, tag.player])).toEqual([[1, "9"]]);
  });

  it("is on the one the whole-pitch view has as that player too, where it was read on both", () => {
    // Leamington, part 1: the tracker had gone from our 8 to our 7 beside him, and 8 was read on both stretches.
    const rows = [[4034, 0, 20, 40, 8, 1], [4022, 0, 20, 41, 8, 1]], eight = [...reads(4034, 8, 1, 2, 3, 4, 5), ...reads(4022, 8, 8, 9, 9.5)];
    const f = filmOf({ windows: [{ job_id: "a" }], film: [{ w: 0, fields: ["track", "follow", "t", "number"], reads: eight, people: { fields: FIELDS, rows } }] } as unknown as SquadTracks, "a", new Map([["7", 7], ["8", 8]]))!;
    const at = numbersInPicture([linked(1, [[4034, 0, 20]]), linked(2, [[4022, 0, 20]])], track => tagOf(track === 1 ? "7" : "8"), ours, f);
    const eightAt = (now: typeof at, t: number) => [...now(t)].filter(([, tag]) => tag.player === "8").map(([follow]) => follow);
    expect(eightAt(at, 9)).toEqual([4022]);
    // The view loses him for a look or two, and strays to the other: the number does not jump across and back.
    const blinks = numbersInPicture([linked(1, [[4034, 0, 9], [4022, 9, 9.7], [4034, 9.7, 20]]), linked(2, [[4022, 0, 9], [4022, 9.7, 20]])], track => tagOf(track === 1 ? "7" : "8"), ours, f);
    expect([8, 9, 9.4, 10].map(t => eightAt(blinks, t))).toEqual([[4022], [4022], [4022], [4022]]);
  });

  it("is on them the moment the tracker gives them a new id, not on the id that ended", () => {
    const at = numbersInPicture([linked(1, [[1, 0, 10], [2, 10.4, 20]])], always("5"), ours, film([[1, 0, 10, 40, 5, 1], [2, 10.1, 20, 41, 5, 1]], [...reads(1, 5, 2, 4, 6), ...reads(2, 5, 13, 14, 15)]));
    expect([...at(10.2)].map(([follow, tag]) => [follow, tag.player])).toEqual([[2, "5"]]);
  });

  it("is on whoever is in view before a label that has ended, whatever says so", () => {
    // Three looks in a thousand were a player blank for the first look of a new label: the old one, empty, still held his number.
    const at = numbersInPicture([], () => null, ours, film([[1, 0, 10, 40, 9, 1], [2, 10.3, 20, 41, 9, 0]], reads(1, 9, 2, 4, 6)));
    expect([...at(10.299)].map(([follow, tag]) => [follow, tag.player])).toEqual([[2, "9"]]);
    expect([...at(9)].map(([follow, tag]) => [follow, tag.player])).toEqual([[1, "9"]]);
  });

  it("goes by the ring for a number no shirt says, and by the shirt where one was read", () => {
    const rows = [[1, 0, 6, 40, 9, 0], [2, 0, 6, 41, 5, 1], [3, 0, 6, 42, 0, 0]];
    const at = numbersInPicture([linked(1, [[3, 0, 6]])], always("5"), ours, film(rows, reads(2, 5, 1, 2, 3)));
    const shown = (side: Side) => [...at(2, () => side)].map(([f]) => f).sort();
    expect(shown("theirs")).toEqual([2]);
    expect(shown(null)).toEqual([1, 2]);
    expect(shown("ours")).toEqual([1, 2]);
  });

  it("lets an unnamed player in our kit have the number of the track they are linked to, a coach not", () => {
    const at = numbersInPicture([linked(1, [[3, 0, 6]])], always("5"), ours, film([[3, 0, 6, 42, 0, 0]]));
    expect(who(at(2, () => "ours"), 3)).toBe("5");
    expect(who(at(2, () => null), 3)).toBeNull();
  });

  it("keeps the keeper's tag, which no shirt or look gives", () => {
    const at = numbersInPicture([linked(1, [[3, 0, 6]])], always(KEEPER), ours, film([[3, 0, 6, 42, -1, 0]]));
    expect(who(at(2, () => null), 3)).toBe(KEEPER);
  });

  it("is as before for a run that does not say who the people are", () => {
    const at = numbersInPicture([linked(1, [[3, 0, 6]])], always("5"), ours, film());
    expect(who(at(2, () => "theirs"), 3)).toBe("5");
    expect(filmPeople({ w: 0, fields: [], reads: [] })).toBeUndefined();
  });
});

describe("who somebody is at a moment", () => {
  it("is the nearest stretch of them, within as long as is asked", () => {
    const who = film([[1, 0, 15, 40, -1, 0], [1, 15, 30, 41, 5, 1]]).who!;
    // A ball of ours, struck as the tracker went over to the defender closing him down.
    const slid = film([[1, 0, 10, 40, 5, 1], [1, 10, 20, 41, -1, 0], [1, 20, 30, 42, 0, 0]]).who!;
    expect([strikerAt(slid, 1, 9)?.number, strikerAt(slid, 1, 11.5)?.number, strikerAt(slid, 1, 15)?.number, strikerAt(slid, 1, 25)?.number]).toEqual([5, 5, -1, 0]);
    expect([stretchAt(who, 1, 30.3)?.number, stretchAt(who, 1, 30.7), stretchAt(who, 1, 30.7, 1)?.number, stretchAt(who, 1, 14)?.number]).toEqual([5, null, 5, -1]);
  });
});

describe("a shot as the tracker's number comes on to its player", () => {
  // Easington, 20:40: the number was on a defender, then a look at 16 nobody named, and his shirt was read at the next.
  const rows = (unnamed: number) => [[15, 0, 39.04, 15, -1, 0], [15, 39.37, 39.37 + unnamed, 2204, 0, 0], [15, 39.37 + unnamed, 47.05, 2244, 16, 1], [15, 47.05, 60, 9, 0, 0]];
  it("is his whose shirt is read as soon as that look is over", () => {
    expect(strikerAt(film(rows(0.17)).who!, 15, 39.333)?.number).toBe(16);
  });
  it("is looked at inside his own stretch, not where the one before ends", () => {
    const who = film(rows(0.17)).who!, his = strikerAt(who, 15, 39.333)!;
    expect(stretchAt(who, 15, momentIn(his, 39.333))?.number).toBe(16);
    expect([momentIn(his, 42), momentIn({ ...his, from: 5, to: 5 }, 9)]).toEqual([42, 5]);
  });
  it("is nobody's where the look is a stretch of its own, or no shirt was read next to it", () => {
    expect(strikerAt(film(rows(1.5)).who!, 15, 39.333)?.number).toBe(0);
    expect(strikerAt(film(rows(0.17)).who!, 15, 50)?.number).toBe(0);
    expect(strikerAt(film([[15, 39.37, 39.54, 2204, 0, 0], [15, 39.54, 47, 1, 16, 0]]).who!, 15, 39.4)?.number).toBe(0);
    expect(strikerAt(film([[15, 39.37, 39.54, 2204, 0, 0], [15, 41, 47, 1, 16, 1]]).who!, 15, 39.4)?.number).toBe(0);
  });
});

describe("a tracker's number going from one of ours to another", () => {
  it("is known for a second either side of the change, and only between two of ours", () => {
    // RCW v Leamington, 30:58: 7 scored with 16 beside him, and the tracker's number went on to 16 as he struck it.
    const who = film([[1, 0, 10, 40, 7, 1], [1, 10, 20, 41, 16, 1], [1, 20, 30, 42, -1, 0]]).who!;
    expect([handedOver(who, 1, 9.4), handedOver(who, 1, 10.6), handedOver(who, 1, 12), handedOver(who, 1, 20)]).toEqual([["7", "16"], ["7", "16"], null, null]);
  });
});

describe("whose ring it is", () => {
  it("is ours where our shirt was read on them, for that person only", () => {
    const f = film([[1, 0, 15, 40, -1, 0], [1, 15, 30, 41, 5, 1], [2, 0, 9, 42, 9, 0]]);
    expect([wornAt(f, 1, 5), wornAt(f, 1, 20), wornAt(f, 2, 5), wornAt(f, 8, 5), wornAt(film(), 1, 5)]).toEqual([false, true, false, false, false]);
  });

  it("turns the ring to our colour there, and leaves what you said and everybody else alone", () => {
    const f = film([[1, 0, 15, 40, -1, 0], [1, 15, 30, 41, 5, 1]]), theirs = { team: "opponent", role: "player", source: "kit", confidence: 0.7 } as const;
    expect(ringsWith(() => theirs, f)(1, 5)).toEqual(theirs);
    expect(ringsWith(() => theirs, f)(1, 20)).toMatchObject({ team: "own", role: "player" });
    expect(ringsWith(() => ({ ...theirs, source: "you" }), f)(1, 20)?.team).toBe("opponent");
    expect(ringsWith(() => theirs, film())(1, 20)).toEqual(theirs);
  });

  it("is nobody's for a coach, and the other side's for a referee, who wears neither number", () => {
    expect([sideOf(undefined), sideOf({ team: "own", role: "player" }), sideOf({ team: "opponent", role: "player" }), sideOf({ team: null, role: "referee" }), sideOf({ team: null, role: "other" })]).toEqual([null, "ours", "theirs", "theirs", null]);
  });
});

/** App spec 1900. Whole-pitch track 1 is our keeper's; 2 is nobody of ours. */
const keeps = (track: number) => track === 1 ? tagOf(KEEPER) : null, theirs = { team: "opponent", role: "player", source: "kit", confidence: 0.7 } as const;
describe("our goalkeeper on the match video", () => {
  // The tracker loses him at 10 s and gives him number 4; the link is with him for the first stretch and part of the next.
  const lost = film([[3, 0, 10, 42, -1, 0], [4, 10, 30, 42, -1, 0], [5, 0, 30, 43, -1, 0]]);
  const links = [linked(1, [[3, 0, 10], [4, 10, 12]]), linked(2, [[5, 0, 28]])];

  it("is the same person after the tracker lost him, and wears our ring there whatever his shirt looks like", () => {
    const keeper = keepersOnFilm(links, keeps, lost), at = ringsWith(() => theirs, lost, keeper);
    expect([keeper(3, 5), keeper(4, 25), keeper(5, 5)]).toEqual([true, true, false]);
    expect(at(4, 25)).toMatchObject({ team: "own", role: "goalkeeper" });
    expect(at(5, 5)).toEqual(theirs);
    expect(ringsWith(() => undefined, lost, keeper)(4, 25)).toMatchObject({ team: "own", role: "goalkeeper" });
    expect(ringsWith(() => ({ ...theirs, source: "you" }), lost, keeper)(4, 25)?.team).toBe("opponent"); // what you said stands
  });

  it("has the keeper's tag, and somebody the link strays to for a second does not", () => {
    // Studley's striker, for a second on the track of our keeper as he ran past.
    const strays = [linked(1, [[3, 0, 10], [4, 10, 12], [5, 28, 29]]), links[1]];
    const at = numbersInPicture(strays, keeps, ours, lost);
    expect([who(at(5), 3), who(at(25), 4), who(at(28.5), 5)]).toEqual([KEEPER, KEEPER, null]);
    expect(who(at(25, () => "theirs"), 4)).toBeNull(); // the ring and the tag never disagree
    expect(who(at(25, () => "off"), 4)).toBeNull();
  });

  it("is nobody whose own shirt number was read", () => {
    const read = film([[3, 0, 10, 42, 5, 1]]);
    expect(keepersOnFilm([linked(1, [[3, 0, 10]])], keeps, read)(3, 5)).toBe(false);
  });

  it("says nothing for a run that does not say who the people are", () => {
    expect(keepersOnFilm(links, keeps, film())(3, 5)).toBe(false);
  });

  it("is whoever has our keeper's ring where no track of his was found, and never two people at once", () => {
    // Part 1 at Birmingham: our keeper had the ring and no track, and a man by the goal had his track for some seconds.
    const f = film([[3, 0, 60, 42, -1, 0], [5, 20, 30, 43, -1, 0], [6, 0, 60, 44, -1, 0]]), man = [linked(1, [[5, 20, 30]])];
    const rings = (follow: number) => follow === 3 ? { ...theirs, team: "own", role: "goalkeeper" } as const : follow === 6 ? theirs : undefined;
    const keeper = keepersOnFilm(man, keeps, f, rings);
    expect([keeper(3, 25), keeper(5, 25), keeper(6, 25)]).toEqual([true, false, false]);
    // Negative control: with no ring to go by, the track is all there is.
    expect(keepersOnFilm(man, keeps, f)(5, 25)).toBe(true);
  });
});

describe("two who could be our goalkeeper at one moment", () => {
  it("is the one with his ring, though the other is taken for the same person", () => {
    // Birmingham's 7 at 6:05: the tracker's number 5 was our keeper before, and he is number 3 by then.
    const f = film([[5, 0, 30, 42, -1, 0], [5, 30, 34, 42, -1, 0], [3, 30, 60, 42, -1, 0]]), own = { team: "own", role: "goalkeeper", source: "model", confidence: 1 } as const;
    const keeper = keepersOnFilm([], () => null, f, (follow, t) => (follow === 5 && t < 30) || follow === 3 ? own : { ...own, team: "opponent", role: "player" });
    expect([keeper(5, 10), keeper(5, 32), keeper(3, 32), keeper(3, 50)]).toEqual([true, false, true, true]);
    // His own ring gone for a look within the second is not another keeper.
    const blink = keepersOnFilm([], () => null, f, (_, t) => t === 10.3 ? undefined : own);
    expect(blink(5, 10.3)).toBe(true);
  });
});

describe("a stretch nobody could join to our goalkeeper", () => {
  it("is him while it has his ring and was on his track, and nobody known to be him is in view", () => {
    // Person 43 is somebody else for most of their time, so by most of it they are not our keeper.
    const f = film([[3, 0, 20, 42, -1, 0], [4, 30, 34, 43, -1, 0], [4, 34, 60, 43, -1, 0], [5, 10, 15, 44, -1, 0], [6, 70, 75, 45, -1, 0], [6, 75, 99, 45, -1, 0]]), own = { team: "own", role: "goalkeeper", source: "model", confidence: 1 } as const;
    const keeper = keepersOnFilm([linked(1, [[3, 0, 20], [4, 30, 32]]), linked(2, [[4, 36, 58]])], keeps, f, (follow, t) => follow === 3 || (follow === 4 && t <= 34) || follow === 5 || (follow === 6 && t <= 75) ? own : theirs);
    expect([keeper(4, 32), keeper(4, 50)]).toEqual([true, false]);
    // Given a new number the moment the old one ends: he is not lost for the blink between.
    const again = film([[3, 0, 20.1, 42, -1, 0], [4, 20.2, 21, 43, -1, 0]]);
    expect(keepersOnFilm([linked(1, [[3, 0, 20], [4, 20.2, 20.6]])], keeps, again, () => own)(4, 20.3)).toBe(true);
    expect(keeper(6, 72)).toBe(false); // a coach by the goal: the ring alone, never on our keeper's track
  });
});

describe("the tag of our goalkeeper", () => {
  it("goes by who the rings say he is, when they were asked", () => {
    const at = numbersInPicture([linked(1, [[3, 0, 6]])], always(KEEPER), ours, film([[3, 0, 6, 42, -1, 0], [4, 0, 6, 43, -1, 0]]));
    const shown = at(2, () => null, follow => follow === 4);
    expect([who(shown, 3), who(shown, 4)]).toEqual([null, KEEPER]);
  });
});

const keepsHis = (track: number): TagSeen | null => track === 1 ? tagOf(KEEPER) : null;

/** App spec 2210. Our goalkeeper's ring on two at once: each side has one goalkeeper. */
describe("our goalkeeper's ring on two people at one moment", () => {
  const his = { team: "own", role: "goalkeeper", source: "model", confidence: 1 } as const, theirPlayer = { ...his, team: "opponent", role: "player" } as const;
  const people = [linked(1, [[3, 0, 60]])]; // number 3 is on our keeper's whole-pitch track throughout
  const mark = (follow: number, t: number) => follow === 5 && t >= 20 && t < 30;

  it("leaves the one who is not him: their player goes back to their ring, a coach to none", () => {
    // Easington's 12, taken for our keeper for twenty seconds by our goal while our keeper stood in it.
    const f = film([[3, 0, 60, 42, -1, 0], [5, 0, 60, 43, -1, 0]]);
    for (const [usual, team] of [[theirPlayer, "opponent"], [undefined, null]] as const) {
      const raw = (follow: number, t: number) => follow === 3 || mark(follow, t) ? his : usual, keeper = keepersOnFilm(people, keepsHis, f, raw), at = ringsWith(raw, f, keeper);
      expect(at(3, 25)).toMatchObject({ team: "own", role: "goalkeeper" });
      expect([at(5, 25)?.team ?? null, at(5, 25)?.role === "goalkeeper"]).toEqual([team, false]);
    }
  });

  it("is an outfield ring on one of ours whose shirt was read", () => {
    const f = film([[3, 0, 60, 42, -1, 0], [5, 0, 60, 44, 9, 1]]), raw = (follow: number, t: number) => follow === 3 || mark(follow, t) ? his : { ...theirPlayer, team: "own" } as const;
    expect(ringsWith(raw, f, keepersOnFilm(people, keepsHis, f, raw))(5, 25)).toMatchObject({ team: "own", role: "player" });
  });

  it("is an outfield ring on one of ours the players run cannot name", () => {
    const f = film([[3, 0, 60, 42, -1, 0], [5, 0, 60, 44, 0, 0]]), raw = (follow: number, t: number) => follow === 3 || mark(follow, t) ? his : theirPlayer;
    expect(ringsWith(raw, f, keepersOnFilm(people, keepsHis, f, raw))(5, 25)).toMatchObject({ team: "own", role: "player" });
  });

  it("stays where nobody else is known to be him then", () => {
    const f = film([[3, 0, 15, 42, -1, 0], [5, 0, 60, 43, -1, 0]]), raw = (follow: number, t: number) => follow === 3 || mark(follow, t) ? his : theirPlayer;
    expect(ringsWith(raw, f, keepersOnFilm(people, keepsHis, f, raw))(5, 25)).toMatchObject({ team: "own", role: "goalkeeper" });
  });

  it("stays on him where he has two of the tracker's numbers for a moment, as one ends and the next begins", () => {
    const f = film([[3, 0, 25.2, 42, -1, 0], [5, 24.9, 60, 43, -1, 0]]), raw = (follow: number, t: number) => follow === 3 || t < 26 ? his : theirPlayer;
    const at = ringsWith(raw, f, keepersOnFilm(people, keepsHis, f, raw)); // the new number is on somebody else a second later
    expect([at(3, 25)?.role, at(5, 25)?.role, at(5, 30)?.role]).toEqual(["goalkeeper", "goalkeeper", "player"]);
  });

  it("goes with the tag to the one who looks like him, where the tracker's number went over to an outfield player", () => {
    // Studley's corner: the number our keeper had was on their 5, and he had a new one with his ring.
    const f = film([[3, 0, 60, 42, -1, 0], [5, 0, 60, 43, -1, 0]]), raw = (follow: number, t: number) => follow === 3 ? (t >= 20 && t < 30 ? theirPlayer : his) : mark(follow, t) ? his : theirPlayer;
    const keeper = keepersOnFilm(people, keepsHis, f, raw), at = ringsWith(raw, f, keeper);
    expect([keeper(3, 25), keeper(5, 25), keeper(3, 40), keeper(5, 40)]).toEqual([false, true, true, false]);
    expect([at(3, 25)?.team, at(5, 25)?.role]).toEqual(["opponent", "goalkeeper"]);
  });

  it("does not go to one of ours with a number, or to somebody who is mostly the referee", () => {
    const raw = (usual: typeof theirPlayer | { team: null; role: "referee"; source: "model"; confidence: number }) => (follow: number, t: number) => follow === 3 ? (t >= 20 && t < 30 ? theirPlayer : his) : mark(follow, t) ? his : usual;
    const ours9 = film([[3, 0, 60, 42, -1, 0], [5, 0, 60, 44, 9, 0]]), man = film([[3, 0, 60, 42, -1, 0], [5, 0, 60, 43, -1, 0]]), referee = { team: null, role: "referee", source: "model", confidence: 1 } as const;
    const unnamed = film([[3, 0, 60, 42, -1, 0], [5, 0, 60, 44, 0, 0]]); // one of ours the players run cannot name
    for (const [f, usual] of [[ours9, theirPlayer], [unnamed, theirPlayer], [man, referee]] as const) { const keeper = keepersOnFilm(people, keepsHis, f, raw(usual)); expect([keeper(3, 25), keeper(5, 25)]).toEqual([true, false]); }
  });
});
