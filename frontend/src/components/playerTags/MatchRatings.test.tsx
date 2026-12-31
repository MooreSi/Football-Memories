import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { baselinesFrom, NO_COUNTS, rate, type Position, type Rated } from "../../lib/matchRating";
import { MatchFormat } from "./MatchFormat";
import { PositionQuestions, whoIs } from "./PositionQuestions";
import { RatingBreakdown } from "./RatingBreakdown";
import { RosterRating } from "./RosterRating";

/* Spec 2550: in Player Tags somebody settles where each player played, and sees how each rating was worked out. */

const game = (minutes: number, counts: Partial<typeof NO_COUNTS> = {}) => ({ minutes, counts: { ...NO_COUNTS, ...counts } });
const base = baselinesFrom((["centre_back", "midfielder", "striker"] as Position[]).flatMap(position =>
  Array.from({ length: 10 }, (_, i) => ({ position, game: game(50, { passes: 5 + i, won: i % 3, shots: i % 2 }) }))));
const rated = rate(game(50, { goals: 1, shots: 3, onTarget: 2, passes: 9, won: 2 }), "striker", base) as Rated;

describe("a position question", () => {
  const q = { player: "9", at_s: 1500, from: "striker" as const, to: "midfielder" as const };
  it("yes saves the move from that moment and settles the question", () => {
    const onAnswer = vi.fn();
    render(<PositionQuestions questions={[q]} called={() => "Sam"} saving={false} stretchesOf={() => [{ from_s: 0, position: "striker" }]} onWatch={vi.fn()} onAnswer={onAnswer} />);
    fireEvent.click(screen.getByRole("button", { name: "Yes, midfielder from 25:00" }));
    expect(onAnswer).toHaveBeenCalledWith("9", 1500, [{ from_s: 0, position: "striker" }, { from_s: 1500, position: "midfielder" }]);
  });
  it("no settles it without a move, and watch goes to the moment", () => {
    const onAnswer = vi.fn(), onWatch = vi.fn();
    render(<PositionQuestions questions={[q]} called={() => "Sam"} saving={false} stretchesOf={() => []} onWatch={onWatch} onAnswer={onAnswer} />);
    fireEvent.click(screen.getByRole("button", { name: "No, stayed striker" }));
    expect(onAnswer).toHaveBeenCalledWith("9", 1500, null);
    fireEvent.click(screen.getByRole("button", { name: "Watch Sam from 25:00" }));
    expect(onWatch).toHaveBeenCalledWith(1500);
  });
});

describe("the position at kick-off", () => {
  it("choosing one keeps the changes later in the match", () => {
    const onChoose = vi.fn();
    const entry = { player: "9", chosen: false, rating: rated, stretches: [{ from_s: 0, position: "striker" as const }, { from_s: 1500, position: "midfielder" as const }] };
    render(<RosterRating entry={entry} called="Sam" saving={false} onChoose={onChoose} />);
    expect(screen.getByText(/the app.s guess/i)).toBeTruthy();
    fireEvent.change(screen.getByRole("combobox", { name: "Position at kick-off for Sam" }), { target: { value: "winger" } });
    expect(onChoose).toHaveBeenCalledWith([{ from_s: 0, position: "winger" }, { from_s: 1500, position: "midfielder" }]);
  });
});

describe("how a rating was worked out", () => {
  it("shows the rows, and they add up to the rating from 6.5", () => {
    render(<RatingBreakdown rated={rated} stretches={[{ from_s: 0, position: "striker" }]} chosen called="Sam" />);
    const table = screen.getByRole("table"), cells = within(table).getAllByRole("row").slice(2, -1);
    const effects = cells.map(r => r.lastElementChild?.textContent ?? "").filter(t => /^[+−]?\d/.test(t)).map(t => Number(t.replace("−", "-").replace("+", "")));
    expect(Math.round((6.5 + effects.reduce((a, b) => a + b, 0)) * 10) / 10).toBe(rated.rating);
    expect(within(table).getByText("Goals")).toBeTruthy();
    expect(screen.getByText(/Everybody starts at 6.5/)).toBeTruthy();
    expect(screen.getAllByText(rated.rating.toFixed(1)).length).toBeGreaterThan(0);
  });
});

describe("how many a side", () => {
  it("asks when the app is unsure, and saves the answer", () => {
    const onChoose = vi.fn();
    render(<MatchFormat format={{ players: 7, chosen: false, sure: false, seen: 6 }} saving={false} onChoose={onChoose} />);
    expect(screen.getByRole("region", { name: "How many a side?" })).toHaveTextContent(/6 of ours/);
    fireEvent.click(screen.getByRole("button", { name: "7v7" }));
    expect(onChoose).toHaveBeenCalledWith(7);
  });
  it("says what the app counted when sure, and can be changed", () => {
    const onChoose = vi.fn();
    render(<MatchFormat format={{ players: 7, chosen: false, sure: true, seen: 7 }} saving={false} onChoose={onChoose} />);
    expect(screen.queryByRole("button", { name: "7v7" })).toBeNull();
    expect(screen.getByText(/7v7, from the 7 of ours/)).toBeTruthy();
    fireEvent.change(screen.getByRole("combobox", { name: "Players a side" }), { target: { value: "9" } });
    expect(onChoose).toHaveBeenCalledWith(9);
  });
  it("shows a chosen size as chosen, and the app's count can be put back", () => {
    const onChoose = vi.fn();
    render(<MatchFormat format={{ players: 9, chosen: true, sure: true, seen: 7 }} saving={false} onChoose={onChoose} />);
    expect(screen.getByText(/9v9, as you chose/)).toBeTruthy();
    fireEvent.change(screen.getByRole("combobox", { name: "Players a side" }), { target: { value: "" } });
    expect(onChoose).toHaveBeenCalledWith(null);
  });
});

it("the working says which size of game it was compared with", () => {
  const sevens = baselinesFrom((["midfielder"] as Position[]).flatMap(position => Array.from({ length: 10 }, (_, i) => ({ position, format: 7, game: game(50, { passes: 5 + i }) }))));
  render(<RatingBreakdown rated={rate(game(50, { passes: 9 }), "midfielder", sevens, 7) as Rated} stretches={[{ from_s: 0, position: "midfielder" }]} chosen={false} called="Sam" />);
  expect(screen.getByText(/10 games at the position, all 7v7/)).toBeTruthy();
});

it("a question names the player by name, else by shirt, never by the app's own number", () => {
  expect(whoIs("9", 2, "Sam")).toBe("Sam");
  expect(whoIs("9", 2)).toBe("Shirt 9");
  expect(whoIs("gk", 1)).toBe("The goalkeeper");
  expect(whoIs("x1", 12)).toBe("No. 12, shirt not read");
});
