import { describe, expect, it } from "vitest";
import { baselinesFrom, NO_COUNTS, rate, rateStretches, suggestPosition, type Baselines, type Counts, type PlayerGame, type Position, type Rated } from "./matchRating";

/* Spec 2550: a match rating out of 10 for each of our players, judged against the position they played. A defender is
 * not expected to score; a striker is. Each stat counts for as much as the app's film checks say it can be trusted. */

const game = (minutes: number, counts: Partial<Counts> = {}): PlayerGame => ({ minutes, counts: { ...NO_COUNTS, ...counts } });
const each = <T,>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i));
// A league of plain matches: every position sees a little of everything, 50 minutes each, with some spread.
const league = (): { game: PlayerGame; position: Position }[] => (["goalkeeper", "centre_back", "full_back", "midfielder", "winger", "striker"] as Position[])
  .flatMap(position => each(12, i => ({ position, game: game(50, { passes: 6 + (i % 5), won: 1 + (i % 3), shots: i % 3, saves: position === "goalkeeper" ? 2 + (i % 3) : 0, against: i % 2 }) })));
const BASE: Baselines = baselinesFrom(league());

const ratingOf = (g: PlayerGame, position: Position, base: Baselines = BASE) => {
  const r = rate(g, position, base);
  if (!("rating" in r)) throw new Error(`no rating: ${r.none}`);
  return r;
};

describe("a match rating judged by position", () => {
  it("an average game for the position is the starting point, 6.5", () => {
    const average = game(50, { passes: 8, won: 2, shots: 1, against: 0.5 });
    expect(ratingOf(average, "midfielder").rating).toBeCloseTo(6.5, 0);
  });

  it("goals lift a striker above 6.5, and a striker with nothing falls below it but not under 5", () => {
    expect(ratingOf(game(50, { goals: 2, shots: 4, onTarget: 3 }), "striker").rating).toBeGreaterThan(7);
    const quiet = ratingOf(game(50), "striker").rating;
    expect(quiet).toBeLessThan(6.5);
    expect(quiet).toBeGreaterThanOrEqual(5);
  });

  it("winning the ball back counts for more from a defender than from a striker", () => {
    const busy = game(50, { won: 3, passes: 8 });
    const row = (p: Position) => ratingOf(busy, p).rows.find(r => r.stat === "won")!;
    // Below the half-point limit for rough stats, so the comparison is of the points themselves.
    expect(row("centre_back").capped || row("striker").capped).toBe(false);
    expect(row("centre_back").effect).toBeGreaterThan(row("striker").effect);
  });

  it("goals conceded while on the pitch cost a goalkeeper and a centre-back, and never a striker", () => {
    const leaky = game(50, { against: 4, passes: 8, won: 2 });
    const cost = (p: Position) => ratingOf(leaky, p).rows.find(r => r.stat === "against")?.effect ?? 0;
    expect(cost("goalkeeper")).toBeLessThan(0);
    expect(cost("centre_back")).toBeLessThan(0);
    expect(cost("striker")).toBe(0);
  });

  it("the rows add up to the rating, from 6.5", () => {
    for (const [g, p] of [[game(50, { goals: 1, won: 7, passes: 18, against: 2 }), "midfielder"], [game(50, { goals: 9, shots: 12, onTarget: 9 }), "striker"], [game(12), "full_back"]] as const) {
      const r = ratingOf(g, p);
      expect(Math.round((6.5 + r.rows.reduce((s, x) => s + x.shown, 0)) * 10) / 10).toBe(r.rating);
    }
  });

  it("a stat the film checks call rough moves the rating by half a point at most", () => {
    const r = ratingOf(game(50, { won: 40 }), "centre_back");
    const won = r.rows.find(x => x.stat === "won")!;
    expect(won.sure).toBe("Rough");
    expect(won.effect).toBeCloseTo(0.5, 5);
    expect(won.capped).toBe(true);
  });

  it("a player seen for less of the match is kept nearer 6.5", () => {
    const counts = { goals: 1, shots: 2, onTarget: 1, passes: 8 };
    const long = ratingOf(game(50, counts), "striker").rating, short = ratingOf(game(15, counts), "striker");
    // The same per-minute output, seen for a third of the time.
    const scaled = ratingOf(game(15, { goals: 0.3, shots: 0.6, onTarget: 0.3, passes: 2.4 }), "striker").rating;
    expect(Math.abs(scaled - 6.5)).toBeLessThan(Math.abs(long - 6.5));
    expect(short.rating).toBeGreaterThan(6.5);
  });

  it("no rating for somebody seen under ten minutes", () => {
    expect(rate(game(9, { goals: 3 }), "striker", BASE)).toEqual({ none: "short" });
  });

  it("a position with too few games to compare falls back to all outfield players, and says so", () => {
    const thin = baselinesFrom(league().filter(x => x.position !== "winger").concat(each(3, () => ({ position: "winger" as Position, game: game(50, { passes: 9 }) }))));
    expect(ratingOf(game(50, { passes: 9 }), "winger", thin).versus).toBe("outfield");
    expect(ratingOf(game(50, { passes: 9 }), "midfielder", thin).versus).toBe("position");
  });
});

