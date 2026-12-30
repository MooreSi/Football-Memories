import { describe, expect, it } from "vitest";
import { stretchAt } from "./filmPeople";
import { filmOf } from "./filmReads";
import { settleFilm } from "./filmSettle";
import { KEEPER, type SquadTracks, type TagSeen } from "./squadNumbers";
import type { PitchPerson } from "./veoPitch";

/** App spec 1990. Rows: [follow, from, to, person, number, read]; a 68 by 43.2 m pitch. */
const FIELDS = ["follow", "from", "to", "person", "number", "read"], TAGS = new Map(["4", "6", "8", "14", "16"].map(n => [n, Number(n)]));
const film = (rows?: number[][], reads: number[][] = []) => filmOf({ pitch: { length_m: 68, width_m: 43.2 }, windows: [{ job_id: "a" }], film: [{ w: 0, fields: ["track", "follow", "t", "number"], reads, ...(rows ? { people: { fields: FIELDS, rows } } : {}) }] } as unknown as SquadTracks, "a", TAGS)!;
const reads = (follow: number, number: number, ...times: number[]) => times.map(t => [7, follow, t, number]);
/** Three looks a second at one of the picture's people, on the pitch unless `y` says otherwise. The track's id is its player's number. */
const linked = (id: number, follow: number, from: number, to: number, y = 20): PitchPerson => ({ id, samples: Array.from({ length: Math.round((to - from) * 3) }, (_, i) => ({ t: from + i / 3, x: 30, y, vx: 0, vy: 0, follow, lab: null })) });
const tag = (player: string): TagSeen => ({ player, tag: 0, sure: true, how: "read" });
/** Track 99 is nobody of ours, 1 is our keeper's. */
const tagAt = (track: number) => track === 99 ? null : track === 1 ? tag(KEEPER) : tag(String(track));
const settle = (f: ReturnType<typeof film>, ...people: PitchPerson[]) => { const who = settleFilm(f, people, tagAt)!.who!; return (follow: number, t: number) => stretchAt(who, follow, t)?.number; };

describe("a stretch joined to another of our players", () => {
  // Stratford, part 2: our 4, from 397 to 407 s, joined to our 6, whose shirt was read a minute later on another stretch.
  const rows = [[717, 397, 407, 1510, 6, 1], [777, 460, 472, 1510, 6, 1]], six = reads(777, 6, 461, 465, 468, 471);

  it("is the player the whole-pitch view has there, when no shirt read on it says otherwise", () => {
    const at = settle(film(rows, six), linked(4, 717, 397, 407), linked(6, 777, 460, 472));
    expect([at(717, 400), at(777, 465)]).toEqual([4, 6]);
  });

  it("is still ours for sure, and not the same person as before", () => {
    const who = settleFilm(film(rows, six), [linked(4, 717, 397, 407)], tagAt)!.who!;
    expect(stretchAt(who, 717, 400)).toMatchObject({ read: true });
    expect(stretchAt(who, 717, 400)!.person).not.toBe(stretchAt(who, 777, 465)!.person);
  });

  it("stays who it was where the shirt was read on that very stretch", () => {
    const at = settle(film([[5, 0, 20, 40, 8, 1]], reads(5, 8, 3, 9, 15)), linked(6, 5, 0, 20));
    expect(at(5, 10)).toBe(8);
  });

  it("stays who it was while the whole-pitch view wanders, or was hardly on them", () => {
    const wander = settle(film(rows, six), linked(4, 717, 397, 402), linked(16, 717, 402, 407));
    expect(wander(717, 400)).toBe(6);
    const glance = settle(film(rows, six), linked(4, 717, 397, 398));
    expect(glance(717, 397.5)).toBe(6);
  });

  it("stays who it was where the other track is nobody's we can name, or our keeper's", () => {
    expect(settle(film(rows, six), linked(99, 717, 397, 407))(717, 400)).toBe(6);
    expect(settle(film(rows, six), linked(1, 717, 397, 407))(717, 400)).toBe(6);
  });

  it("never takes a number from somebody in view whose own shirt says it", () => {
    // Studley, part 3: our 7, read four times, lost his number to somebody on his track.
    const with7 = [...rows, [900, 398, 420, 1600, 4, 1]], at = settle(film(with7, [...six, ...reads(900, 4, 402, 404, 410)]), linked(4, 717, 397, 407));
    expect([at(717, 400), at(900, 400)]).toEqual([6, 4]);
    // He is only told apart by his shirt: named by looks, or gone by then, he keeps nobody from it.
    const later = settle(film([...rows, [900, 406.5, 420, 1600, 4, 1]], [...six, ...reads(900, 4, 408, 409, 410)]), linked(4, 717, 397, 407));
    expect(later(717, 400)).toBe(4);
  });

  it("never takes a number from somebody in view the whole-pitch view has had it on for longer", () => {
    // Easington, part 1: our 4 for 70 looks, by his looks; the man beside him was on his track for the last 6.
    const people = [linked(4, 1648, 346, 370), linked(4, 1671, 366, 368)], at = settle(film([[1648, 346, 370.7, 1488, 4, 0], [1671, 365.4, 384, 1508, 16, 1]]), ...people);
    expect([at(1648, 368), at(1671, 368)]).toEqual([4, 16]);
    // The other way about it is his: Cropredy's 16 for a minute, and somebody who looked like him for the first seconds of it.
    const longer = settle(film([[948, 395, 405, 718, 16, 0], [975, 401, 470, 721, 4, 1]]), linked(16, 948, 401, 405), linked(16, 975, 401, 470));
    expect(longer(975, 430)).toBe(16);
  });

  it("leaves a number that only looks gave: with a shirt in plain view the looks were right and the track was not", () => {
    expect(settle(film([[567, 217, 219, 40, 14, 0]]), linked(4, 567, 217, 219))(567, 218)).toBe(14);
  });
});

