import { screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { AnalysedRecord } from "../../api/analysedMatches";
import { creditPlayers } from "../../lib/playerCredits";
import { renderWithProviders } from "../../test/render";
import { LibraryPlayerStats } from "../analysed/LibraryPlayerStats";
import type { MatchPlayers } from "../analysed/matchPlayers";

// Spec 1720: where a wrong number is seen (Player Stats), an account with the switch is one click from putting it right.
vi.mock("../../api/hostedFlag", () => ({ HOSTED: true }));
afterEach(() => vi.unstubAllGlobals());
const ID = "e".repeat(32);
const found: MatchPlayers = { credits: creditPlayers([], () => null), share: 0.9, learns: true, tags: new Map([["4", 2]]), seconds: new Map([["4", 1500]]), tagAt: () => null, oursAt: () => true, by: new Map(), run: "r".repeat(32),
  movement: new Map(), spots: [], links: [] };
function show(player_tags: boolean) {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => url === "/_portal/api/me" ? Response.json({ csrf_token: "c", role: "user", stage: "full", email: "lambro@example.test", player_tags }) : Response.json({ names: {}, used: [] })));
  renderWithProviders(<LibraryPlayerStats match={{ id: "m", record: { id: ID, mine: false, shared_by: "Pat Owner" } as AnalysedRecord }} found={found} onSeek={() => undefined} />);
}

it("links Player Stats to this match in Player Tags for an account with the switch", async () => {
  show(true);
  expect(await screen.findByRole("link", { name: "Correct the numbers" })).toHaveAttribute("href", `/player-tags?match=${ID}`);
});
it("shows no such link without the switch", async () => {
  show(false);
  expect(await screen.findByText(/Sure who is who 90%/)).toBeInTheDocument();
  await new Promise(r => setTimeout(r, 30));
  expect(screen.queryByRole("link", { name: "Correct the numbers" })).toBeNull();
});
