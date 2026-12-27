import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { Route, Routes } from "react-router-dom";
import { renderWithProviders, stubFetch } from "../test/render";
import { OpponentsPage } from "./OpponentsPage";

// Owner request 2026-11-15: "add opponents to the match profile for veo and provide match
// stats like you do with hudl". With Hudl hidden and Veo shown, Opponents is built from the
// Veo matches, one club at a time (the Veo account films more than one). Synthetic data.
const H = "http://127.0.0.1:8766";
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });
// One row per opponent (each row's games are list items of their own).
const opponentRows = () => [...screen.getByRole("list", { name: "Opponents" }).querySelectorAll<HTMLElement>(":scope > [role=listitem]")];
const stats = (shots: [number, number], corners: [number, number]) => ({
  stats: { total_attempts: { own: shots[0], opponent: shots[1] }, corners: { own: corners[0], opponent: corners[1] } }, events: [] });
const veo = (id: string, title: string, season: string, ours: number, theirs: number, team_data: unknown = null) => ({
  id, source: "veo", title, age_group: "Unclassified", season_label: season, available: true, score: { ours, theirs }, moments: [], team_data });

function render(url = "/opponents") {
  localStorage.setItem("fm.connections.hidden", JSON.stringify(["hudl"]));
  stubFetch({
    [`${H}/library`]: [], [`${H}/account`]: { configured: true, state: "ready", busy: false },
    [`${H}/veo/library`]: [
      veo("v1", "261108 RJ vs Northgate", "2026/27", 4, 2, stats([10, 6], [5, 1])),
      veo("v2", "260301 RJ vs Northgate", "2025/26", 0, 1, stats([3, 9], [2, 4])),
      veo("v3", "261101 RJ vs Town", "2026/27", 1, 1),
      veo("v4", "261025 HT vs Northgate", "2026/27", 0, 3),
      veo("v5", "261018 HT vs City", "2026/27", 2, 0),
    ],
    [`${H}/veo/account`]: { configured: true, state: "ready", busy: false, message: "", summary: null },
    "/api/settings/home-teams": { hudl: null, veo: "Riverside Juniors" }, "/api/preferences": { primary_player_id: null }, "/api/players": [], "/api/scores": {},
  });
  renderWithProviders(<Routes><Route path="/opponents" element={<OpponentsPage />} /></Routes>, url);
}

it("lists the Veo team's record against each club, with Veo's stats and links to the Veo matches", async () => {
  render();
  const club = await screen.findByRole("combobox", { name: "Club" });
  expect(club).toHaveValue("Riverside Juniors");
  const rows = opponentRows();
  expect(rows).toHaveLength(2); // Northgate (both seasons) and Town; not the other club's games
  expect(rows[0]).toHaveTextContent(/Northgate.*2.*1.*0.*1.*4-3/);
  await userEvent.click(within(rows[0]).getByText("Northgate", { selector: "span" }));
  expect(within(rows[0]).getByText("Shots on goal 13-15 · Corners 7-5")).toBeInTheDocument();
  expect(within(rows[0]).getByRole("link", { name: /261108 RJ vs Northgate/ })).toHaveAttribute("href", "/veo/v1");
  expect(screen.queryByRole("combobox", { name: "Age group" })).toBeNull(); // Veo titles seldom name one
});

it("opens on the club and season asked for, and the season narrows the record", async () => {
  render("/opponents?club=HT");
  const club = await screen.findByRole("combobox", { name: "Club" });
  expect(club).toHaveValue("HT");
  expect(opponentRows().map((r) => r.textContent)).toEqual([
    expect.stringMatching(/^Northgate/), expect.stringMatching(/^City/)]); // the last one played first (spec 1850)
  await userEvent.selectOptions(club, "Riverside Juniors");
  await userEvent.selectOptions(screen.getByRole("combobox", { name: "Season" }), "2025/26");
  const rows = opponentRows();
  expect(rows).toHaveLength(1);
  expect(rows[0]).toHaveTextContent(/Northgate.*1.*0.*0.*1.*0-1/);
});

// Spec 1850 (owner request 2026-12-27): the last opponent played is first; either title sorts the list.
const order = () => opponentRows().map((r) => r.querySelector("summary span.truncate")?.textContent);
it("lists the latest opponent first, and sorts by name or last meeting from the titles", async () => {
  localStorage.setItem("fm.connections.hidden", JSON.stringify(["hudl"]));
  stubFetch({ [`${H}/library`]: [], [`${H}/account`]: { configured: true, state: "ready", busy: false }, [`${H}/veo/account`]: { configured: true, state: "ready", busy: false, message: "", summary: null },
    [`${H}/veo/library`]: [veo("a", "261101 RJ vs Bravo", "2026/27", 1, 0), veo("b", "261018 RJ vs Bravo", "2026/27", 1, 0), veo("c", "261115 RJ vs Charlie", "2026/27", 1, 0),
      veo("d", "261108 RJ vs Alpha", "2026/27", 1, 0), veo("e", "RJ vs Undated", "2026/27", 1, 0)],
    "/api/settings/home-teams": { hudl: null, veo: "Riverside Juniors" }, "/api/preferences": { primary_player_id: null }, "/api/players": [], "/api/scores": {} });
  renderWithProviders(<Routes><Route path="/opponents" element={<OpponentsPage />} /></Routes>, "/opponents");
  await screen.findByRole("list", { name: "Opponents" });
  expect(order()).toEqual(["Charlie", "Alpha", "Bravo", "Undated"]);
  expect(screen.getByRole("button", { name: "Sort by last meeting, newest first" })).toHaveAttribute("aria-pressed", "true");
  await userEvent.click(screen.getByRole("button", { name: "Sort by opponent" }));
  expect(order()).toEqual(["Alpha", "Bravo", "Charlie", "Undated"]);
  await userEvent.click(screen.getByRole("button", { name: "Sort by opponent, A to Z" }));
  expect(order()).toEqual(["Undated", "Charlie", "Bravo", "Alpha"]);
  await userEvent.click(screen.getByRole("button", { name: "Sort by last meeting" }));
  expect(order()).toEqual(["Charlie", "Alpha", "Bravo", "Undated"]);
});

it("puts Racing Club Warwick and Norton Lindsey at the top of the clubs, however few their games", async () => {
  localStorage.setItem("fm.connections.hidden", JSON.stringify(["hudl"]));
  stubFetch({ [`${H}/library`]: [], [`${H}/account`]: { configured: true, state: "ready", busy: false }, [`${H}/veo/account`]: { configured: true, state: "ready", busy: false, message: "", summary: null },
    [`${H}/veo/library`]: [...[1, 2, 3].map((n) => veo(`h${n}`, `26110${n} Hill Town vs Bravo`, "2026/27", 1, 0)),
      { ...veo("n1", "261108 NL vs Alpha", "2026/27", 1, 0), team: "Norton Lindsay" }, { ...veo("r1", "261109 RCW vs Alpha", "2026/27", 1, 0), team: "Racing Club Warwick" }],
    "/api/settings/home-teams": { hudl: null, veo: null }, "/api/preferences": { primary_player_id: null }, "/api/players": [], "/api/scores": {} });
  renderWithProviders(<Routes><Route path="/opponents" element={<OpponentsPage />} /></Routes>, "/opponents");
  const club = await screen.findByRole("combobox", { name: "Club" });
  expect(within(club).getAllByRole("option").map((o) => o.textContent)).toEqual(["Racing Club Warwick (1)", "Norton Lindsay (1)", "Hill Town (3)"]);
});
