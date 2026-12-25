import { describe, expect, it } from "vitest";
import { carry, isSquadTracks, questions, squadTags, substitutions, tagIndex, type SquadLink, type SquadPiece, type SquadReview, type SquadTracks } from "./squadNumbers";

const JOB = "a".repeat(32), LATER = "b".repeat(32);
type Draft = Partial<SquadPiece> & { from_s: number; to_s: number };
const at = (x: number, y = 20): [number, number] => [x, y];

function doc(drafts: Draft[], links: SquadLink[] = [], extra: Partial<SquadTracks> = {}): SquadTracks {
  return { version: 1, pitch: { length_m: 60, width_m: 40 }, outfield: 6,
    windows: [{ job_id: JOB, offset_s: 0, duration_s: 600 }, { job_id: LATER, offset_s: 588, duration_s: 600 }],
    pieces: drafts.map((d, id) => ({ id, w: 0, track: id + 1, a: at(10), b: at(10), keeper: false, votes: {}, reads: [], ...d })), links, ...extra };
}
const empty: SquadReview = { marks: [], subs: [], tags: [] };
const players = (d: SquadTracks, review: SquadReview = empty) => d.pieces.map(p => carry(d, review).of.get(p.id)!.player);

/** 8 and 4 meet at 60 s; the tracker's tracks go on as 1 and 2. */
const meeting = (after: [Record<string, number>, Record<string, number>]) => doc([
  { track: 1, from_s: 0, to_s: 60, votes: { "8": 4 } }, { track: 2, from_s: 0, to_s: 60, votes: { "4": 4 } },
  { track: 1, from_s: 60.3, to_s: 120, votes: after[0] }, { track: 2, from_s: 60.3, to_s: 120, votes: after[1] },
], [{ a: 0, b: 2, kind: "track" }, { a: 1, b: 3, kind: "track" }, { a: 0, b: 3, kind: "cross" }, { a: 1, b: 2, kind: "cross" }]);

describe("carry: one player per number", () => {
  it("joins two stretches with the same number read and keeps two numbers apart", () => {
    const d = doc([{ from_s: 0, to_s: 60, votes: { "8": 3 } }, { from_s: 0, to_s: 60, votes: { "4": 3 } }, { from_s: 90, to_s: 140, votes: { "8": 3 } }]);
    expect(players(d)).toEqual(["8", "4", "8"]);
  });
  it("undoes the tracker's swap when the numbers changed over at the meeting", () => {
    expect(players(meeting([{ "4": 4 }, { "8": 4 }]))).toEqual(["8", "4", "4", "8"]);
    // Negative control: the numbers did not change over.
    expect(players(meeting([{ "8": 4 }, { "4": 4 }]))).toEqual(["8", "4", "8", "4"]);
  });
  it("works out the other player of a swap from one reading", () => {
    expect(players(meeting([{ "4": 4 }, {}]))).toEqual(["8", "4", "4", "8"]);
  });
  it("carries a player through a stretch with no reading, on the tracker's track", () => {
    expect(players(meeting([{}, {}]))).toEqual(["8", "4", "8", "4"]);
  });
  it("does not let one stray misread move a player", () => {
    const d = meeting([{ "8": 4, "14": 0.7 }, { "4": 4 }]);
    expect(players(d)).toEqual(["8", "4", "8", "4"]);
  });
  it("never has one player in two places", () => {
    const d = doc([{ from_s: 0, to_s: 60, votes: { "8": 5 } }, { from_s: 10, to_s: 50, a: at(40), b: at(40), votes: { "8": 2 } }]);
    const [a, b] = players(d);
    expect(a).toBe("8"); expect(b).not.toBe("8");
  });
  it("lets a hand-over overlap for a second or two, and shows the tag once", () => {
    const d = doc([{ from_s: 0, to_s: 62, votes: { "8": 5 }, reads: [[50, 8, 0.9]] }, { from_s: 60, to_s: 120, a: at(11), votes: { "8": 5 }, reads: [[70, 8, 0.9]] }]);
    expect(players(d)).toEqual(["8", "8"]);
    const c = carry(d, empty), find = tagIndex(c, squadTags(c, empty));
    for (const t of [59, 60.2, 61, 61.9, 63]) expect([find(JOB, 1, t), find(JOB, 2, t)].filter(Boolean)).toHaveLength(1);
  });
  it("believes thirty clear readings over the tidiness of everybody else", () => {
    const d = doc([{ from_s: 0, to_s: 60, votes: { "8": 5 } }, { from_s: 61, to_s: 120, a: at(55), b: at(55), votes: { "8": 30 } }]);
    expect(players(d)).toEqual(["8", "8"]);
  });
  it("does not join a stretch nobody could have run to", () => {
    const d = doc([{ from_s: 0, to_s: 60, votes: { "8": 4 } }, { from_s: 61, to_s: 90, a: at(55), b: at(55) }]);
    expect(players(d)[1]).toBeNull();
    // Negative control: the same stretch starting where the player stood.
    expect(players(doc([{ from_s: 0, to_s: 60, votes: { "8": 4 } }, { from_s: 61, to_s: 90, a: at(11), b: at(12) }]))[1]).toBe("8");
  });
  it("carries on into the next window", () => {
    const d = doc([{ from_s: 500, to_s: 594, votes: { "8": 4 } }, { w: 1, track: 1, from_s: 6, to_s: 80 }], [{ a: 0, b: 1, kind: "seam" }]);
    expect(players(d)).toEqual(["8", "8"]);
  });
  it("gives the goalkeeper their own place", () => {
    const d = doc([{ from_s: 0, to_s: 600, keeper: true }, { from_s: 0, to_s: 60, votes: { "8": 4 } }]);
    expect(players(d)).toEqual(["gk", "8"]);
  });
});

