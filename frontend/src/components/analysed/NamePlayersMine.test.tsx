import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import type { AnalysedRecord } from "../../api/analysedMatches";
import type { AppTag } from "../../lib/appMatch";
import { creditPlayers } from "../../lib/playerCredits";
import { renderWithProviders } from "../../test/render";
import { LibraryPlayerStats } from "./LibraryPlayerStats";
import type { MatchPlayers } from "./matchPlayers";

/* Spec 1680: the naming box offers My Player's name and says what naming somebody that does. Synthetic names only. */
const tag = (type: AppTag["type"], t: number, track: number | null, over: Partial<AppTag> = {}): AppTag => ({ id: `${type}-${t}`, type, team: "own", time_s: t, end_s: t, job_id: "a", run_time_s: t, evidence: "", track_id: track, ...over });
const credits = creditPlayers([tag("pass", 95, 1, { to_track_id: 2 })], (_, n) => ({ player: n === 1 ? "4" : "9", sure: true }));
const found: MatchPlayers = { credits, share: 0.9, learns: false, tags: new Map([["4", 2], ["9", 3]]), seconds: new Map(), tagAt: () => null, oursAt: () => true, by: new Map(), run: "r".repeat(32), movement: new Map(), spots: [], links: [] };
function show(primary: number | null, used: string[] = []) {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url === "/api/preferences") return Response.json({ primary_player_id: primary });
    if (url === "/api/players/5") return Response.json({ id: 5, display_name: "Sam Example", position: null });
    if (url.startsWith("/api/match-player-names")) return Response.json({ names: {}, used });
    return new Response("{}", { status: 404 });
  }));
  renderWithProviders(<LibraryPlayerStats match={{ id: "m", record: { id: "e".repeat(32), mine: true } as AnalysedRecord }} found={found} onSeek={() => {}} />);
}
const offered = () => [...document.querySelectorAll("datalist option")].map(o => o.getAttribute("value"));
afterEach(() => vi.unstubAllGlobals());

it("offers My Player's name and says naming somebody that fills My Player", async () => {
  show(5);
  await userEvent.click(screen.getByRole("button", { name: "Name players" }));
  expect(await screen.findByText(/Give somebody the name Sam Example and their numbers from this match show on My Player/)).toBeInTheDocument();
  expect(offered()).toEqual(["Sam Example"]);
});
it("offers the name once when it has been used before", async () => {
  show(5, ["Ali Demo", "sam example"]);
  await userEvent.click(screen.getByRole("button", { name: "Name players" }));
  await screen.findByText(/show on My Player/);
  expect(offered()).toEqual(["Ali Demo", "sam example"]);
});
it("says nothing of My Player where there is none", async () => {
  show(null, ["Ali Demo"]);
  await userEvent.click(screen.getByRole("button", { name: "Name players" }));
  expect(await screen.findByText(/Names are for this match/)).toBeInTheDocument();
  expect(screen.queryByText(/My Player/)).toBeNull();
  expect(offered()).toEqual(["Ali Demo"]);
});