describe("a digit lost or made up", () => {
  // Stratford, part 4: our 14, side on, read as 4 six times and as 14 once.
  const rows = [[1531, 565, 583, 1494, 4, 1]], four = [...reads(1531, 4, 568, 570, 571, 572, 574, 575), ...reads(1531, 14, 568.4)];

  it("is put right where the whole-pitch view has the other number nearly all the time", () => {
    expect(settle(film(rows, four), linked(14, 1531, 565, 583))(1531, 575)).toBe(14);
  });

  it("is left where it has it only most of the time: a 16 in plain view was on our 6's track for 5 looks in 6", () => {
    expect(settle(film(rows, four), linked(14, 1531, 565, 580), linked(99, 1531, 580, 583))(1531, 575)).toBe(4);
  });

  it("needs as much where hardly any shirt was read: Studley's film had a 16 on our 6's track for three looks in four", () => {
    const at = settle(film([[1352, 257, 275, 1190, 16, 1]], [...reads(1352, 6, 258, 260), ...reads(1352, 16, 262)]), linked(6, 1352, 257, 270.5), linked(99, 1352, 270.5, 275));
    expect(at(1352, 262)).toBe(16);
  });

  it("is only ever ten apart", () => {
    expect(settle(film(rows, four), linked(16, 1531, 565, 583))(1531, 575)).toBe(4);
  });
});

describe("somebody off the pitch", () => {
  it("is not one of ours by looks: a man in a pale coat a metre past the touchline was our 4", () => {
    const at = settle(film([[71, 5, 13, 45, 4, 0], [72, 5, 13, 46, 4, 0]]), linked(99, 71, 5, 13, 44.2), linked(99, 72, 5, 13, 43.4));
    expect([at(71, 9), at(72, 9)]).toEqual([-1, 4]); // the second is on the line, taking a throw-in
  });

  it("is not one of ours by two shirts misread, and is by three", () => {
    const row = [[182, 88, 98, 172, 4, 1]], out = linked(99, 182, 88, 98, 44.2);
    expect(settle(film(row, reads(182, 4, 92, 94)), out)(182, 90)).toBe(-1);
    expect(settle(film(row, reads(182, 4, 92, 94, 96)), out)(182, 90)).toBe(4);
  });

  it("is ours where the whole-pitch view says that number too, or the shirt was read on them elsewhere", () => {
    expect(settle(film([[71, 5, 13, 45, 4, 0]]), linked(4, 71, 5, 13, 44.2))(71, 9)).toBe(4);
    const at = settle(film([[71, 5, 13, 45, 4, 1], [80, 20, 40, 45, 4, 1]], reads(80, 4, 22, 25, 30)), linked(99, 71, 5, 13, 44.2));
    expect(at(71, 9)).toBe(4);
  });
});

