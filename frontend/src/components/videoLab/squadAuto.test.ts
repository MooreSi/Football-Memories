import { describe, expect, it } from "vitest";
import { autoPlayers, numberPlayers } from "./squadAuto";
import { carry, squadTags, tagIndex, type SquadMark, type SquadPiece, type SquadReview, type SquadTracks } from "./squadNumbers";
import { NOBODY } from "./squadTeach";

/** Spec 1550: our players numbered with nobody asked. A made-up match: each player is a place among four
 *  numbers that their pictures scatter around, and `reads` are shirt numbers seen on a stretch. */
const JOB = "a".repeat(32), DIMS = 4, STEP = 1 / 12;
const LOOKS: Record<string, number[]> = { ann: [7, 0, 0, 0], bob: [-7, 0, 0, 0], cat: [0, 7, 0, 0], coach: [0, -7, 0, 0], annInShade: [0, 0, 7, 0], annsDouble: [5.5, 3, 0, 0] };
type Seen = { who: string; from_s: number; to_s: number; reads?: Record<string, number>; keeper?: boolean };
const wobble = (n: number) => Math.sin(n * 12.9898) * 1.4;
function match(stretches: Seen[], outfield = 2): SquadTracks {
  const bytes: number[] = [];
  const pieces = stretches.map((s, id): SquadPiece => {
    const t: number[] = [], first = bytes.length / DIMS;
    for (let at = s.from_s; at < s.to_s; at += 0.5) { t.push(at); LOOKS[s.who].forEach((v, d) => bytes.push(Math.round((v + wobble(bytes.length + d)) / STEP))); }
    return { id, w: 0, track: id + 1, from_s: s.from_s, to_s: s.to_s, a: [10 + id, 20], b: [10 + id, 20], keeper: !!s.keeper, votes: s.reads ?? {}, reads: [], pics: { first, t, clear: "1".repeat(t.length) }, plain: [] };
  });
  return { version: 1, pitch: { length_m: 60, width_m: 40 }, outfield, windows: [{ job_id: JOB, offset_s: 0, duration_s: 900, read: false }], pieces, links: [],
    album: { dims: DIMS, step: STEP, spread: [12, 12, 12, 12], data: btoa(String.fromCharCode(...bytes.map(b => b & 255))) } };
}
const says = (track: number, time_s: number, player: string | null): SquadMark => ({ job_id: JOB, track, time_s, player });
const review = (marks: SquadMark[]): SquadReview => ({ marks, subs: [], tags: [] });
const who = (d: SquadTracks, marks: SquadMark[] = []) => { const found = autoPlayers(d, marks); return d.pieces.map(p => found.get(p.id) ?? null); };
/** Two players on the pitch together, twice. */
const two = (a: Partial<Seen> = {}, b: Partial<Seen> = {}) => [{ who: "ann", from_s: 0, to_s: 200, ...a }, { who: "bob", from_s: 0, to_s: 200, ...b }, { who: "bob", from_s: 300, to_s: 500 }, { who: "ann", from_s: 300, to_s: 500 }];

