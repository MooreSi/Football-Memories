import { describe, expect, it } from "vitest";
import { filmOf } from "./filmReads";
import type { Assignment } from "./labTypes";
import { steadyRings } from "./ringSteady";
import type { SquadTracks } from "./squadNumbers";
import type { PitchPerson } from "./veoPitch";

/** App spec 2220. Rings a look at a time, three a second, one letter each: o ours, t theirs, r the referee, g our goalkeeper, y you said ours, . none. */
const RING: Record<string, Assignment | undefined> = {
  o: { team: "own", role: "player", source: "kit", confidence: 1 }, t: { team: "opponent", role: "player", source: "kit", confidence: 1 },
  r: { team: null, role: "referee", source: "model", confidence: 1 }, g: { team: "own", role: "goalkeeper", source: "model", confidence: 1 },
  y: { team: "own", role: "player", source: "you", confidence: 1 }, ".": undefined, c: { team: null, role: "other", source: "model", confidence: 1 },
};
const raw = (looks: string) => (_: number, t: number) => { const n = Math.round(t * 3); return n < 0 || n >= looks.length ? undefined : RING[looks[n]]; };
const shown = (looks: string, film?: Parameters<typeof steadyRings>[1], shift = 0) => {
  const at = steadyRings(raw(looks), film);
  return [...looks].map((_, n) => { const a = at(1, (n + shift) / 3); return !a?.team && !a?.role ? "." : a.role === "referee" ? "r" : a.role === "goalkeeper" ? "g" : a.source === "you" ? "y" : a.team === "own" ? "o" : "t"; }).join("");
};

describe("a ring that is another colour for a look or two", () => {
  it("keeps the colour it had before and has after", () => {
    // A player of ours runs in front of one of theirs for one picture.
    expect(shown("tttttotttttt")).toBe("tttttttttttt");
    expect(shown("oooooo..oooooo")).toBe("oooooooooooooo");
    expect(shown("rrrrrr.rrrrrr")).toBe("rrrrrrrrrrrrr");
    expect(shown("......t......")).toBe(".............");
  });
  it("does so between two looks as well as on one", () => {
    expect(shown("tttttotttttt", undefined, 0.4)).toBe("tttttttttttt");
    expect(shown("tttttotttttt", undefined, -0.4).slice(1)).toBe("ttttttttttt");
  });
  it("changes when he does, and for three looks or more", () => {
    expect(shown("ttttttoooooo")).toBe("ttttttoooooo");
    expect(shown("tttttttooottttttt")).toBe("tttttttooottttttt");
  });
  it("holds nothing where either side is not steady itself", () => {
    expect(shown("tttottoootttt")).toBe("tttottoootttt");
    expect(shown("ooooootrrrrrr")).toBe("ooooootrrrrrr");
  });
  it("leaves our goalkeeper's ring, and what you said, alone", () => {
    expect(shown("ttttttgtttttt")).toBe("ttttttgtttttt");
    expect(shown("ggggggtgggggg")).toBe("ggggggtgggggg");
    expect(shown("ttttttytttttt")).toBe("ttttttytttttt");
  });
  const known = (number: number, read = 0) => filmOf({ windows: [{ job_id: "a" }], film: [{ w: 0, fields: ["track", "follow", "t", "number"], reads: [], people: { fields: ["follow", "from", "to", "person", "number", "read"], rows: [[1, 0, 1.8, 3, -number || -1, 0], [1, 1.9, 2.2, 4, number, read], [1, 2.3, 9, 3, -number || -1, 0]] } }] } as unknown as SquadTracks, "a", new Map([["5", 5]]))!;
  it("leaves ours on somebody the players run knows as one of ours, though it cannot say who", () => {
    // Wolves' player behind our 8: for that picture the tracker's box is on our 8.
    expect(shown("ttttttotttttt", known(5, 1))).toBe("ttttttotttttt");
    expect(shown("ttttttotttttt", known(0))).toBe("ttttttotttttt");
    expect(shown("ttttttotttttt", known(-1))).toBe("ttttttttttttt");
  });
});

/** One line a followed person, as above (c: a coach or a parent, not playing); each is seen on the pitch at every look. */
const person = (id: number, looks: string): PitchPerson => ({ id, samples: [...looks].map((_, n) => ({ t: n / 3, x: 30, y: 20, vx: 0, vy: 0, follow: id, lab: [15, 0, 0] })) });
const drawn = (...lines: string[]) => {
  const at = steadyRings((f, t) => raw(lines[f - 1])(f, t), undefined, lines.map((l, i) => person(i + 1, l)));
  return [...lines[0]].map((_, n) => { const a = at(1, n / 3); return a?.role === "referee" ? "r" : a?.team === "own" ? "o" : a?.team ? "t" : "."; }).join("");
};
const gap = (n: number) => "rrrrrr" + ".".repeat(n) + "rrrrrr";

