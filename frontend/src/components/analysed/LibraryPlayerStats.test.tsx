import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import type { AppTag } from "../../lib/appMatch";
import { creditPlayers } from "../../lib/playerCredits";
import type { Movement } from "../../lib/playerMovement";
import { renderWithProviders } from "../../test/render";
import { LibraryPlayerStats } from "./LibraryPlayerStats";
import type { MatchPlayers } from "./matchPlayers";

/* Spec 1630 (owner, 25 December 2026): "add a button to name the players, also add in shots, shots on target,
 * goals and other useful stats". Synthetic players and names only. */
const RUN = "r".repeat(32), tag = (type: AppTag["type"], t: number, track: number | null, over: Partial<AppTag> = {}): AppTag => ({ id: `${type}-${t}`, type, team: "own", time_s: t, end_s: t, job_id: "a", run_time_s: t, evidence: "", track_id: track, ...over });
const pass = tag("pass", 95, 1, { to_track_id: 2 }), shot = tag("shot", 99, 2), goal = tag("goal", 100, null), wide = tag("shot", 200, 1, { saved: 0 });
const PLAYERS: Record<number, string> = { 1: "4", 2: "x1" };
const credits = creditPlayers([pass, shot, goal, wide], (_, n) => ({ player: PLAYERS[n], sure: true }));
const moved = (over: Partial<Movement> = {}): Movement => ({ seconds: 1200, distance_m: 2000, at: [0.4, 0.5], heat: Array.from({ length: 150 }, (_, i) => i === 40 ? 9 : 0), ...over });
const found: MatchPlayers = { credits, share: 0.9, learns: false, tags: new Map([["4", 2], ["x1", 3]]), seconds: new Map([["4", 1500], ["x1", 900]]), tagAt: () => null, by: new Map(), run: RUN,
  movement: new Map([["4", moved()], ["x1", moved({ distance_m: 1000, at: [0.7, 0.3] })]]), spots: [{ tag: shot, player: "x1", at: [0.9, 0.5], result: "goal" }, { tag: wide, player: "4", at: [0.8, 0.2], result: "off" }], links: [{ from: "4", to: "x1", passes: [pass] }] };
function show(names: Record<string, string> = {}, fail = false, match = found) {
  const saved: { player: string; name: string }[] = [], kept = { ...names }, seek = vi.fn();
  vi.stubGlobal("fetch", vi.fn(async (_: string, init?: RequestInit) => {
    if (init?.method === "PUT") { if (fail) return new Response("{}", { status: 500 }); const b = JSON.parse(init.body as string); saved.push({ player: b.player, name: b.name }); kept[b.player] = b.name; }
    return Response.json({ names: kept, used: ["Sam Example"] });
  }));
  renderWithProviders(<LibraryPlayerStats matchId="m" found={match} onSeek={seek} />);
  return { saved, seek };
}
afterEach(() => vi.unstubAllGlobals());

it("heads the panel with the team's goals, shots, shots on target and passes, and how many have a known player", () => {
  show();
  expect(screen.getByRole("figure", { name: "Goals headline" })).toHaveTextContent("Goals1Player known: 1");
  expect(screen.getByRole("figure", { name: "Shots headline" })).toHaveTextContent("Shots2Player known: 2");
});
it("lists every count for each player", () => {
  show();
  const row = screen.getByRole("row", { name: /^3 · shirt not read/ }), four = screen.getByRole("row", { name: /^2 · shirt 4/ });
  expect(within(row).getAllByRole("cell").map(c => c.textContent)).toEqual(["15", "1", "1", "1", "0", "0", "0", "1", "0", "0", "0", "0"]);
  expect(within(four).getAllByRole("cell").map(c => c.textContent)).toEqual(["25", "0", "1", "0", "1", "1", "1", "0", "0", "0", "0", "0"]);
});
it("names a player from the button, and keeps an unread shirt's name with this run's numbers", async () => {
  const { saved } = show();
  await userEvent.click(screen.getByRole("button", { name: "Name players" }));
  await userEvent.type(screen.getByLabelText("Name for 2, shirt 4"), "Sam Example");
  await userEvent.type(screen.getByLabelText("Name for 3, shirt not read"), "Ali Demo");
  await userEvent.click(screen.getByRole("button", { name: "Save names" }));
  expect(await screen.findByRole("row", { name: /^2 · Sam Example · shirt 4/ })).toBeInTheDocument();
  expect(saved).toEqual([{ player: "4", name: "Sam Example" }, { player: `x1@${RUN}`, name: "Ali Demo" }]);
  expect(screen.queryByRole("button", { name: "Save names" })).toBeNull();
});
it("does not put a name from another run's numbering on somebody else", async () => {
  show({ "4": "Sam Example", "x1@older": "Ali Demo" });
  expect(await screen.findByRole("row", { name: /^2 · Sam Example/ })).toBeInTheDocument();
  expect(screen.queryByText(/Ali Demo/)).toBeNull();
});
it("says when the names could not be saved, and keeps what was typed", async () => {
  show({}, true);
  await userEvent.click(screen.getByRole("button", { name: "Name players" }));
  await userEvent.type(screen.getByLabelText("Name for 2, shirt 4"), "Sam Example");
  await userEvent.click(screen.getByRole("button", { name: "Save names" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("could not be saved");
  expect(screen.getByLabelText("Name for 2, shirt 4")).toHaveValue("Sam Example");
});
it("plays a shot from the shot map, four seconds early", async () => {
  const { seek } = show();
  await userEvent.click(within(screen.getByRole("group", { name: "Shot map: 2 shots" })).getByRole("button", { name: /^Play 3 · shirt not read, 1:39, goal/ }));
  expect(seek).toHaveBeenCalledWith(95);
});
it("shows the player chosen anywhere in the panel", async () => {
  show();
  expect(screen.getByRole("heading", { name: "3 · shirt not read" })).toBeInTheDocument(); // the scorer first
  await userEvent.click(within(screen.getByRole("group", { name: /^Pass network/ })).getByRole("button", { name: "Choose 2 · shirt 4" }));
  await waitFor(() => expect(screen.getByRole("heading", { name: "2 · shirt 4" })).toBeInTheDocument());
  expect(screen.getByRole("group", { name: "Heat map: where 2 · shirt 4 was" })).toBeInTheDocument();
});
it("compares the players on the stat you choose", async () => {
  show();
  await userEvent.click(screen.getByRole("button", { name: "Metres a minute" }));
  expect(screen.getAllByRole("button", { name: /metres a minute: / }).map(b => b.getAttribute("aria-label"))).toEqual(["2 · shirt 4, metres a minute: 100", "3 · shirt not read, metres a minute: 50"]);
});
it("names a top scorer only when most of the goals have a known scorer", () => {
  show();
  expect(screen.getByText("Top scorer:")).toBeInTheDocument();
});
it("does not name a top scorer when most of the goals have none", () => {
  const more = creditPlayers([pass, shot, goal, wide, tag("goal", 400, null), tag("goal", 500, null)], (_, n) => ({ player: PLAYERS[n], sure: true }));
  show({}, false, { ...found, credits: more });
  expect(screen.queryByText("Top scorer:")).toBeNull();
});