describe("the position the app suggests from where somebody played", () => {
  const at = (x: number, y: number) => ({ seconds: 1200, distance_m: 2000, at: [x, y] as [number, number], heat: null });
  it("reads the keeper, deep and wide, deep and central, high and central", () => {
    expect(suggestPosition("gk", at(0.5, 0.5))).toBe("goalkeeper");
    expect(suggestPosition("4", at(0.25, 0.85))).toBe("full_back");
    expect(suggestPosition("5", at(0.25, 0.5))).toBe("centre_back");
    expect(suggestPosition("9", at(0.75, 0.5))).toBe("striker");
    expect(suggestPosition("7", at(0.7, 0.1))).toBe("winger");
    expect(suggestPosition("8", at(0.5, 0.5))).toBe("midfielder");
  });
  it("suggests nothing when the direction of play was never known", () => {
    expect(suggestPosition("8", { seconds: 1200, distance_m: 2000, at: null, heat: null })).toBeNull();
    expect(suggestPosition("8", undefined)).toBeNull();
  });
});

describe("a match played in more than one position", () => {
  it("each stretch is judged by its own position, and the rows still add up", () => {
    const up = game(25, { goals: 1, shots: 2, onTarget: 1 }), back = game(25, { won: 3, passes: 6 });
    const r = rateStretches([{ position: "striker", game: up }, { position: "centre_back", game: back }], BASE);
    if (!("rating" in r)) throw new Error("no rating");
    expect(r.parts.map(p => [p.position, p.minutes])).toEqual([["striker", 25], ["centre_back", 25]]);
    expect(r.minutes).toBe(50);
    expect(Math.round((6.5 + r.rows.reduce((s, x) => s + x.shown, 0)) * 10) / 10).toBe(r.rating);
    // A striker's balls won count for less than a centre-back's: the same 3 in the back stretch lift more than up front.
    const swapped = rateStretches([{ position: "striker", game: { ...up, counts: { ...up.counts, won: 3 } } }, { position: "centre_back", game: { ...back, counts: { ...back.counts, won: 0 } } }], BASE);
    if (!("rating" in swapped)) throw new Error("no rating");
    expect(r.rows.find(x => x.stat === "won")!.effect).toBeGreaterThan(swapped.rows.find(x => x.stat === "won")!.effect);
  });
});

describe("what each position is there to do", () => {
  // Defenders score now and then in these games, strikers more often.
  const SCORING = baselinesFrom(league().map((x, i) => ({ ...x, game: { ...x.game, counts: { ...x.game.counts, goals: x.position === "striker" ? 1 + (i % 2) : x.position === "centre_back" && i % 3 === 0 ? 1 : 0 } } })));
  it("a centre-back who scores nothing loses nothing for it, and gains when he does", () => {
    const none = ratingOf(game(50, { won: 2, passes: 8, against: 0.5 }), "centre_back", SCORING), one = ratingOf(game(50, { goals: 1, won: 2, passes: 8, against: 0.5 }), "centre_back", SCORING);
    expect(none.rows.find(r => r.stat === "goals")!.effect).toBe(0);
    expect(one.rows.find(r => r.stat === "goals")!.effect).toBeGreaterThan(0);
  });

  it("a striker who scores nothing is marked down for it", () => {
    expect(ratingOf(game(50, { passes: 8, won: 2 }), "striker", SCORING).rows.find(r => r.stat === "goals")!.effect).toBeLessThan(0);
  });

  it("a goalkeeper is only ever compared with goalkeepers", () => {
    const few = baselinesFrom([...league().filter(x => x.position !== "goalkeeper"), ...each(3, () => ({ position: "goalkeeper" as Position, game: game(50, { saves: 3, passes: 6 }) }))]);
    expect(ratingOf(game(50, { saves: 3, passes: 6 }), "goalkeeper", few).versus).toBe("position");
    const none = baselinesFrom(league().filter(x => x.position !== "goalkeeper"));
    expect(rate(game(50, { saves: 3 }), "goalkeeper", none)).toEqual({ none: "nothing" });
  });
});

describe("the same number a side", () => {
  it("is compared with games of the same format when there are enough, and with all of them otherwise", () => {
    const sevens = league().map(x => ({ ...x, format: 7 })), elevens = league().map(x => ({ ...x, format: 11, game: { ...x.game, counts: { ...x.game.counts, passes: x.game.counts.passes * 3 } } }));
    const both = baselinesFrom([...sevens, ...elevens]), g = game(50, { passes: 10, won: 2 });
    const as7 = rate(g, "midfielder", both, 7) as Rated, as11 = rate(g, "midfielder", both, 11) as Rated, few = rate(g, "midfielder", baselinesFrom([...sevens, ...elevens.slice(0, 3)]), 11) as Rated;
    expect(as7.format).toBe(7);
    expect(as11.format).toBe(11);
    expect(as11.rating).toBeLessThan(as7.rating);
    expect(few.format).toBeNull();
  });
});
