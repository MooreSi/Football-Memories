import { act, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders, stubFetch } from "../test/render";
import { App } from "../App";
import { HudlMatchPage } from "./HudlMatchPage";

// Owner request 3 December 2026: broadcast graphics over a Hudl or Veo match. The moment at the
// playhead on a strap, switched by a button beside Screenshot; the score at that point in the
// game always on screen. Synthetic data only.
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

const H = "http://127.0.0.1:8766";

/** Moves the player to a time, as the browser does while it plays. */
function playTo(video: HTMLElement, time: number) {
  Object.defineProperty(video, "currentTime", { value: time, configurable: true, writable: true });
  act(() => { fireEvent.timeUpdate(video); });
}

function openHudl() {
  // Goal tags are 25 s clips; the ball goes in 20 s in.
  const moments = [
    { id: "g1", category: "ASTON VILLA GOAL", time_s: 100, duration_s: 25 },
    { id: "c1", category: "ASTON VILLA CHANCE", time_s: 300, duration_s: 15 },
    { id: "g2", category: "OPPOSITION GOAL", time_s: 400, duration_s: 25 },
    { id: "c2", category: "OPPOSITION CHANCE", time_s: 600, duration_s: 15 },
  ];
  stubFetch({
    [`${H}/library`]: [{ id: "a", title: "261101 U11 Aston Villa v Derby County", age_group: "U11", tag_status: "synced", moments }],
    [`${H}/account`]: { configured: true, state: "ready", busy: false, match_id: "a", stream_url: `${H}/stream/x/playlist.m3u8` },
    [`${H}/account/action`]: { accepted: true },
    "/api/settings/home-teams": { hudl: "Aston Villa", veo: null },
    "/api/notes": [], "/api/scores": {}, "/api/goals": {}, "/api/watching": { ok: true }, "/api/players": [],
  });
  return renderWithProviders(<Routes><Route path="/hudl/:id" element={<HudlMatchPage />} /></Routes>, "/hudl/a");
}

const hudlVideo = () => document.querySelector("video") as HTMLVideoElement;

it("keeps the score at this point of a Hudl match on screen, changing when the ball goes in", async () => {
  openHudl();
  await screen.findByRole("button", { name: "Download screenshot" });
  await screen.findByRole("group", { name: /^Score: Aston Villa 0, Derby County 0/ });
  playTo(hudlVideo(), 110);
  expect(screen.getByRole("group", { name: /^Score: Aston Villa 0, Derby County 0/ })).toBeInTheDocument();
  playTo(hudlVideo(), 121);
  expect(screen.getByRole("group", { name: /^Score: Aston Villa 1, Derby County 0/ })).toBeInTheDocument();
  playTo(hudlVideo(), 430);
  expect(screen.getByRole("group", { name: /^Score: Aston Villa 1, Derby County 1/ })).toBeInTheDocument();
});

it("shows the tagged moment on a strap, and the button beside Screenshot switches it off but not the score", async () => {
  openHudl();
  const toggle = await screen.findByRole("button", { name: "Match graphics" });
  expect(toggle).toHaveAttribute("aria-pressed", "true");
  // Beside Screenshot, in the same row.
  expect([toggle.nextElementSibling, toggle.previousElementSibling]).toContain(screen.getByRole("button", { name: "Download screenshot" }));
  await screen.findByRole("group", { name: /^Score:/ });
  playTo(hudlVideo(), 605);
  expect(screen.getByRole("group", { name: "Match graphic: Derby County, Chance" })).toBeInTheDocument();
  await userEvent.setup().click(toggle);
  expect(toggle).toHaveAttribute("aria-pressed", "false");
  expect(screen.queryByRole("group", { name: /^Match graphic/ })).not.toBeInTheDocument();
  expect(screen.getByRole("group", { name: /^Score:/ })).toBeInTheDocument();
});

it("remembers the graphics switched off for the next match opened", async () => {
  const first = openHudl();
  await userEvent.setup().click(await screen.findByRole("button", { name: "Match graphics" }));
  first.unmount();
  openHudl();
  expect(await screen.findByRole("button", { name: "Match graphics" })).toHaveAttribute("aria-pressed", "false");
});

it("does the same on a Veo match from Veo's own team events, with the half and its clock", async () => {
  const match = {
    id: "veo-a", source: "veo", title: "261108 RJ vs Northgate CB", team: "RJ", age_group: "U11", available: true, duration_s: 3300,
    score: { ours: 1, theirs: 0 }, halves: [[0, 1500], [1800, 3300]], moments: [{ id: "h1", category: "GOAL", time_s: 895, duration_s: 20 }],
    team_data: { stats: {}, events: [{ type: "SHOT", side: "opponent", time_s: 200, period: 1 }, { type: "GOAL", side: "own", time_s: 900, period: 1 }] },
  };
  stubFetch({
    [`${H}/veo/library`]: [match], [`${H}/veo/action`]: { accepted: true },
    [`${H}/veo/account`]: { configured: true, busy: false, state: "ready", message: "", summary: null, match_id: "veo-a", stream_url: `${H}/veo/stream/tok` },
    [`${H}/library`]: [], [`${H}/account`]: { configured: false, state: "idle", busy: false },
    "/api/settings/home-teams": { hudl: null, veo: "RJ" }, "/api/notes": [], "/api/goals": {}, "/api/scores": {},
  });
  renderWithProviders(<App />, "/veo/veo-a");
  const video = await screen.findByLabelText("Veo match video");
  playTo(video, 201);
  expect(await screen.findByRole("group", { name: "Match graphic: Northgate CB, Shot" })).toBeInTheDocument();
  expect(screen.getByRole("group", { name: "Score: RJ 0, Northgate CB 0, 1H 3:21" })).toBeInTheDocument();
  playTo(video, 901);
  expect(screen.getByRole("group", { name: "Match graphic: RJ, Goal" })).toBeInTheDocument();
  expect(screen.getByRole("group", { name: "Score: RJ 1, Northgate CB 0, 1H 15:01" })).toBeInTheDocument();
});
