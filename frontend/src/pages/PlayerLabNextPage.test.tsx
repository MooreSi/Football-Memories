import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders, stubFetch } from "../test/render";
import PlayerLabNextPage from "./PlayerLabNextPage";

// Owner request 2026-12-04: the admin-only new Player Lab layout. Made-up names.
const H = "http://127.0.0.1:8766";
const lib = [1, 2, 3, 4, 5].map(d => ({ id: `m${d}`, title: `2611${String(d).padStart(2, "0")} U11 v Town`, age_group: "U11", capture_key: `m${d}`,
  moments: [{ id: `s${d}`, category: "Sam Example", time_s: 10, duration_s: 10, actions: ["passes"] }] }));
function setup() {
  localStorage.setItem("fm.playerLab.v1:admin%40example.test", JSON.stringify({ version: 1, goals: [], picks: [],
    records: [{ m: "m1", s: 2, c: 1 }, { m: "m2", s: 3, c: 0 }].map(r => ({ match: r.m, player: "Sam Example", position: "", minutes: null, counts: { saves: r.s, conceded: r.c }, note: "" })) }));
  stubFetch({ [`${H}/library`]: lib, "/api/goals": {}, "/api/scores": {}, "/api/preferences": { primary_player_id: 9 }, "/api/players/9": { id: 9, display_name: "Sam Example", position: "CB", club_name: "Aston Villa" } });
  renderWithProviders(<PlayerLabNextPage account="admin@example.test" />);
}
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

it("splits a player who rotates into goal, outfield numbers from outfield games", async () => {
  setup();
  await screen.findByText(/^CB · Aston Villa/);
  const headlines = screen.getByRole("region", { name: "Player headlines" });
  expect(screen.getByText(/in goal 2, outfield 3/)).toBeInTheDocument();
  expect(within(screen.getByLabelText("Role")).getByRole("option", { name: "Goalkeeper · 2 games" })).toBeInTheDocument();
  // A centre back opens on Defending, but nothing defensive is tagged, so the first recorded group opens.
  expect(within(headlines).getByRole("button", { name: "Possession" })).toHaveAttribute("aria-pressed", "true");
  expect(within(headlines).getByRole("button", { name: /^Passes/ })).toHaveTextContent("3/3 recorded");
  expect(within(headlines).queryByText("Saves")).toBeNull();
});

it("gives a keeper goalkeeping numbers from games in goal only", async () => {
  setup();
  await screen.findByRole("region", { name: "Player headlines" });
  await userEvent.selectOptions(screen.getByLabelText("Role"), "keeper");
  const headlines = screen.getByRole("region", { name: "Player headlines" });
  expect(within(headlines).getByRole("button", { name: "Goalkeeping" })).toHaveAttribute("aria-pressed", "true");
  expect(within(headlines).getByRole("button", { name: /^Saves/ })).toHaveTextContent("5");
  expect(within(headlines).getByRole("button", { name: /^Saves/ })).toHaveTextContent("2/2 recorded");
  expect(within(headlines).getByRole("button", { name: /^Saves/ })).not.toHaveTextContent("includes");
  expect(within(headlines).queryByRole("button", { name: "Attacking" })).toBeNull();
});

it("lists the matches in the Matches tab with a notebook for each", async () => {
  setup();
  await screen.findByRole("region", { name: "Player headlines" });
  await userEvent.click(screen.getByRole("tab", { name: "Matches" }));
  expect(screen.getByRole("tab", { name: "Matches" })).toHaveAttribute("aria-selected", "true");
  const matches = screen.getByRole("region", { name: "Matches" });
  expect(within(matches).getAllByRole("region", { name: "Manual match record" })).toHaveLength(3);
  expect(screen.queryByRole("region", { name: "Player headlines" })).toBeNull();
});

it("says on the tile when a total includes team-tag involvement", async () => {
  const tagged = lib.map(m => ({ ...m, moments: [...m.moments, { id: `${m.id}t`, category: "ASTON VILLA TACKLE", time_s: 12, duration_s: 4 }] }));
  stubFetch({ [`${H}/library`]: tagged, "/api/goals": {}, "/api/scores": {}, "/api/preferences": { primary_player_id: 9 }, "/api/players/9": { id: 9, display_name: "Sam Example", position: "CB", club_name: "Aston Villa" } });
  renderWithProviders(<PlayerLabNextPage account="admin@example.test" />);
  await screen.findByText(/^CB · Aston Villa/);
  const headlines = screen.getByRole("region", { name: "Player headlines" });
  expect(within(headlines).getByRole("button", { name: "Defending" })).toHaveAttribute("aria-pressed", "true");
  expect(within(headlines).getByRole("button", { name: /^Tackles/ })).toHaveTextContent("5/5 recorded · includes team-tag involvement");
});

// Owner request 4 December 2026: one player under several spellings is one dropdown entry.
it("lists a player tagged under several spellings once, with all their matches", async () => {
  const m = (id: string, d: string, code: string) => ({ id, title: `2611${d} U11 v Town`, age_group: "U11", capture_key: id, moments: [{ id: `${id}p`, category: code, time_s: 10, duration_s: 10, actions: ["passes"] }] });
  stubFetch({ [`${H}/library`]: [m("a", "01", "SAMMY EXAMPLE"), m("b", "02", "SAMMY EXAMPLE"), m("c", "03", "SAMMY EXAMPEL")], "/api/goals": {}, "/api/scores": {}, "/api/preferences": { primary_player_id: 9 }, "/api/players/9": { id: 9, display_name: "Sammy Exampel", position: "CB", club_name: "Aston Villa" } });
  renderWithProviders(<PlayerLabNextPage account="admin@example.test" />);
  await screen.findByRole("region", { name: "Player headlines" });
  expect(within(screen.getByLabelText("Player")).getAllByRole("option").map(o => o.textContent)).toEqual(["Sammy Example"]);
  expect(within(screen.getByLabelText("Age group / squad")).getByRole("option")).toHaveTextContent("U11 · 3 matches");
});
