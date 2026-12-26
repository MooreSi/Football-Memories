import { describe, expect, it } from "vitest";
import { keepNumbers } from "./squadKeep";
import { KEEPER, type Carried, type SquadPiece, type SquadTracks } from "./squadNumbers";

/** Spec 1700. Pieces of track, each with who `carry` took it for, whether that is a sighting, and how badly it fits each player. */
type Draft = { track: number; from: number; to: number; who: string | null; sure?: boolean; fit?: Record<string, number>; looks?: Record<string, number> };
function kept(drafts: Draft[], players = ["4", "7", "9"], yours = new Map<number, string | null>()) {
  const pieces = drafts.map((d, id) => ({ id, w: 0, track: d.track, from_s: d.from, to_s: d.to, a: [0, 0], b: [0, 0], keeper: d.who === KEEPER, votes: {}, reads: [], looks: d.looks, views: d.looks && 20 }) as unknown as SquadPiece);
  const tracks = { windows: [{ job_id: "a".repeat(32), offset_s: 100, duration_s: 600 }], pieces } as unknown as SquadTracks;
  const chosen = new Map(drafts.map((d, id) => [id, d.who])), held = new Map(drafts.map((d, id): [number, Carried] => [id, { player: d.who, sure: d.sure ? [[d.from, d.to, "read"]] : [] }]));
  keepNumbers(tracks, chosen, yours, held, (p, k) => drafts[p.id].fit?.[k] ?? 0, players);
  return drafts.map((_, id) => chosen.get(id));
}

describe("a number stays on its track until another is seen", () => {
  it("does not give a track to a guess between two sightings of one player", () => {
    expect(kept([{ track: 1, from: 0, to: 10, who: "7", sure: true }, { track: 1, from: 10.3, to: 20, who: "4" }, { track: 1, from: 20.3, to: 24, who: null }, { track: 1, from: 24.3, to: 40, who: "7", sure: true }])).toEqual(["7", "7", "7", "7"]);
  });
  it("holds the number before the first sighting and after the last", () => {
    expect(kept([{ track: 1, from: 0, to: 10, who: "4" }, { track: 1, from: 10.3, to: 20, who: "7", sure: true }, { track: 1, from: 20.3, to: 30, who: "9" }])).toEqual(["7", "7", "7"]);
  });
  it("changes once between two players, where it fits best", () => {
    const fit = (k: string) => ({ "4": 5, "7": 5, [k]: 0 });
    expect(kept([{ track: 1, from: 0, to: 10, who: "7", sure: true }, { track: 1, from: 10.3, to: 20, who: "4", fit: fit("7") }, { track: 1, from: 20.3, to: 30, who: "7", fit: fit("4") }, { track: 1, from: 30.3, to: 40, who: "4", sure: true }])).toEqual(["7", "7", "4", "4"]);
  });
  it("starts again after a gap in the track", () => {
    expect(kept([{ track: 1, from: 0, to: 10, who: "7", sure: true }, { track: 1, from: 15, to: 25, who: "4", fit: { "7": 3, "9": 3 } }])).toEqual(["7", "4"]);
  });
  it("gives a track nobody was seen on to who is not somewhere else, or to nobody", () => {
    const other = (who: string, track: number): Draft => ({ track, from: 0, to: 40, who, sure: true });
    expect(kept([other("7", 1), { track: 2, from: 5, to: 35, who: "7", fit: { "4": 1, "9": 4 } }])).toEqual(["7", "4"]);
    expect(kept([other("7", 1), other("4", 3), other("9", 4), { track: 2, from: 5, to: 35, who: "7" }])[3]).toBeNull();
  });
  it("gives no number to somebody who looks like none of the players: their goalkeeper in a kit near ours", () => {
    const seen = (like: number): Draft[] => [{ track: 1, from: 0, to: 40, who: "7", sure: true }, { track: 2, from: 5, to: 35, who: "4", looks: { "4": like, "7": -6, "9": -6 } }];
    expect(kept(seen(-3))).toEqual(["7", null]);
    // Negative control: somebody who looks a little like 4 is 4.
    expect(kept(seen(-1))).toEqual(["7", "4"]);
  });
  it("gives the part of a track where its player is surely elsewhere to who it looks like, though no shirt was read", () => {
    const line = (elsewhere: number): Draft[] => [{ track: 1, from: 0, to: 10, who: "7", sure: true }, { track: 1, from: 10.3, to: 40, who: "7", fit: { "4": 1, "9": 4 } }, { track: 2, from: elsewhere, to: elsewhere + 20, who: "7", sure: true }];
    expect(kept(line(15))).toEqual(["7", "4", "7"]);
    // Negative controls: seen elsewhere only later, the track stays theirs; so does an answer of yours.
    expect(kept(line(45))).toEqual(["7", "7", "7"]);
    expect(kept(line(15), undefined, new Map([[1, "7"]]))).toEqual(["7", "7", "7"]);
  });
  it("leaves your answers and the goalkeeper alone", () => {
    expect(kept([{ track: 1, from: 0, to: 10, who: "7", sure: true }, { track: 1, from: 10.3, to: 20, who: "4" }, { track: 1, from: 20.3, to: 30, who: "7", sure: true }], undefined, new Map([[1, "4"]]))).toEqual(["7", "4", "7"]);
    expect(kept([{ track: 1, from: 0, to: 10, who: "7", sure: true }, { track: 2, from: 0, to: 20, who: KEEPER }])).toEqual(["7", KEEPER]);
  });
});