/** App spec 2230. */
describe("the referee's ring while he is followed", () => {
  it("stays on him through a gap of seconds", () => {
    expect(drawn(gap(12))).toBe("r".repeat(24));
    expect(drawn(gap(40))).toBe("r".repeat(52));
  });
  it("is not broken by a player crossing him in the middle of one", () => expect(drawn("rrrrrr......t......rrrrrr")).toBe("r".repeat(25)));
  it("is not carried further than a quarter of a minute", () => expect(drawn(gap(60))).toBe(gap(60)));
  it("needs him on both sides: a label moves on to somebody else", () => {
    expect(drawn("rrrrrr............")).toBe("rrrrrr............");
    expect(drawn("rrrrrr..........rrrr")).toBe("rrrrrr..........rrrr");
  });
  it("is not put on a second man", () => expect(drawn(gap(12), "......rrrrrrrrrrrr......")).toBe(gap(12)));
  it("leaves a player's ring alone", () => expect(drawn("rrrrrroooooorrrrrr")).toBe("rrrrrroooooorrrrrr"));
});

/** App spec 2240. */
describe("a coach while he is followed", () => {
  it("does not get their ring for some seconds, his coat being their colour", () => {
    expect(drawn("cccccctttttttttttttttttttttcccccc")).toBe(".".repeat(33));
    expect(drawn("cccccctcccccc")).toBe(".".repeat(13));
  });
  it("whoever else is not playing then", () => expect(drawn("ccccccttttttttcccccc", "cccccccccccccccccccc")).toBe(".".repeat(20)));
  it("is not said of a player who had no ring for a while", () => expect(drawn("......tttttttt......")).toBe("......tttttttt......"));
  it("needs him on both sides, and never takes ours away", () => {
    expect(drawn("cccccctttttttttttt")).toBe("......tttttttttttt");
    expect(drawn("ccccccoooooooocccccc")).toBe("......oooooooo......");
  });
});

/** App spec 2360. */
describe("an opponent who has no ring for a while", () => {
  it("keeps his where he had it just before and just after", () => {
    expect(drawn("tttttt............tttttt")).toBe("t".repeat(24));
  });
  it("needs him on both sides, for five looks each, and no longer than a quarter of a minute", () => {
    for (const looks of ["tttttt............", "tttttt............tttt", "tttttt" + ".".repeat(60) + "tttttt"]) expect(drawn(looks)).toBe(looks);
  });
  it("gets none back once the label was on one of ours, or on somebody not playing, in between", () => {
    expect(drawn("tttttt....ooo.....tttttt")).toBe("tttttt....ooo.....tttttt");
    expect(drawn("tttttt....ccc.....tttttt")).toBe("tttttt............tttttt");
  });
  it("is not so of ours: half of such looks are an opponent crossing in front", () => {
    expect(drawn("oooooo............oooooo")).toBe("oooooo............oooooo");
  });
});

describe("the referee who comes and goes (spec 2360)", () => {
  it("needs only three looks each side of a short gap", () => {
    expect(drawn("..rrr...rrr..")).toBe("..rrrrrrrrr..");
    expect(drawn("..rrr............rrr..")).toBe("..rrr............rrr..");
    expect(drawn("..rr...rrr..")).toBe("..rr...rrr..");
  });
});

describe("the referee where the weights falter in the middle (spec 2400)", () => {
  it("keeps his ring past a stray look or two that would split the gap", () => {
    expect(drawn("rrrrrr....r.........rrrrrr")).toBe("r".repeat(26));
    expect(drawn("rrrrrr.....rr.........rrrrrr")).toBe("r".repeat(28));
  });
  it("still counts looks that come and go beside a gap", () => expect(drawn("rrrrrr......rr...rr..r")).toBe("r".repeat(19) + "..r"));
  it("keeps it over the other side's, where his dark shirt read as theirs", () => {
    expect(drawn("rrrrrrtttttttttttttttrrrrrr")).toBe("r".repeat(27));
    expect(drawn("rrrr" + "t".repeat(15) + "rrrr")).toBe("rrrr" + "t".repeat(15) + "rrrr");
    expect(drawn("rrrrrr" + "t".repeat(15))).toBe("rrrrrr" + "t".repeat(15));
  });
  it("never over ours", () => expect(drawn("rrrrrr" + "o".repeat(15) + "rrrrrr")).toBe("rrrrrr" + "o".repeat(15) + "rrrrrr"));
});

