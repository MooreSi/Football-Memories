import { describe, expect, it } from "vitest";
import { carry, questions, squadTags, tagIndex, type SquadLink, type SquadMark, type SquadPiece, type SquadReview, type SquadTracks } from "./squadNumbers";
import { canTeach, teach } from "./squadTeach";

/** Spec 1500: your answers teach the app what each player looks like. A made-up match: nobody's number is
 *  read, and each player is a place among four numbers that their pictures scatter around. */
const JOB = "a".repeat(32), DIMS = 4, STEP = 1 / 12;
const LOOKS: Record<string, number[]> = { "4": [6, 0, 0, 0], "8": [-6, 0, 0, 0], "11": [0, 6, 0, 0], "16": [0, -6, 0, 0], shade: [0, 0, 6, 0], sun: [0, 0, -6, 0] };
type Who = { who: string; from_s: number; to_s: number; track?: number; x?: number; near?: boolean };
/** Steady, repeatable noise of about 1 in every direction. */
const wobble = (n: number) => Math.sin(n * 12.9898) * 1.4;

function match(stretches: (Who | Who[])[], links: SquadLink[] = []): SquadTracks {
  const bytes: number[] = [];
  const pieces = stretches.map((given, id): SquadPiece => {
    const parts = [given].flat(), t: number[] = [], first = bytes.length / DIMS;
    for (const s of parts) for (let at = s.from_s; at < s.to_s; at += 0.5) { t.push(at); LOOKS[s.who].forEach((v, d) => bytes.push(Math.round((v + wobble(bytes.length + d)) / STEP))); }
    const x = parts[0].x ?? 10, clear = (parts[0].near ? "0" : "1").repeat(t.length);
    return { id, w: 0, track: parts[0].track ?? id + 1, from_s: parts[0].from_s, to_s: parts[parts.length - 1].to_s, a: [x, 20], b: [x, 20], keeper: false, votes: {}, reads: [], pics: { first, t, clear }, plain: parts[0].near ? [] : t.filter((_, i) => i % 4 === 2) };
  });
  return { version: 1, pitch: { length_m: 60, width_m: 40 }, outfield: 6, windows: [{ job_id: JOB, offset_s: 0, duration_s: 900, read: false }], pieces, links,
    album: { dims: DIMS, step: STEP, spread: [12, 12, 12, 12], data: btoa(String.fromCharCode(...bytes.map(b => b & 255))) } };
}
const says = (track: number, time_s: number, player: string | null): SquadMark => ({ job_id: JOB, track, time_s, player });
const review = (marks: SquadMark[]): SquadReview => ({ marks, subs: [], tags: [] });
const tagged = (d: SquadTracks, marks: SquadMark[]) => { const c = carry(teach(d, marks), review(marks)), find = tagIndex(c, squadTags(c, review(marks))); return (track: number, t: number) => find(JOB, track, t); };
const s = (who: string, from_s: number, to_s: number, x = 10): Who => ({ who, from_s, to_s, x });
/** Two players, seen twice each with a minute out of sight between. */
const twice = () => match([s("4", 0, 60), s("8", 0, 60, 30), s("8", 120, 180, 30), s("4", 120, 180)]);

