import { describe, expect, it } from "vitest";
import type { MatchPlayers } from "../components/analysed/matchPlayers";
import type { AppTag } from "./appMatch";
import { baselinesFrom, NO_COUNTS, rateStretches, type Position, type Rated } from "./matchRating";
import { keptRatings, matchRatings, namedFromKept, namedRating, ratingSummary } from "./matchRatings";

/* Spec 2570: My Player's ratings over all games. A player named in a match is rated for it the same way Player Tags
 * rates him; one named on two of the app's numbers in a match is one player for the whole of it. */

const game = (minutes: number, counts: Partial<typeof NO_COUNTS> = {}) => ({ minutes, counts: { ...NO_COUNTS, ...counts } });
const base = baselinesFrom((["centre_back", "midfielder", "striker"] as Position[]).flatMap(position =>
  Array.from({ length: 10 }, (_, i) => ({ position, game: game(50, { passes: 5 + i, won: i % 3, shots: i % 2, goals: position === "striker" ? i % 2 : 0 }) }))));
const tag = (time_s: number) => ({ time_s }) as AppTag;
// 9 for the first 20 minutes, then the same boy as x1: a goal and three passes as 9, two passes as x1.
const found = {
  credits: { lines: [{ player: "9", goals: [tag(300)], passes: [tag(100), tag(200), tag(400)] }, { player: "x1", passes: [tag(1500), tag(1700)] }] },
  seconds: new Map([["9", 1200], ["x1", 1500]]), spells: new Map([["9", [[0, 1200]]], ["x1", [[1300, 2800]]]]),
} as unknown as MatchPlayers;
const striker = [{ from_s: 0, position: "striker" as const }];

describe("a named player's rating for a game", () => {
  it("is Player Tags' own rating where the name is on one number", () => {
    const one = namedRating(found, [], ["9"], { "9": striker }, {}, base);
    expect(one.rating).toEqual(matchRatings(found, [], ["9"], { "9": striker }, {}, base).players[0].rating);
    expect(one.chosen).toBe(true);
  });
  it("puts together every number carrying the name", () => {
    const both = namedRating(found, [], ["9", "x1"], { "9": striker, x1: striker }, {}, base);
    expect((both.rating as Rated).minutes).toBe(45);
    expect(both.rating).toEqual(rateStretches([{ position: "striker", game: game(20, { goals: 1, passes: 3 }) }, { position: "striker", game: game(25, { passes: 2 }) }], base));
    // The positions shown are those of the number seen longest.
    expect(both.player).toBe("x1");
  });
  it("is not chosen while any of its numbers has only the app's guess", () => {
    expect(namedRating(found, [], ["9", "x1"], { "9": striker }, {}, base).chosen).toBe(false);
  });
});

describe("a match's ratings kept on the server (spec 2580)", () => {
  // Owner, 1 January 2027: "work out the player ratings for every player for every match analysed and store this".
  const kept = keptRatings(found, [], ["9", "x1"], { "9": striker }, { x1: [900] }, 7);
  it("rate a named player as working it out on the page does, from what was kept alone", () => {
    const stored = JSON.parse(JSON.stringify(kept));
    for (const ids of [["9"], ["x1"], ["9", "x1"]])
      expect(namedFromKept(stored, ids, base)).toEqual(namedRating(found, [], ids, { "9": striker }, { x1: [900] }, base, 7));
  });
  it("keep each number's positions, whether somebody chose them, and how many a side", () => {
    expect(kept.players["9"]).toMatchObject({ stretches: striker, chosen: true, seconds: 1200 });
    expect(kept.players.x1).toMatchObject({ stretches: [], chosen: false });
    expect(kept.format).toBe(7);
  });
  it("rate nobody the match does not have", () => {
    expect(namedFromKept(kept, ["77"], base).rating).toEqual({ none: "nothing" });
  });
});

describe("ratings over all games", () => {
  it("averages the games rated, with the best, and leaves out the ones too short to rate", () => {
    const r = (rating: number) => ({ rating } as Rated);
    expect(ratingSummary([r(6.4), r(7.2), { none: "short" }, r(8.1)])).toEqual({ games: 3, average: 7.2, best: 8.1 });
    expect(ratingSummary([{ none: "short" }])).toEqual({ games: 0, average: null, best: null });
  });
});