describe("what it is sure of", () => {
  /** One track in pieces of 20 s, with 8 read at these moments. */
  const line = (n: number, ...at8: number[]): SquadTracks => doc(
    Array.from({ length: n }, (_, i) => {
      const reads = at8.filter(t => t >= i * 20 && t < i * 20 + 20).map(t => [t, 8, 0.9] as [number, number, number]);
      return { track: 1, from_s: i * 20, to_s: i * 20 + 19.7, reads, votes: (reads.length ? { "8": reads.length * 0.9 } : {}) as Record<string, number> };
    }), Array.from({ length: n - 1 }, (_, i) => ({ a: i, b: i + 1, kind: "track" as const })));
  const sure = (d: SquadTracks, t: number) => { const c = carry(d, empty); return tagIndex(c, squadTags(c, empty))(JOB, 1, t); };
  it("is sure near a reading, and not a minute after the last one", () => {
    const d = line(6, 2, 4, 6);
    expect(sure(d, 5)).toMatchObject({ player: "8", sure: true, how: "read" });
    expect(sure(d, 14)).toMatchObject({ player: "8", sure: true });
    expect(sure(d, 30)).toMatchObject({ player: "8", sure: false, how: "carried" });
    expect(sure(d, 110)).toMatchObject({ player: "8", sure: false });
  });
  it("is sure between two readings of the same number", () => {
    expect(sure(line(6, 2, 4, 6, 102, 104, 106), 60)).toMatchObject({ player: "8", sure: true, how: "between" });
  });
  it("is not sure across a break in the track", () => {
    const d = line(6, 2, 4, 6, 102, 104, 106); d.links = d.links.filter(l => l.a !== 2);
    expect(sure(d, 65)).toMatchObject({ player: "8", sure: false });
  });
  it("asks at the far end, where one answer settles the whole run", () => {
    const d = line(6, 2, 4, 6), asked = questions(carry(d, empty));
    expect(asked).toHaveLength(1);
    expect(asked[0].time_s).toBeGreaterThan(110);
    expect(asked[0].time_s).toBeLessThan(117); // a stretch ends where players bunch together
    expect(asked[0].seconds).toBeGreaterThan(95);
    const review = { ...empty, marks: [{ job_id: JOB, track: 1, time_s: asked[0].time_s, player: "8" }] };
    expect(questions(carry(d, review))).toEqual([]);
  });
  it("asks at the far end too when the readings stop where a stretch does", () => {
    const d = line(6, 2, 12, 19), asked = questions(carry(d, empty)); // sure to 29 s: into the second stretch
    expect(asked[0].time_s).toBeGreaterThan(110);
    const e = line(6, 2, 12, 19); e.pieces[1].from_s = 30; // the next stretch starts after the sure part
    expect(questions(carry(e, empty))[0].time_s).toBeGreaterThan(110);
    const f = line(6, 101, 108, 118); // and the near end when only what follows is known
    expect(questions(carry(f, empty))[0].time_s).toBeLessThan(5);
  });
  it("looks for the change in the middle when the far end is somebody else", () => {
    const d = line(6, 2, 4, 6); d.pieces.push({ ...d.pieces[0], id: 6, track: 2, from_s: 0, to_s: 60, a: at(40), b: at(40), votes: { "4": 5 }, reads: [[1, 4, 0.9], [59, 4, 0.9]] });
    const review = { ...empty, marks: [{ job_id: JOB, track: 1, time_s: 115, player: "4" }] };
    const c = carry(d, review), find = tagIndex(c, squadTags(c, review));
    expect(find(JOB, 1, 5)).toMatchObject({ player: "8", sure: true }); expect(find(JOB, 1, 114)).toMatchObject({ player: "4", sure: true, how: "you" });
    const next = questions(c)[0];
    expect(next.time_s).toBeGreaterThan(20); expect(next.time_s).toBeLessThan(105);
  });
  it("is not sure at a moment when the shirt read there is somebody else's (spec 1690)", () => {
    const seen = Array.from({ length: 50 }, (_, i): [number, string, number] => [i * 2, "8", 0.9]), piece = { from_s: 0, to_s: 100, votes: { "8": 4 }, seen, reads: [[10, 8, 0.9], [80, 8, 0.9]] as [number, number, number][] };
    const at = (said: [number, number, number][] | undefined, t: number) => sure(doc([{ ...piece, said }]), t)?.sure;
    const said: [number, number, number][] = [...piece.reads, [50, 4, 0.9], [81, 4, 0.7]];
    expect([at(said, 50), at(said, 51.5), at(said, 60)]).toEqual([false, false, true]);
    expect(at(said, 80.5)).toBe(true); // 8 was read there too, and better
    expect(at(undefined, 50)).toBe(true); // Control: with nothing else read, the looks stand.
  });
  it("splits one stretch where your answer and an earlier reading differ", () => {
    const d = doc([{ from_s: 0, to_s: 100, votes: { "8": 2.7 }, reads: [[2, 8, 0.9], [5, 8, 0.9], [8, 8, 0.9]] }]);
    const review = { ...empty, marks: [{ job_id: JOB, track: 1, time_s: 90, player: "x1" }] };
    const c = carry(d, review), find = tagIndex(c, squadTags(c, review));
    expect([find(JOB, 1, 5)?.player, find(JOB, 1, 90)?.player]).toEqual(["8", "x1"]);
    expect(d.pieces).toHaveLength(1);
  });
});

