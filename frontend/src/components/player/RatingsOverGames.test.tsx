import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { baselinesFrom, NO_COUNTS, rate, type Position, type Rated } from "../../lib/matchRating";
import type { NamedRating } from "../../lib/matchRatings";
import { RatingsOverGamesView, type RatedGame } from "./RatingsOverGames";

/* Spec 2570 (owner, 31 December 2026): "add ratings over all games to My Player". Player Tags accounts only. */

const game = (minutes: number, counts: Partial<typeof NO_COUNTS> = {}) => ({ minutes, counts: { ...NO_COUNTS, ...counts } });
const base = baselinesFrom((["midfielder", "striker"] as Position[]).flatMap(position =>
  Array.from({ length: 10 }, (_, i) => ({ position, game: game(50, { passes: 5 + i, shots: i % 2 }) }))));
const named = (rating: NamedRating["rating"], questions = 0): NamedRating =>
  ({ rating, player: "9", stretches: [{ from_s: 0, position: "striker" }], chosen: questions === 0, format: 7, questions });
const scored = rate(game(50, { goals: 2, shots: 4, passes: 9 }), "striker", base) as Rated, quiet = rate(game(50, { passes: 6 }), "striker", base) as Rated;
const games: RatedGame[] = [
  { id: "a", title: "vs Studley", date: "20 Dec 2026", rated: named(scored) },
  { id: "b", title: "vs Sutton", date: "13 Dec 2026", rated: named(quiet, 1) },
  { id: "c", title: "vs Stratford", date: "6 Dec 2026", rated: named({ none: "short" }) },
  { id: "d", title: "vs Leamington", date: "29 Nov 2026", rated: null },
];
const shown = (props: Partial<Parameters<typeof RatingsOverGamesView>[0]> = {}) =>
  render(<MemoryRouter><RatingsOverGamesView first="Sam" name="Sam Example" games={games} started onStart={vi.fn()} {...props} /></MemoryRouter>);

describe("Sam's ratings over all games", () => {
  it("are worked out only when asked: a few seconds a match", () => {
    const onStart = vi.fn();
    shown({ started: false, onStart });
    expect(screen.queryByText(/Average/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Work out Sam’s ratings in 4 matches" }));
    expect(onStart).toHaveBeenCalled();
  });
  it("give the average and best of the games rated, and leave out one too short to rate", () => {
    shown();
    const sum = screen.getByRole("group", { name: "Over all games" });
    const mean = Math.round((scored.rating + quiet.rating) / 2 * 10) / 10;
    expect(within(sum).getByText(mean.toFixed(1))).toBeTruthy();
    expect(within(sum).getByText(scored.rating.toFixed(1))).toBeTruthy();
    expect(within(sum).getByText(/2 games rated/)).toBeTruthy();
    expect(screen.getByText("Seen too little to rate")).toBeTruthy();
    expect(screen.getByRole("status")).toHaveTextContent(/1 match/);
  });
  it("show each game's working, and send a position to settle to Player Tags", () => {
    shown();
    fireEvent.click(screen.getByRole("button", { name: /vs Studley/ }));
    expect(screen.getByRole("region", { name: "How Sam's rating was worked out" })).toBeTruthy();
    const sutton = screen.getByRole("listitem", { name: "vs Sutton" });
    expect(within(sutton).getByRole("link", { name: /Settle it in Player Tags/ })).toHaveAttribute("href", "/player-tags?match=b");
  });
});