describe("somebody seen for a blink", () => {
  it("is not named by looks alone, but is still ours", () => {
    const at = settle(film([[237, 58.5, 59, 198, 8, 0], [240, 60, 62, 199, 8, 0]]), linked(1, 237, 58.5, 59));
    expect([at(237, 58.8), at(240, 61)]).toEqual([0, 8]);
  });

  it("is named where the whole-pitch view agrees, or the same person is seen for longer", () => {
    expect(settle(film([[237, 58.5, 59, 198, 8, 0]]), linked(8, 237, 58.5, 59))(237, 58.8)).toBe(8);
    expect(settle(film([[237, 58.5, 59, 198, 8, 0], [238, 59.2, 63, 198, 8, 0]]))(237, 58.8)).toBe(8);
  });
});

it("leaves a run that does not say who the people are as it was", () => {
  const f = film();
  expect(settleFilm(f, [linked(4, 1, 0, 9)], tagAt)).toBe(f);
  expect(settleFilm(undefined, [], tagAt)).toBeUndefined();
});

/** App spec 2250. The tracker's number goes from one of ours to another, and the players run puts the change too early. */
describe("a number changed before the last shirt read of the one before", () => {
  // Wolves, part 3: our 8 until 249.4 s; the run has the 16 from 240.3.
  const rows = [[232, 229, 240.3, 1645, 0, 0], [232, 240.3, 261, 240, 16, 1]];
  const shirts = (sure: number, ...of: [number, number][]) => filmOf({ pitch: { length_m: 68, width_m: 43.2 }, windows: [{ job_id: "a" }], film: [{ w: 0, fields: ["follow", "t", "number", "p"], reads: of.map(([t, n]) => [232, t, n, sure]), people: { fields: FIELDS, rows } }] } as unknown as SquadTracks, "a", TAGS)!;
  const sixteen: [number, number][] = [[249.6, 16], [250, 16], [251, 16]];
  const at = (f: ReturnType<typeof shirts>, ...people: PitchPerson[]) => { const line = settle(f, ...people); return [242, 249.2, 249.9, 255].map(t => line(232, t)); };

  it("is his until then, where two sure readings say so", () => expect(at(shirts(0.95, [246, 8], [249.2, 8], ...sixteen))).toEqual([8, 8, 16, 16]));
  it("or one, and the whole-pitch view has him there", () => expect(at(shirts(0.95, [249.2, 8], ...sixteen), linked(8, 232, 230, 249.4))).toEqual([8, 8, 16, 16]));
  it("but not by one alone: half of those were misread", () => expect(at(shirts(0.95, [249.2, 8], ...sixteen))).toEqual([16, 16, 16, 16]));
  it("nor by unsure ones", () => expect(at(shirts(0.7, [246, 8], [249.2, 8], ...sixteen))).toEqual([16, 16, 16, 16]));
  it("nor where a digit is hidden: a 16 side on reads as 6", () => expect(at(shirts(0.95, [246, 6], [249.2, 6], ...sixteen))).toEqual([16, 16, 16, 16]));
  it("nor once his own shirt has been read", () => expect(at(shirts(0.95, [241, 16], [246, 8], [249.2, 8], ...sixteen))).toEqual([16, 16, 16, 16]));
  it("nor where his own is never read", () => expect(at(shirts(0.95, [246, 8], [249.2, 8]))).toEqual([16, 16, 16, 16]));
  describe("beside somebody who has the earlier number meanwhile", () => {
    // Wolves, part 3: 135 is our 8 to 149.8 s and then our 4, and 150 the other way about; the run has them as they end up.
    const beside = (first: [number, number][], other: [number, number][]) => {
      const f = filmOf({ pitch: { length_m: 68, width_m: 43.2 }, windows: [{ job_id: "a" }], film: [{ w: 0, fields: ["follow", "t", "number", "p"], reads: [...first.map(([t, n]) => [135, t, n, 0.95]), ...other.map(([t, n]) => [150, t, n, 0.95])], people: { fields: FIELDS, rows: [[135, 146.5, 171, 858, 4, 1], [150, 139, 170, 853, 8, 1]] } }] } as unknown as SquadTracks, "a", TAGS)!;
      const line = settle(f, linked(8, 135, 146.6, 149.9)); return [line(135, 148), line(150, 148), line(135, 155), line(150, 155), line(150, 142)];
    };
    it("they changed places, and each has the other's until then", () => expect(beside([[149.5, 8], [149.8, 8], [150.8, 4]], [[150.8, 8], [151.2, 8]])).toEqual([8, 4, 4, 8, 8]));
    it("nobody loses a number his own shirt says", () => expect(beside([[149.5, 8], [149.8, 8], [150.8, 4]], [[148, 8], [151.2, 8]])).toEqual([4, 8, 4, 8, 8]));
    it("whatever his shirt said before the other was in view", () => expect(beside([[149.5, 8], [149.8, 8], [150.8, 4]], [[141, 8], [150.8, 8], [151.2, 8]])).toEqual([8, 4, 4, 8, 8]));
    it("nor one to a single reading", () => expect(beside([[149.8, 8], [150.8, 4]], [[150.8, 8], [151.2, 8]])).toEqual([4, 8, 4, 8, 8]));
  });
  it("and they are two people", () => {
    const who = settleFilm(shirts(0.95, [246, 8], [249.2, 8], ...sixteen), [], tagAt)!.who!;
    expect(stretchAt(who, 232, 245)).toMatchObject({ read: true });
    expect(stretchAt(who, 232, 245)!.person).not.toBe(stretchAt(who, 232, 255)!.person);
  });
});

