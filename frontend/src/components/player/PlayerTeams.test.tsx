import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import type { PlayerProfile } from "../../api/types";
import { PlayerCard } from "./PlayerCard";
import { ProfilePanel } from "./ProfilePanel";

// Spec 1840: more than one team on a player, and every team's crest on the card.
const player: PlayerProfile = {
  id: 5, display_name: "Sam Example", shirt_number: "7", position: null, photo_url: null, is_primary: true, club_name: "Riverside Juniors", clubs: ["Riverside Juniors", "Hill Town"],
  totals: { matches: 0, moments: 0, unwatched: 0, favourites: 0 }, categories: [], teams: [], per_match: [], teammates: [], first_match_date: null, latest_match_date: null,
};
function panel(p: PlayerProfile, more: { found?: string[] } = {}) {
  const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(p), { status: 200, headers: { "Content-Type": "application/json" } }));
  vi.stubGlobal("fetch", fetchMock);
  render(<QueryClientProvider client={new QueryClient()}><ProfilePanel player={p} {...more} /></QueryClientProvider>);
  return () => JSON.parse(String(fetchMock.mock.calls[0][1]!.body));
}
afterEach(() => vi.unstubAllGlobals());

it("adds a second team and saves both, the first as Plays for", async () => {
  const sent = panel({ ...player, clubs: ["Riverside Juniors"] });
  await userEvent.click(screen.getByRole("button", { name: /Edit/ }));
  await userEvent.click(screen.getByRole("button", { name: "Add another team" }));
  await userEvent.type(screen.getByLabelText("Team 2"), "Hill Town");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(sent()).toMatchObject({ club_name: "Riverside Juniors", clubs: ["Riverside Juniors", "Hill Town"] });
});
it("removes a team", async () => {
  const sent = panel(player);
  await userEvent.click(screen.getByRole("button", { name: /Edit/ }));
  await userEvent.click(screen.getByRole("button", { name: "Remove Riverside Juniors" }));
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(sent()).toMatchObject({ club_name: "Hill Town", clubs: ["Hill Town"] });
});
it("stops at four teams", async () => {
  panel({ ...player, clubs: ["A", "B", "C"] });
  await userEvent.click(screen.getByRole("button", { name: /Edit/ }));
  await userEvent.click(screen.getByRole("button", { name: "Add another team" }));
  expect(screen.getByLabelText("Team 4")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Add another team" })).toBeNull();
});
it("lists every team saved", () => {
  panel(player);
  const region = screen.getByRole("region", { name: "Teams and numbers" });
  expect(within(region).getByText("Riverside Juniors")).toBeInTheDocument();
  expect(within(region).getByText("Hill Town")).toBeInTheDocument();
});
it("shows teams found from the player's matches as found, and keeps them when asked", async () => {
  const sent = panel({ ...player, club_name: null, clubs: [] }, { found: ["Hill Town", "Ash"] });
  expect(screen.getByText(/Found from the matches Sam is named in/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Keep these teams" }));
  expect(sent()).toEqual({ club_name: "Hill Town", clubs: ["Hill Town", "Ash"] });
});
it("offers nothing to keep once teams are saved", () => {
  panel(player, { found: [] });
  expect(screen.queryByRole("button", { name: "Keep these teams" })).toBeNull();
});

it("puts every team's crest on the card, and initials where one has no crest", () => {
  render(<PlayerCard player={player} />);
  const card = within(screen.getByRole("figure"));
  expect(card.getByRole("img", { name: "Riverside Juniors crest" })).toHaveAttribute("src", "/api/team-logo?name=Riverside%20Juniors");
  fireEvent.error(card.getByRole("img", { name: "Hill Town crest" }));
  expect(card.getByRole("img", { name: "Hill Town crest" })).toHaveTextContent("HT");
});
it("leaves a card with one team and no crest as it was", () => {
  render(<PlayerCard player={{ ...player, clubs: ["Hill Town"], club_name: "Hill Town" }} />);
  fireEvent.error(screen.getByRole("img", { name: "Hill Town crest" }));
  expect(screen.queryByRole("img", { name: "Hill Town crest" })).toBeNull();
});
