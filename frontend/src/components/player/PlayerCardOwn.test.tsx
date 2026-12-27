import { render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import type { PlayerProfile } from "../../api/types";
import { PlayerCard } from "./PlayerCard";

// Spec 1730: the player's own numbers from analysed matches on the card, each block saying what it is.
const player: PlayerProfile = {
  id: 5, display_name: "Sam Example", shirt_number: "7", position: "Midfielder", club_name: null, card_style: "gold", photo_url: null,
  is_primary: true, totals: { matches: 0, moments: 0, unwatched: 0, favourites: 0 }, categories: [], teams: [], per_match: [], teammates: [],
  first_match_date: null, latest_match_date: null,
};
const counts = { goals: 3, shots: 4, onTarget: 2, assists: 1, chances: 2, passes: 21, received: 19, crosses: 0, finalThird: 6, won: 5, saves: 0 };
const cells = (card: HTMLElement) => within(within(card).getByRole("list", { name: "Own numbers" })).getAllByRole("listitem").map(li => li.textContent);

it("shows six of the player's own numbers under the team's, and says which is which", () => {
  render(<PlayerCard player={player} moments={12} games={3} caption="Team totals from Veo" own={{ matches: 2, counts }} />);
  const card = screen.getByRole("figure", { name: "Sam Example player card" });
  expect(cells(card)).toEqual(["3Goals", "4Shots", "1Assists", "21Passes", "2Chances", "5Ball won"]);
  expect(card).toHaveTextContent("Team totals from Veo");
  expect(card).toHaveTextContent("Own numbers from 2 analysed matches");
  const team = within(card).getByText("Team totals from Veo"), own = within(card).getByRole("list", { name: "Own numbers" });
  expect(team.compareDocumentPosition(own) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});
it("shows saves for a player with saves, and counts one match as one", () => {
  render(<PlayerCard player={player} caption="Team totals from Veo" own={{ matches: 1, counts: { ...counts, saves: 4 } }} />);
  const card = screen.getByRole("figure", { name: "Sam Example player card" });
  expect(cells(card)[5]).toBe("4Saves");
  expect(card).toHaveTextContent("Own numbers from 1 analysed match");
  expect(card).not.toHaveTextContent("analysed matches");
});
it("is as it was without them", () => {
  render(<PlayerCard player={player} caption="Team totals from Veo" />);
  const card = screen.getByRole("figure", { name: "Sam Example player card" });
  expect(within(card).queryByRole("list", { name: "Own numbers" })).toBeNull();
  expect(card).not.toHaveTextContent("Own numbers");
});