describe("our players numbered with nobody asked", () => {
  it("gives each player one key wherever they are seen, with no number read and no answer", () => {
    expect(who(match(two()))).toEqual(["x1", "x2", "x2", "x1"]);
  });
  it("numbers them from 2 upwards on the video, and is sure of them", () => {
    const d = match([...two(), { who: "coach", from_s: 0, to_s: 500, keeper: true }]), c = carry(numberPlayers(d, []), review([])), tags = squadTags(c, review([])), at = tagIndex(c, tags);
    expect([...tags].filter(([k]) => k !== "gk").map(([, n]) => n).sort()).toEqual([2, 3]);
    expect(at(JOB, 1, 100)).toMatchObject({ sure: true }); expect(at(JOB, 4, 400)?.tag).toBe(at(JOB, 1, 100)?.tag); expect(at(JOB, 3, 400)?.tag).not.toBe(at(JOB, 1, 100)?.tag);
  });
  it("takes the shirt number its readings agree on, and keeps an automatic one where they do not", () => {
    expect(who(match(two({ reads: { "8": 18, "16": 2 } }, { reads: { "6": 18, "16": 18 } })))).toEqual(["8", "x1", "x1", "8"]);
  });
  it("remembers another player's number read on a stretch, and forgets a number nobody wears (spec 1690)", () => {
    const d = match(two({ reads: { "8": 18 } }, { reads: { "6": 18 } })); d.pieces[0].reads = [[20, 8, 0.9], [100, 6, 0.9], [150, 23, 0.9]];
    const p = numberPlayers(d, []).pieces[0];
    expect(p.reads.map(r => r[1])).toEqual([8]); expect(p.said?.map(r => r[1])).toEqual([8, 6]);
  });
  it("needs more than a glimpse of a number, or a few misreads that happen to agree", () => {
    expect(who(match(two({ reads: { "8": 1.4 } })))[0]).toBe("x1");
    expect(who(match(two({ reads: { "8": 9 } })))[0]).toBe("x1");
  });
  it("takes a number well ahead of scattered misreads", () => {
    expect(who(match(two({ reads: { "8": 36, "5": 13, "9": 12, "7": 9 } })))[0]).toBe("8");
    expect(who(match(two({ reads: { "8": 36, "5": 28, "9": 3 } })))[0]).toBe("x1");
  });
  it("joins one player's sun and shade when the same number was read in both", () => {
    const d = match([{ who: "ann", from_s: 0, to_s: 200, reads: { "8": 18 } }, { who: "bob", from_s: 0, to_s: 200, reads: { "4": 18 } }, { who: "annInShade", from_s: 300, to_s: 500, reads: { "8": 18 } }]);
    expect(who(d)).toEqual(["8", "4", "8"]);
  });
  it("never gives one number to two people on the pitch together: the better read keeps it", () => {
    const d = match([{ who: "ann", from_s: 0, to_s: 300, reads: { "8": 20 } }, { who: "bob", from_s: 0, to_s: 300, reads: { "8": 4 } }]);
    expect(who(d)).toEqual(["8", "x1"]);
  });
  it("leaves out somebody who stands by the line: a coach, not a player", () => {
    const stood = (y: number) => { const d = match([...two(), { who: "coach", from_s: 0, to_s: 500 }]); d.pieces[4].a = [30, y]; d.pieces[4].b = [33, y]; return d; };
    expect(who(stood(39.5))).toEqual(["x1", "x2", "x2", "x1", NOBODY]);
    expect(carry(numberPlayers(stood(39.5), []), review([])).players).toEqual(["x1", "x2"]);
    // Negative control: the same person in the middle of the pitch plays.
    expect(who(stood(20))[4]).toBe("x3");
  });
  it("takes a name you give one stretch for all of that player, and leaves the others' keys alone", () => {
    const d = match(two());
    expect(who(d, [says(1, 100, "7")])).toEqual(["7", "x2", "x2", "7"]);
    expect(who(d, [says(1, 100, null)])).toEqual([NOBODY, "x2", "x2", NOBODY]);
  });
  it("does not take a key you already gave somebody you added", () => {
    const d = match([...two(), { who: "cat", from_s: 0, to_s: 500 }]);
    expect(who(d, [says(5, 100, "x1")])).toEqual(["x2", "x3", "x3", "x2", "x1"]);
  });
  it("makes no player of a passing scrap, a goalkeeper or a match without pictures", () => {
    const d = match([...two(), { who: "cat", from_s: 600, to_s: 612 }, { who: "coach", from_s: 0, to_s: 500, keeper: true }]);
    expect(who(d).slice(4)).toEqual([null, null]);
    const { album: _, ...blind } = d;
    expect(autoPlayers(blind, []).size).toBe(0);
  });
  it("tells a substitute from the player they replaced, alike and never on together, by the number read", () => {
    const run = (from_s: number, n: string): Seen => ({ who: "ann", from_s, to_s: from_s + 60, reads: { [n]: 18 } });
    const d = match([run(0, "6"), run(70, "6"), run(140, "6"), run(210, "15"), run(280, "15"), { who: "ann", from_s: 350, to_s: 410 }, { who: "bob", from_s: 0, to_s: 410, reads: { "4": 20 } }]);
    expect(who(d)).toEqual(["6", "6", "6", "15", "15", null, "4"]);
    // Negative control: a number misread now and then through the whole match is no second player.
    expect(who(match([run(0, "6"), run(70, "8"), run(140, "6"), run(210, "8"), run(280, "6"), { who: "bob", from_s: 0, to_s: 410, reads: { "4": 20 } }]))).toEqual(["6", "6", "6", "6", "6", "4"]);
  });
  it("gives a number to the groups that can all be one player, and splits the one that cannot", () => {
    // Shade mixes 16 with a team-mate: while 16 is in the sun, whoever is in that group is the other one.
    const d = match([{ who: "ann", from_s: 0, to_s: 150, reads: { "16": 18 } }, { who: "cat", from_s: 200, to_s: 350, reads: { "16": 18 } },
      { who: "annInShade", from_s: 0, to_s: 150 }, { who: "annInShade", from_s: 200, to_s: 340 }, { who: "annInShade", from_s: 400, to_s: 500, reads: { "16": 18 } }, { who: "annInShade", from_s: 520, to_s: 600 }]);
    expect(who(d)).toEqual(["16", "16", "x1", "x1", "16", null]);
  });
  it("makes no extra player of a short group where numbers are read: they are one of the others, seen badly", () => {
    const d = match([...two({ reads: { "8": 60 } }, { reads: { "4": 60 } }), { who: "cat", from_s: 600, to_s: 660 }]);
    expect(who(d)[4]).toBeNull();
    expect(who(match([...two(), { who: "cat", from_s: 600, to_s: 660 }]))[4]).toBe("x3");
  });
  it("keeps two like-looking players apart by the numbers read on them, however they take turns", () => {
    const turns = (a: string, b: string, n: number) => match([...[0, 1, 2, 3].map((k): Seen => ({ who: k % 2 ? "annsDouble" : "ann", from_s: k * 70, to_s: k * 70 + 60, reads: { [k % 2 ? b : a]: n } })), { who: "bob", from_s: 0, to_s: 280, reads: { "4": 20 } }]);
    expect(who(turns("16", "11", 18))).toEqual(["16", "11", "16", "11", "4"]);
    // Negative controls: read alike they are one player, and a reading or two is no reason to part them.
    expect(who(turns("16", "16", 18))).toEqual(["16", "16", "16", "16", "4"]);
    expect(new Set(who(turns("16", "11", 1)).slice(0, 4)).size).toBe(1);
  });
  it("makes no player of a misread number", () => {
    const d = match(two({ reads: { "8": 20, "9": 3 } }, { reads: { "4": 20 } }));
    d.pieces.push({ ...d.pieces[0], id: 4, track: 5, from_s: 600, to_s: 604, pics: undefined, votes: { "17": 3 }, reads: [[602, 17, 0.9]] });
    const c = carry(numberPlayers(d, []), review([]));
    expect(c.players).toEqual(["4", "8"]);
    // Negative control: an answer of yours makes 17 a player, and then the reading counts.
    const seventeen = [says(5, 602, "17")];
    expect(carry(numberPlayers(d, seventeen), review(seventeen)).players).toEqual(["4", "8", "17"]);
  });
  it("makes no new player of one light the known players were read in (spec 1700)", () => {
    // Shade mixes the two of them: their own numbers were read there, so nobody new is in it.
    const shaded = (reads: Record<string, number>) => match([...two({ reads: { "8": 60 } }, { reads: { "4": 60 } }), { who: "annInShade", from_s: 600, to_s: 760, reads }]);
    expect(who(shaded({ "8": 9, "4": 8 }))[4]).toBeNull();
    // Negative control: with nobody's number read in all that time, it is somebody new.
    expect(who(shaded({}))[4]).toBe("x1");
  });
  it("makes a player of a number read clearly on several stretches, though they look like a team-mate (spec 1700)", () => {
    const seen = (n: string, stretches: number, votes: number) => match([...two({ reads: { "8": 30 } }, { reads: { "4": 30 } }), ...Array.from({ length: stretches }, (_, k): Seen => ({ who: "ann", from_s: 520 + k * 30, to_s: 545 + k * 30, reads: { [n]: votes } }))]);
    expect(who(seen("17", 6, 2))).toEqual(["8", "4", "4", "8", "17", "17", "17", "17", "17", "17"]);
    // Negative controls: one long misread stretch, and a number read far less than the others', are nobody.
    expect(who(seen("17", 1, 12))).not.toContain("17");
    const rare = match([...two({ reads: { "8": 90 } }, { reads: { "4": 90 } }), ...Array.from({ length: 5 }, (_, k): Seen => ({ who: "ann", from_s: 520 + k * 30, to_s: 545 + k * 30, reads: { "17": 1.6 } }))]);
    expect(who(rare)).not.toContain("17");
  });
  it("makes no extra player of a group that is never on with the player it was read as (spec 1710)", () => {
    // Another light parts one player in two; the second half was read as them once, and as a team-mate who is on beside it.
    const halves = (shade: Record<string, number>) => match([{ who: "ann", from_s: 0, to_s: 300, reads: { "8": 40 } }, { who: "bob", from_s: 0, to_s: 300, reads: { "4": 40 } }, { who: "annInShade", from_s: 400, to_s: 700, reads: shade }, { who: "bob", from_s: 400, to_s: 700, reads: { "4": 30 } }]);
    expect(who(halves({ "8": 1.2, "4": 1.5 }))).toEqual(["8", "4", "8", "4"]);
    // Negative controls: read only as somebody on beside them, or not at all, they are somebody new.
    expect(who(halves({ "4": 1.5 }))).toEqual(["8", "4", "x1", "4"]);
    expect(who(halves({}))).toEqual(["8", "4", "x1", "4"]);
  });
  it("comes out the same every time", () => { expect(who(match(two()))).toEqual(who(match(two()))); });
});