describe("your answers teach what each player looks like", () => {
  it("one answer a player names them wherever they are seen, with no shirt number read", () => {
    const at = tagged(twice(), [says(1, 30, "4"), says(2, 30, "8")]);
    for (const t of [125, 150, 175]) { expect(at(3, t)).toMatchObject({ player: "8", sure: true }); expect(at(4, t)).toMatchObject({ player: "4", sure: true }); }
    // Negative control: without the pictures the same answers say nothing sure of the second time.
    const { album: _, ...blind } = twice();
    expect(tagged(blind, [says(1, 30, "4"), says(2, 30, "8")])(3, 150)?.sure).not.toBe(true);
  });
  it("takes any name an answer gives, a player without a number too", () => {
    expect(tagged(twice(), [says(1, 30, "x1"), says(2, 30, "8")])(4, 150)).toMatchObject({ player: "x1", sure: true });
  });
  it("is not sure of somebody it has never been shown", () => {
    const d = match([s("4", 0, 60), s("8", 0, 60, 30), s("11", 120, 180, 20)]);
    expect(tagged(d, [says(1, 30, "4"), says(2, 30, "8")])(3, 150)?.sure).not.toBe(true);
  });
  it("learns who is not one of ours, and gives them no number elsewhere", () => {
    const d = match([s("4", 0, 60), s("16", 0, 60, 30), s("16", 120, 180, 30)]);
    expect(tagged(d, [says(1, 30, "4"), says(2, 30, null)])(3, 150)).toBeNull();
  });
  it("learns our goalkeeper too, when a track of ours turns out to be them", () => {
    const d = match([s("4", 0, 60), s("16", 0, 60, 30), s("16", 120, 180, 30), s("4", 120, 180)]);
    const at = tagged(d, [says(1, 30, "4"), says(2, 30, "gk")]);
    for (const [track, t] of [[2, 30], [3, 150]]) expect(at(track, t)).toMatchObject({ player: "gk", sure: true });
    expect(at(4, 150)).toMatchObject({ player: "4", sure: true });
    // Negative control: with the goalkeeper already found elsewhere at that moment, it is not a second one.
    d.pieces.push({ ...d.pieces[2], id: 4, track: 9, keeper: true, pics: undefined, a: [2, 20], b: [2, 20] });
    expect(tagged(d, [says(1, 30, "4"), says(2, 30, "gk")])(3, 150)).toBeNull();
  });
  it("lets an answer speak only for the seconds around it", () => {
    // One stretch the worker did not cut: 8 at first, 4 for the last while, asked about at its end.
    const d = match([[s("8", 0, 60), s("4", 60, 90)], s("8", 120, 180), s("4", 120, 180, 30)]);
    const at = tagged(d, [says(1, 85, "4")]);
    expect(at(3, 150)).toMatchObject({ player: "4", sure: true }); expect(at(2, 150)?.sure).not.toBe(true);
  });
  it("knows a player in sun and in shade once both were answered", () => {
    const d = match([s("sun", 0, 60), s("8", 0, 60, 30), s("shade", 100, 160), s("sun", 200, 260), s("shade", 300, 360), s("8", 300, 360, 30)]);
    const at = tagged(d, [says(1, 30, "4"), says(2, 30, "8"), says(3, 130, "4")]);
    for (const [track, t] of [[4, 230], [5, 330]]) expect(at(track, t)).toMatchObject({ player: "4", sure: true });
  });
  it("changes the tag where the track goes over to another player", () => {
    const d = match([s("4", 0, 60), s("8", 0, 60, 30), [s("4", 100, 140), s("8", 140, 180)]]);
    const at = tagged(d, [says(1, 30, "4"), says(2, 30, "8")]);
    expect(at(3, 115)?.player).toBe("4"); expect(at(3, 165)?.player).toBe("8");
  });
  it("lets shirt numbers and answers teach together", () => {
    const d = twice(); d.pieces[0] = { ...d.pieces[0], votes: { "4": 4 }, reads: [[10, 4, 0.9], [40, 4, 0.9]] };
    const at = tagged(d, [says(2, 30, "8")]);
    expect(at(4, 150)).toMatchObject({ player: "4", sure: true }); expect(at(3, 150)).toMatchObject({ player: "8", sure: true });
  });
  it("does nothing to a match without pictures, or before anybody is known", () => {
    const { album: _, ...blind } = twice(), whole = twice();
    expect(canTeach(blind)).toBe(false); expect(teach(blind, [says(1, 30, "4")])).toBe(blind);
    expect(canTeach(whole)).toBe(true); expect(teach(whole, [])).toBe(whole);
  });
});

describe("the questions that teach the most", () => {
  const five = () => match([s("4", 0, 60), s("8", 0, 60, 30), s("8", 120, 180, 30), s("8", 240, 300, 30), s("4", 240, 300)]);
  const ask = (d: SquadTracks, marks: SquadMark[]) => questions(carry(teach(d, marks), review(marks))).filter(q => q.teaches);
  it("asks once for each player, first the one there is most of", () => {
    const asked = ask(five(), []);
    expect(asked).toHaveLength(2);
    expect([2, 3, 4]).toContain(asked[0].track); expect([1, 5]).toContain(asked[1].track);
    expect(asked[0].teaches).toBeGreaterThan(150);
  });
  it("asks only for whoever is still unknown after an answer", () => {
    const asked = ask(five(), [says(3, 150, "8")]);
    expect(asked).toHaveLength(1); expect([1, 5]).toContain(asked[0].track);
    expect(ask(five(), [says(3, 150, "8"), says(1, 30, "4")])).toEqual([]);
  });
  it("does not ask about a short scrap of track while there is a better one", () => {
    const d = match([s("4", 0, 8), s("4", 20, 80), s("8", 0, 60, 30)]);
    expect(ask(d, []).map(q => q.track).sort()).toEqual([2, 3]);
  });
  it("asks in the part you have open when that teaches nearly as much", () => {
    const d = five(), other = "b".repeat(32);
    d.windows.push({ job_id: other, offset_s: 900, duration_s: 900, read: false });
    for (const p of d.pieces.slice(2)) p.w = 1;
    for (const here of [JOB, other]) expect(questions(carry(d, review([])), 8, here).filter(q => q.teaches).map(q => q.job_id)).toEqual([here, here]);
  });
  it("never asks about a moment with somebody close by", () => {
    const d = five(), crowded = match([{ ...s("4", 0, 200), near: true }, s("8", 0, 60, 30)]);
    expect(ask(crowded, []).map(q => q.track)).toEqual([2]);
    for (const q of ask(d, [])) expect(d.pieces[q.track - 1].plain).toContain(q.time_s);
  });
});