describe("your answers", () => {
  const wrong = meeting([{ "8": 2 }, {}]);
  const mark = { job_id: JOB, track: 1, time_s: 70, player: "4" };
  it("hold over a reading, and move the other player with them", () => {
    expect(players(wrong, { ...empty, marks: [mark] })).toEqual(["8", "4", "4", "8"]);
    const c = carry(wrong, { ...empty, marks: [mark] });
    expect(tagIndex(c, squadTags(c, empty))(JOB, 1, 72)).toMatchObject({ player: "4", how: "you", sure: true });
    // Taking the answer back restores what the app said.
    expect(players(wrong)).toEqual(["8", "4", "8", "4"]);
  });
  it("can say it is not one of ours, or somebody whose number was never read", () => {
    const d = doc([{ from_s: 0, to_s: 60, votes: { "8": 4 } }, { from_s: 0, to_s: 60, a: at(40), b: at(40) }]);
    expect(players(d, { ...empty, marks: [{ job_id: JOB, track: 2, time_s: 5, player: null }] })[1]).toBeNull();
    expect(players(d, { ...empty, marks: [{ job_id: JOB, track: 2, time_s: 5, player: "x1" }] })[1]).toBe("x1");
  });
  it("asks about the longest unsure stretch first, offering only players who are not elsewhere", () => {
    const d = doc([
      { from_s: 0, to_s: 60, votes: { "8": 4 } }, { from_s: 0, to_s: 300, a: at(30), b: at(30), votes: { "4": 4 }, reads: [[1, 4, 0.9], [299, 4, 0.9]] },
      { from_s: 100, to_s: 120, a: at(50), b: at(50) }, { from_s: 130, to_s: 290, a: at(20), b: at(20) },
    ]);
    const asked = questions(carry(d, empty));
    expect(asked[0].track).toBe(4);
    expect(asked[0].options).toContain("8"); expect(asked[0].options).not.toContain("4");
    const answered = { ...empty, marks: [{ job_id: JOB, track: 4, time_s: asked[0].time_s, player: "8" }] };
    expect(questions(carry(d, answered)).some(q => q.track === 4 && q.time_s === asked[0].time_s)).toBe(false);
  });
});