/** App spec 2380. Their 7 at Wolves stood in full kit for a minute with no ring: the video's colour was too unsure. */
describe("somebody with no ring whom the whole-pitch view has in the other side's kit", () => {
  const OURS = [60, 145, 190], THEIRS = [70, 131, 118], COAT = [20, 128, 126];
  /** Labels 1 and 2 give each kit its colour; label 3 is the one asked about, walking `speed` metres a second. */
  const person = (id: number, lab: number[] | null, seconds: number, speed = 0.5): PitchPerson => ({ id, samples: Array.from({ length: seconds * 3 }, (_, n) => ({ t: n / 3, x: 20 + speed * n / 3, y: 20, vx: 0, vy: 0, follow: id, lab })) });
  const rings = (looks: string) => (follow: number, t: number) => follow === 1 ? RING.o : follow === 2 ? RING.t : follow === 4 ? RING.r : raw(looks)(3, t);
  const drawn = (looks: string, third: PitchPerson, film?: Parameters<typeof steadyRings>[1], width_m = 46) => {
    const at = steadyRings(rings(looks), film, [person(1, OURS, 20), person(2, THEIRS, 20), person(4, COAT, 20), third], { length_m: 68, width_m });
    return [...looks].map((_, n) => { const a = at(3, n / 3); return a?.role === "referee" ? "r" : a?.role === "other" ? "c" : a?.team === "own" ? "o" : a?.team === "opponent" ? "t" : "."; }).join("");
  };
  const none = ".".repeat(30), theirs = "t".repeat(30);

  it("has their ring where he walks about", () => expect(drawn(none, person(3, [75, 132, 120], 10))).toBe(theirs));
  it("has none in our colours, in a coat, or where no colour was read", () => {
    for (const lab of [[62, 144, 186], [24, 128, 125], null]) expect(drawn(none, person(3, lab, 10))).toBe(none);
  });
  it("has none where he only stands or sits by the pitch", () => expect(drawn(none, person(3, [75, 132, 120], 10, 0.1))).toBe(none));
  it("has it standing still where he had it for some looks of the same label", () => {
    const looks = "t".repeat(12) + ".".repeat(60);
    expect(drawn(looks, person(3, [75, 132, 120], 24, 0))).toBe("t".repeat(72));
    expect(drawn("tttt" + ".".repeat(60), person(3, [75, 132, 120], 22, 0))).toBe("tttt" + ".".repeat(60));
  });
  it("has none where his looks say he is ours", () => {
    const film = { looks: (_: number, t: number) => t > 4 && t < 5 ? "ours" as const : null } as unknown as Parameters<typeof steadyRings>[1];
    expect(drawn(none, person(3, [75, 132, 120], 10), film)).toBe(none);
  });
  it("has it in low sun, where their colour reads as ours, if his whole look says he is not ours", () => {
    // Easington: red stripes read as our amber. Their colour is [70, 131, 118]; these readings are nearer ours.
    const sun = [66, 141, 160], saying = (share: number) => ({ looks: (_: number, t: number) => Math.round(t * 3) % 10 < share * 10 ? "not ours" as const : null }) as unknown as Parameters<typeof steadyRings>[1];
    expect(drawn(none, person(3, sun, 10), saying(0.8))).toBe(theirs);
    expect(drawn(none, person(3, sun, 10), saying(0.4))).toBe(none);
    expect(drawn(none, person(3, sun, 10, 0.1), saying(0.8))).toBe(none); // stands about
    expect(drawn(none, person(3, COAT, 10), saying(1))).toBe(none); // a coach is nearest the referee
    expect(drawn(none, person(3, [60, 150, 200], 10), saying(1))).toBe(none); // nothing like their kit
  });
  it("is not taken from anybody who has a ring or is known not to play", () => expect(drawn("c".repeat(30), person(3, [75, 132, 120], 10))).toBe("c".repeat(30)));
  it("has none along the line, where their coaches wear the same colours", () => expect(drawn(none, person(3, [75, 132, 120], 10), undefined, 20.5)).toBe(none));
  it("needs five looks", () => expect(drawn("....", person(3, [75, 132, 120], 1, 5))).toBe("...."));
});

/** App spec 2420. The tracker's label moved from one of ours to the referee at Wolves, and he stood in the goalmouth for four
 *  seconds with no ring before the weights knew him; the whole-pitch view had followed him all along. */
