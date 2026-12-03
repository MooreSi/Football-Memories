import { act, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import * as frameCapture from "../lib/frameCapture";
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

// Owner change 3 December 2026: the crests, not the club names, to take less of the picture.
it("shows the two club crests on the score, not the names", async () => {
  openHudl();
  const bug = await screen.findByRole("group", { name: /^Score:/ });
  expect(bug.querySelectorAll("[data-crest]")).toHaveLength(2);
  expect(bug.textContent).not.toMatch(/Aston Villa|Derby County/i);
});

// Owner change 3 December 2026 (second round): "Match graphics" turns off the score and clock too.
it("shows the tagged moment on a strap, and the button beside Screenshot switches off the strap and the score", async () => {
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
  expect(screen.queryByRole("group", { name: /^Score:/ })).not.toBeInTheDocument();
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

// Owner request 3 December 2026 (second round): the graphics go into Screenshot and full screen.
it("puts the score and the moment into the screenshot, and neither with the graphics off", async () => {
  const capture = vi.spyOn(frameCapture, "captureDrawing").mockResolvedValue({ blob: new Blob(["x"]), frame: true });
  vi.spyOn(frameCapture, "saveFile").mockImplementation(() => undefined);
  openHudl();
  await screen.findByRole("group", { name: /^Score:/ });
  playTo(hudlVideo(), 605);
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Download screenshot" }));
  const layer = String(capture.mock.calls[0][3]);
  expect(layer).toContain(">DERBY COUNTY<");
  expect(layer).toContain(">CHANCE<");
  expect(layer).not.toContain(">ASTON VILLA<"); // the score bug carries crests, not names
  await user.click(screen.getByRole("button", { name: "Match graphics" }));
  await user.click(screen.getByRole("button", { name: "Download screenshot" }));
  expect(capture.mock.calls[1][3]).toBeUndefined();
  capture.mockRestore();
});

it("puts the player and its graphics full screen, not the video alone", async () => {
  const request = vi.fn(async function (this: HTMLElement) {
    Object.defineProperty(document, "fullscreenElement", { configurable: true, value: this });
    document.dispatchEvent(new Event("fullscreenchange"));
  });
  Object.defineProperty(HTMLElement.prototype, "requestFullscreen", { configurable: true, value: request });
  try {
    openHudl();
    await screen.findByRole("group", { name: /^Score:/ });
    playTo(hudlVideo(), 605);
    await userEvent.setup().click(screen.getByRole("button", { name: "Full screen" }));
    const target = request.mock.contexts[0] as HTMLElement;
    expect(target.contains(hudlVideo())).toBe(true);
    expect(target.contains(screen.getByRole("group", { name: /^Score:/ }))).toBe(true);
    expect(target.contains(screen.getByRole("group", { name: /^Match graphic/ }))).toBe(true);
    expect(screen.getByRole("button", { name: "Exit full screen" })).toBeInTheDocument();
  } finally {
    Object.defineProperty(document, "fullscreenElement", { configurable: true, value: null });
    delete (HTMLElement.prototype as { requestFullscreen?: unknown }).requestFullscreen;
  }
});

it("fills the screen with the player and its graphics where the browser has no full screen, until Escape", async () => {
  openHudl();
  await screen.findByRole("group", { name: /^Score:/ });
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Full screen" }));
  const stage = screen.getByRole("region", { name: "Match video, full screen" });
  expect(stage.contains(hudlVideo())).toBe(true);
  expect(stage.contains(screen.getByRole("group", { name: /^Score:/ }))).toBe(true);
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("region", { name: "Match video, full screen" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Full screen" })).toBeInTheDocument();
});

it("fills the window with the player when the browser never answers the full screen request", async () => {
  const request = vi.fn(() => new Promise<void>(() => undefined));
  Object.defineProperty(HTMLElement.prototype, "requestFullscreen", { configurable: true, value: request });
  try {
    openHudl();
    await screen.findByRole("group", { name: /^Score:/ });
    await userEvent.setup().click(screen.getByRole("button", { name: "Full screen" }));
    expect(request).toHaveBeenCalledTimes(1);
    const stage = await screen.findByRole("region", { name: "Match video, full screen" }, { timeout: 3000 });
    expect(stage.contains(screen.getByRole("group", { name: /^Score:/ }))).toBe(true);
  } finally {
    delete (HTMLElement.prototype as { requestFullscreen?: unknown }).requestFullscreen;
  }
});