describe("substitutions", () => {
  const change = (gap: number) => doc([
    { from_s: 0, to_s: 300, b: at(30, 1), votes: { "7": 5 } }, { from_s: 0, to_s: 590, a: at(40), b: at(40), votes: { "4": 5 } },
    { from_s: 310, to_s: 590, a: at(30, 1), votes: { "14": 5 } }, { w: 1, track: 1, from_s: 6 + gap, to_s: 400, votes: { "7": 5 } },
  ]);
  it("offers one player off and another on at the change, once", () => {
    const d = change(200);
    const subs = substitutions(carry(d, empty), empty);
    expect(subs).toHaveLength(1);
    expect(subs[0]).toMatchObject({ off: "7", on: "14" });
    expect(subs[0].time_s).toBeGreaterThan(299); expect(subs[0].time_s).toBeLessThan(311);
    expect(substitutions(carry(d, empty), { ...empty, subs: [subs[0]] })).toHaveLength(0);
  });
  it("does not call two players lost for a minute or two a substitution", () => {
    // Leamington, 27:08: 11 lost for 114 s as 8 was found again after 70 s.
    const d = doc([{ from_s: 0, to_s: 200, votes: { "11": 5 } }, { from_s: 314, to_s: 590, votes: { "11": 5 } },
      { from_s: 0, to_s: 125, a: at(40), b: at(40), votes: { "8": 5 } }, { from_s: 195, to_s: 590, a: at(40), b: at(40), votes: { "8": 5 } }]);
    expect(substitutions(carry(d, empty), empty)).toEqual([]);
  });
  it("does not call a player hidden for a few seconds a substitution", () => {
    const d = doc([{ from_s: 0, to_s: 300, votes: { "7": 5 } }, { from_s: 308, to_s: 590, votes: { "7": 5 } }, { from_s: 0, to_s: 590, a: at(40), b: at(40), votes: { "14": 5 } }]);
    expect(substitutions(carry(d, empty), empty)).toEqual([]);
  });
  it("keeps a player you took off out of stretches with no reading", () => {
    const d = doc([{ from_s: 0, to_s: 100, votes: { "7": 5 } }, { from_s: 104, to_s: 160 }]);
    expect(players(d)).toEqual(["7", "7"]);
    expect(players(d, { ...empty, subs: [{ time_s: 102, off: "7", on: "14" }] })[1]).not.toBe("7");
  });
});

describe("tags", () => {
  const d = doc([
    { from_s: 0, to_s: 590, keeper: true }, { from_s: 0, to_s: 300, a: at(30), b: at(30), votes: { "11": 5 } }, { from_s: 0, to_s: 590, votes: { "4": 5 } },
    { from_s: 310, to_s: 590, a: at(30), b: at(30), votes: { "6": 5 } },
  ]);
  it("gives the keeper 1, those who started 2 upwards by shirt, then substitutes", () => {
    expect([...squadTags(carry(d, empty), empty)]).toEqual([["gk", 1], ["4", 2], ["11", 3], ["6", 4]]);
  });
  it("keeps the numbers you have already used, whoever turns up later", () => {
    const kept = { ...empty, tags: [{ player: "11", tag: 2 }, { player: "4", tag: 3 }] };
    expect([...squadTags(carry(d, kept), kept)].sort((a, b) => a[1] - b[1])).toEqual([["gk", 1], ["11", 2], ["4", 3], ["6", 4]]);
  });
  it("finds a track's tag at a moment, and none where there is nobody", () => {
    const find = tagIndex(carry(d, empty), squadTags(carry(d, empty), empty));
    expect(find(JOB, 2, 100)).toMatchObject({ player: "11", tag: 3 });
    expect(find(JOB, 2, 400)).toBeNull(); expect(find(LATER, 2, 100)).toBeNull();
  });
});

it("refuses a file of another shape", () => {
  expect(isSquadTracks(doc([{ from_s: 0, to_s: 1 }]))).toBe(true);
  expect(isSquadTracks({ version: 2 })).toBe(false); expect(isSquadTracks(null)).toBe(false);
});
