import { describe, expect, it } from "vitest";
import { carry, questions, squadTags, substitutions, sureShare, tagIndex, type SquadLink, type SquadPiece, type SquadReview, type SquadTracks } from "./squadNumbers";

/** Spec 1490: how the players look, beside the numbers read on their shirts. */
const JOB = "a".repeat(32);
type Draft = Partial<SquadPiece> & { from_s: number; to_s: number };
const at = (x: number, y = 20): [number, number] => [x, y];
const doc = (drafts: Draft[], links: SquadLink[] = []): SquadTracks => ({
  version: 1, pitch: { length_m: 60, width_m: 40 }, outfield: 6, looks: ["4", "8"], windows: [{ job_id: JOB, offset_s: 0, duration_s: 900 }],
  pieces: drafts.map((d, id) => ({ id, w: 0, track: id + 1, a: at(10), b: at(10), keeper: false, votes: {}, reads: [], ...d })), links,
});
const empty: SquadReview = { marks: [], subs: [], tags: [] };
const players = (d: SquadTracks, review = empty) => { const c = carry(d, review); return c.doc.pieces.map(p => c.of.get(p.id)!.player); };
/** A stretch whose pictures say this player, seen every two seconds. */
const looks = (n: string, from_s: number, to_s: number): Draft => ({
  from_s, to_s, views: Math.round((to_s - from_s) * 1.5), looks: { "4": n === "4" ? -0.05 : -4, "8": n === "8" ? -0.05 : -4 },
  seen: Array.from({ length: Math.max(0, Math.floor((to_s - from_s - 1) / 2)) }, (_, i) => [from_s + 1 + i * 2, Number(n), 0.95]),
});
const read = (n: string, from_s: number, to_s: number): Draft => ({ from_s, to_s, votes: { [n]: 4 }, reads: [[(from_s + to_s) / 2, Number(n), 0.9]] });
const cross: SquadLink[] = [{ a: 0, b: 2, kind: "track" }, { a: 1, b: 3, kind: "track" }, { a: 0, b: 3, kind: "cross" }, { a: 1, b: 2, kind: "cross" }];
const meeting = (one: string, two: string) => doc([{ track: 1, ...read("8", 0, 60) }, { track: 2, ...read("4", 0, 60) },
  { track: 1, ...looks(one, 60.3, 120) }, { track: 2, ...looks(two, 60.3, 120) }], cross);
const tagsOf = (d: SquadTracks) => { const c = carry(d, empty), find = tagIndex(c, squadTags(c, empty)); return (track: number, t: number) => find(JOB, track, t); };

describe("players told apart by their looks", () => {
  it("keeps each tag on its player when two cross and no number can be read after", () => {
    expect(players(meeting("8", "4"))).toEqual(["8", "4", "8", "4"]);
    expect(players(meeting("4", "8"))).toEqual(["8", "4", "4", "8"]);
  });
  it("stays sure of a player who looks the same all along, with no number in view", () => {
    const find = tagsOf(meeting("8", "4"));
    for (const t of [61, 75, 90, 105, 119]) expect(find(1, t)).toMatchObject({ player: "8", sure: true });
    // Negative control: the same meeting with nothing seen after it is not sure far from the last reading.
    const blind = tagsOf(doc([{ track: 1, ...read("8", 0, 60) }, { track: 2, ...read("4", 0, 60) }, { track: 1, from_s: 60.3, to_s: 120 }, { track: 2, from_s: 60.3, to_s: 120 }], cross));
    expect(blind(1, 90)?.sure).not.toBe(true);
  });
  it("lets a well-read shirt outweigh looks that say otherwise, and is not sure there", () => {
    const d = doc([{ ...looks("4", 0, 20), votes: { "8": 12 }, reads: [[2, 8, 0.9], [18, 8, 0.9]], views: 4, seen: [[10, 4, 0.7]] }]);
    expect(players(d)).toEqual(["8"]);
    const find = tagsOf(d);
    expect(find(1, 10)?.sure).toBe(false);
    expect(find(1, 3)?.sure).toBe(true);
  });
  it("gives a stretch that looks like nobody learnt to nobody", () => {
    const stranger = doc([{ ...read("8", 0, 200), ...looks("8", 0, 200) }, { from_s: 60, to_s: 120, a: at(40), b: at(40), views: 90, looks: { "4": -2, "8": -4 }, seen: [] }]);
    expect(players(stranger)[1]).not.toBe("8");
  });
  it("your answer outweighs looks", () => {
    const d = doc([{ ...looks("8", 0, 60), track: 1 }]), review = { ...empty, marks: [{ job_id: JOB, track: 1, time_s: 30, player: "4" }] };
    const c = carry(d, review), p = c.doc.pieces.find(q => q.from_s <= 30 && 30 <= q.to_s)!;
    expect(c.of.get(p.id)!.player).toBe("4");
  });
});