describe("the referee before he is known, where the whole-pitch view follows the same man", () => {
  /** The rings of label 3, whom the whole-pitch view follows as one man from look `from`; label 5 is the referee at the looks of `second`. */
  const drawn = (looks: string, { from = 0, second = "", follow = () => 3 }: { from?: number; second?: string; follow?: (n: number) => number } = {}) => {
    const line = (id: number, count: number, first: number, label: (n: number) => number): PitchPerson => ({ id, samples: Array.from({ length: count - first }, (_, k) => ({ t: (k + first) / 3, x: 20, y: 20, vx: 0, vy: 0, follow: label(k + first), lab: null })) });
    const at = steadyRings((label, t) => label === 5 ? raw(second)(3, t) : raw(looks)(3, t), undefined, [line(3, looks.length, from, follow), ...(second ? [line(5, second.length, 0, () => 5)] : [])]);
    return [...looks].map((_, n) => { const a = at(3, n / 3); return a?.role === "referee" ? "r" : a?.team === "own" ? "o" : a?.team === "opponent" ? "t" : "."; }).join("");
  };
  it("has his ring from where one of ours had the label", () => expect(drawn("oooooo............rrrrrrrr")).toBe("oooooo" + "r".repeat(20)));
  it("has none after his last sure look, where a label moves on", () => expect(drawn("rrrrrrrr............oooooo")).toBe("rrrrrrrr............oooooo"));
  it("has none where the view found the man only later", () => expect(drawn("oooooo............rrrrrrrr", { from: 12 })).toBe("oooooo......rrrrrrrrrrrrrr"));
  it("has none where he was on another label beside the gap", () => expect(drawn("oooooo............rrrrrrrr", { follow: n => n < 18 ? 3 : 6 })).toBe("oooooo............rrrrrrrr"));
  it("needs five sure looks, and no more than fifteen seconds", () => {
    expect(drawn("oooooo............rrrr")).toBe("oooooo............rrrr");
    expect(drawn("oooooo" + ".".repeat(48) + "rrrrrrrr")).toBe("oooooo" + ".".repeat(48) + "rrrrrrrr");
  });
  it("has none while somebody else is the referee", () => expect(drawn("oooooo............rrrrrrrr", { second: "......rrrrrrrr............" })).toBe("oooooo............rrrrrrrr"));
  it("takes nobody's ring", () => expect(drawn("oooooottttttttttttrrrrrrrr")).toBe("oooooottttttttttttrrrrrrrr"));
});

/** App spec 2440. Studley's goalkeeper stood in his goalmouth for over a minute with no ring, in a shirt only he wore. */
describe("their goalkeeper with no ring in his own goalmouth", () => {
  const OURS = [60, 145, 190], THEIRS = [70, 131, 118], BLACK = [20, 128, 126], GREEN = [66, 120, 122], SIZE = { length_m: 68, width_m: 46 };
  const KEEPER: Assignment = { team: "opponent", role: "goalkeeper", source: "model", confidence: 1 };
  /** Labels 1, 2 and 4 are ours, theirs and the referee; 5 is their keeper, known for `known` looks in the goal at x = 67; 3 has no ring and stands at (x, y). */
  const drawn = (lab: number[] | null, { x = 67, y = 23, looks = 12, known = 60, ring = undefined as Assignment | undefined, size = SIZE as typeof SIZE | null } = {}) => {
    const stands = (id: number, colour: number[] | null, count: number, px: number, py: number): PitchPerson => ({ id, samples: Array.from({ length: count }, (_, n) => ({ t: n / 3, x: px, y: py, vx: 0, vy: 0, follow: id, lab: colour })) });
    const rings: Record<number, Assignment | undefined> = { 1: RING.o, 2: RING.t, 3: ring, 4: RING.r, 5: KEEPER };
    const at = steadyRings((follow, t) => follow === 5 && t > known / 3 ? undefined : rings[follow], undefined, [stands(1, OURS, 60, 30, 20), stands(2, THEIRS, 60, 35, 20), stands(4, BLACK, 60, 30, 30), stands(5, GREEN, known, 67, 23), stands(3, lab, looks, x, y)], size ?? undefined);
    return Array.from({ length: looks }, (_, n) => { const a = at(3, n / 3); return a?.team === "opponent" ? "t" : a?.team === "own" ? "o" : a?.role === "referee" ? "r" : "."; }).join("");
  };
  const his = "t".repeat(12), none = ".".repeat(12);
  it("has their ring in his keeper's colour, on the goal line too", () => {
    expect(drawn([64, 121, 124])).toBe(his);
    expect(drawn([64, 121, 124], { x: 68.2 })).toBe(his);
  });
  it("has none in the referee's black, in our colours, in no colour read, or in one unlike anybody's", () => { for (const lab of [[24, 128, 125], [62, 144, 186], null, [66, 95, 100]]) expect(drawn(lab)).toBe(none); });
  it("has none at the other goal, wide of the goal or out on the pitch", () => { for (const [x, y] of [[1, 23], [67, 38], [50, 23]]) expect(drawn([64, 121, 124], { x, y })).toBe(none); });
  it("needs six looks at him, a colour their keeper is known by, and the size of the pitch", () => {
    expect(drawn([64, 121, 124], { looks: 5 })).toBe(".....");
    expect(drawn([64, 121, 124], { known: 20 })).toBe(none);
    expect(drawn([64, 121, 124], { size: null })).toBe(none);
  });
  it("takes nobody's ring", () => expect(drawn([64, 121, 124], { ring: RING.o })).toBe("o".repeat(12)));
});