/** App spec 2370. Leamington, part 2: the label was on our 14 from 200 s and on our 8 from 206, whose shirt was read at 209. */
describe("a number carried back to before two players crossed", () => {
  const rows = [[1293, 200, 256, 8, 8, 1]], shirt = reads(1293, 8, 209, 209.4, 246);
  const at = (f: ReturnType<typeof film>, ...people: PitchPerson[]) => { const n = settle(f, ...people); return [n(1293, 202), n(1293, 205), n(1293, 207.5), n(1293, 230)]; };
  const before = linked(14, 1293, 200, 206), after = linked(8, 1293, 206, 256);

  it("is the other's until the whole-pitch view changes over, a second or more before the shirt is read", () => {
    expect(at(film(rows, shirt), before, after)).toEqual([14, 14, 8, 8]);
  });
  it("and they are two people, both ours", () => {
    const who = settleFilm(film(rows, shirt), [before, after], tagAt)!.who!, was = stretchAt(who, 1293, 202)!, is = stretchAt(who, 1293, 230)!;
    expect(was.read).toBe(true);
    expect(was.person).not.toBe(is.person);
  });
  it("is his all along where the view only changed as the shirt was read: his 5 was in plain view", () => {
    expect(at(film(rows, shirt), linked(14, 1293, 200, 209), linked(8, 1293, 209, 256))).toEqual([8, 8, 8, 8]);
  });
  it("is his where the view had the other for under two seconds, or him for longer", () => {
    expect(at(film(rows, shirt), linked(14, 1293, 204.4, 206), after)).toEqual([8, 8, 8, 8]);
    expect(at(film(rows, shirt), linked(8, 1293, 200, 203.2), linked(14, 1293, 203.2, 206), after)).toEqual([8, 8, 8, 8]);
  });
  it("is his where the other is somewhere else in the picture meanwhile", () => {
    expect(at(film([...rows, [50, 199, 210, 14, 14, 1]], [...shirt, ...reads(50, 14, 200, 203)]), before, after)).toEqual([8, 8, 8, 8]);
    expect(at(film(rows, shirt), before, after, linked(14, 60, 200, 206))).toEqual([8, 8, 8, 8]);
  });
  it("is his where the view goes back and forth: the 7 was on his shorts", () => {
    expect(at(film(rows, shirt), linked(14, 1293, 200, 202), linked(8, 1293, 202, 203), linked(14, 1293, 203, 206), after)).toEqual([8, 8, 8, 8]);
  });
  it("is the other's however short a time the view had him, once his own shirt was read just before", () => {
    // Sutton, part 3, as sure readings: the 14 at 202, the view on him until 205, the 8 not before 230.
    const sure = (...of: number[][]) => filmOf({ pitch: { length_m: 68, width_m: 43.2 }, windows: [{ job_id: "a" }], film: [{ w: 0, fields: ["follow", "t", "number", "p"], reads: of.map(([t, n]) => [1293, t, n, 0.98]), people: { fields: FIELDS, rows } }] } as unknown as SquadTracks, "a", TAGS)!;
    const people = [linked(14, 1293, 200, 205), linked(8, 1293, 205, 256)], on = (f: ReturnType<typeof sure>) => { const n = settle(f, ...people); return [n(1293, 201), n(1293, 204), n(1293, 207)]; };
    expect(on(sure([202, 14], [230, 8], [230.4, 8]))).toEqual([14, 14, 8]);
    expect(on(sure([230, 8], [230.4, 8]))).toEqual([8, 8, 8]);
  });
  it("is his once his shirt has been read", () => {
    expect(at(film(rows, [...shirt, ...reads(1293, 8, 200.4)]), before, after)).toEqual([8, 8, 8, 8]);
  });
});