describe("no flicker", () => {
  const bunched = (after: string) => doc([{ track: 1, ...looks("8", 0, 40) }, { track: 1, from_s: 40.3, to_s: 43 }, { track: 1, from_s: 43.3, to_s: 46 }, { track: 1, ...looks(after, 46.3, 90) },
    { track: 2, a: at(12), b: at(12), ...looks(after === "8" ? "4" : "8", 47, 90) }],
    [{ a: 0, b: 1, kind: "track" }, { a: 1, b: 2, kind: "track" }, { a: 2, b: 3, kind: "track" }]);
  it("holds the tag through a bunch when the same player comes out of it", () => {
    expect(players(bunched("8")).slice(0, 4)).toEqual(["8", "8", "8", "8"]);
  });
  it("changes once when another player comes out of it", () => {
    expect(players(bunched("4")).slice(0, 4)).toEqual(["8", "8", "4", "4"]);
  });
  it("is sure up to the end of a stretch when last seen just before it", () => {
    const find = tagsOf(doc([{ ...looks("8", 0, 40), seen: [[5, 8, 0.9], [20, 8, 0.9], [35, 8, 0.9]] }]));
    for (const t of [0.5, 12, 28, 39.5]) expect(find(1, t)?.sure).toBe(true);
  });
  it("does not carry a tag far with nothing seen", () => {
    const d = doc([{ track: 1, ...looks("8", 0, 40) }, { track: 1, from_s: 40.3, to_s: 140, a: at(50), b: at(50) }, { track: 2, a: at(12), b: at(12), ...looks("8", 45, 140) }]);
    const [first, blind, second] = players(d);
    expect([first, second]).toEqual(["8", "8"]); expect(blind).not.toBe("8");
  });
});

describe("questions and substitutions with looks", () => {
  it("asks where nobody is near the player in the picture", () => {
    const d = doc([{ ...read("8", 0, 200), reads: [[5, 8, 0.9]], plain: [60, 150] }]), q = questions(carry(d, empty))[0];
    expect(q.time_s).toBe(150);
  });
  it("offers a change seen in the looks, and not one made of scraps", () => {
    const d = doc([{ track: 1, ...looks("8", 0, 400) }, { track: 2, a: at(12), b: at(12), ...looks("4", 405, 880) }]);
    expect(substitutions(carry(d, empty), empty)).toMatchObject([{ off: "8", on: "4" }]);
    const scrap = doc([{ track: 1, ...looks("8", 0, 880) }, { track: 2, a: at(12), b: at(12), ...looks("4", 405, 411) }]);
    expect(substitutions(carry(scrap, empty), empty)).toEqual([]);
  });
  it("leaves a file without looks as it was", () => {
    const { looks: _, ...old } = meeting("4", "8"), plain = { ...old, pieces: old.pieces.map(({ looks: _l, seen: _s, views: _v, ...p }) => p) } as SquadTracks;
    expect(players(plain)).toEqual(["8", "4", "8", "4"]);
    expect(sureShare(carry(plain, empty))).toBeLessThan(0.75);
  });
});
