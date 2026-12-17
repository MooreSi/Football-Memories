import { act, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as frameCapture from "../lib/frameCapture";
import * as graphicsExport from "../lib/graphicsExport";
import { renderWithProviders, stubFetch } from "../test/render";
import { App } from "../App";
import { HudlMatchPage } from "./HudlMatchPage";
import { MatchDrawing } from "../components/match/MatchDrawing";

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

// Owner report 4 December 2026: "US" on the score bug of an NL match; no Hudl club was set.
it("names the home side from the title when no club is set, NL as Norton Lindsey", async () => {
  stubFetch({
    [`${H}/library`]: [{ id: "a", title: "261108 NL v Stoke City", age_group: "U11", tag_status: "synced", moments: [] }],
    [`${H}/account`]: { configured: true, state: "ready", busy: false, match_id: "a", stream_url: `${H}/stream/x/playlist.m3u8` },
    "/api/settings/home-teams": { hudl: null, veo: null },
    "/api/notes": [], "/api/scores": {}, "/api/goals": {}, "/api/watching": { ok: true }, "/api/players": [],
  });
  renderWithProviders(<Routes><Route path="/hudl/:id" element={<HudlMatchPage />} /></Routes>, "/hudl/a");
  expect(await screen.findByRole("group", { name: /^Score: Norton Lindsey 0, Stoke City 0/ })).toBeInTheDocument();
});

// Owner report 4 December 2026: the same gap between the video and its buttons on every match.
it("keeps a gap between the video and the row of buttons under it", async () => {
  openHudl();
  const row = (await screen.findByRole("button", { name: "Download screenshot" })).parentElement!;
  expect(row.previousElementSibling?.contains(hudlVideo())).toBe(true);
  expect(row.className).toMatch(/\bmt-3\b/);
  await userEvent.setup().click(screen.getByRole("button", { name: "Draw on video" }));
  expect(screen.getByRole("toolbar", { name: "Drawing tools" }).className).toMatch(/\bmt-3\b/);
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
  const strap = screen.getByRole("group", { name: "Match graphic: Derby County, Chance" });
  // Owner change 4 December 2026: low in the corner, as far from the bottom as from the left.
  // Both in container-width units, so the two gaps stay equal at any player size.
  const left = strap.className.match(/\bleft-\[([^\]]+)\]/)?.[1];
  const bottom = strap.className.match(/\bbottom-\[([^\]]+)\]/)?.[1];
  expect(left).toMatch(/cqw$/);
  expect(bottom).toBe(left);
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

// Spec 1050 (owner request 4 December 2026): download the match with the graphics burned in.
// Owner report 17 December 2026: on a phone, full screen showed the video without its graphics.
// The browser's own player took over: an iPhone plays a video full screen unless it may play in
// the page, and the video's own full-screen button leaves everything laid over it behind.
describe("Full screen on a phone keeps the graphics", () => {
  it("plays the video in the page and leaves full screen to the app's own button", () => {
    // The analysed match's player is the Video Lab's, a plain video with the browser's controls.
    renderWithProviders(<MatchDrawing matchId="m" title="NL v BR" notes={[]} now={0} saving={false} onSave={() => undefined} onGoTo={() => undefined}
      overlay={<div role="group" aria-label="Score: NL 0, BR 0" />}><video controls aria-label="Match video" /></MatchDrawing>);
    const video = screen.getByLabelText("Match video");
    expect(video.hasAttribute("playsinline")).toBe(true);
    expect(video.getAttribute("controlslist") ?? "").toContain("nofullscreen");
  });

  it("takes the player and its graphics full screen when the iPhone's own player opens", async () => {
    openHudl();
    await screen.findByRole("group", { name: /^Score:/ });
    const exit = vi.fn();
    Object.assign(hudlVideo(), { webkitExitFullscreen: exit });
    act(() => { hudlVideo().dispatchEvent(new Event("webkitbeginfullscreen")); });
    const stage = await screen.findByRole("region", { name: "Match video, full screen" });
    expect(exit).toHaveBeenCalled();
    expect(stage.contains(hudlVideo())).toBe(true);
    expect(stage.contains(screen.getByRole("group", { name: /^Score:/ }))).toBe(true);
  });

  it("takes the player and its graphics full screen when the video alone went full screen", async () => {
    const exit = vi.fn(async () => {
      Object.defineProperty(document, "fullscreenElement", { configurable: true, value: null });
      document.dispatchEvent(new Event("fullscreenchange"));
    });
    Object.defineProperty(document, "exitFullscreen", { configurable: true, value: exit });
    try {
      openHudl();
      await screen.findByRole("group", { name: /^Score:/ });
      Object.defineProperty(document, "fullscreenElement", { configurable: true, value: hudlVideo() });
      act(() => { document.dispatchEvent(new Event("fullscreenchange")); });
      const stage = await screen.findByRole("region", { name: "Match video, full screen" });
      expect(exit).toHaveBeenCalled();
      expect(stage.contains(screen.getByRole("group", { name: /^Score:/ }))).toBe(true);
    } finally {
      Object.defineProperty(document, "fullscreenElement", { configurable: true, value: null });
      delete (document as { exitFullscreen?: unknown }).exitFullscreen;
    }
  });
});

describe("Download with graphics", () => {
  function openWith(downloaded: boolean) {
    const posts: { url: string; body: unknown }[] = [];
    let state: Record<string, unknown> = { state: "idle" };
    const routes: Record<string, unknown> = {
      [`${H}/library`]: [{ id: "a", title: "261108 NL v Stoke City", age_group: "U11", tag_status: "synced", duration_s: 600,
        moments: [{ id: "g1", category: "NL GOAL", time_s: 100, duration_s: 25 }] }],
      [`${H}/account`]: { configured: true, state: "ready", busy: false, match_id: "a", stream_url: `${H}/stream/x/playlist.m3u8` },
      [`${H}/downloads/index`]: downloaded ? [{ kind: "match", match_id: "a", matches: ["a"], title: "261108 NL v Stoke City", file: "hudl-a-highest.mp4",
        url: `${H}/files/s/hudl-a-highest.mp4`, moment_count: 0, codes: [], combined: false, created: 1, size: 1, modified: 1 }] : [],
      "/api/settings/home-teams": { hudl: null, veo: null },
      "/api/notes": [], "/api/scores": {}, "/api/goals": {}, "/api/watching": { ok: true }, "/api/players": [],
    };
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input).split("?")[0];
      if (url === `${H}/graphics/export`) {
        if (init?.method === "POST") { posts.push({ url, body: JSON.parse(String(init.body)) }); state = { state: "running", match_id: "a", progress: 0.25 }; }
        return new Response(JSON.stringify(state), { status: init?.method === "POST" ? 202 : 200 });
      }
      if (!(url in routes)) return new Response(JSON.stringify({ detail: "unstubbed" }), { status: 599 });
      return new Response(JSON.stringify(routes[url]), { status: 200 });
    }));
    renderWithProviders(<Routes><Route path="/hudl/:id" element={<HudlMatchPage />} /></Routes>, "/hudl/a");
    return posts;
  }

  it("asks for the full match to be downloaded first", async () => {
    openWith(false);
    const button = await screen.findByRole("button", { name: "Download with graphics" });
    expect(button).toBeDisabled();
    expect(await screen.findByText(/Download the full match to make a copy with graphics/)).toBeInTheDocument();
  });

  it("sends the drawn score, clock and strap layers for the downloaded match and shows the progress", async () => {
    const raster = vi.spyOn(graphicsExport, "svgToPng").mockResolvedValue("UE5H");
    const posts = openWith(true);
    const button = await screen.findByRole("button", { name: "Download with graphics" });
    await vi.waitFor(() => expect(button).toBeEnabled());
    await userEvent.setup().click(button);
    await vi.waitFor(() => expect(posts).toHaveLength(1));
    const body = posts[0].body as { match_id: string; title: string; images: string[]; layers: { spans: number[][] }[] };
    expect(body.match_id).toBe("a");
    expect(body.title).toBe("261108 NL v Stoke City");
    expect(body.layers).toHaveLength(3);
    expect(body.images.every((i) => i === "UE5H")).toBe(true);
    for (const layer of body.layers) expect(layer.spans.at(-1)![1]).toBe(600);
    // The score bug was drawn for Norton Lindsey's goal (initials: no crest in the test).
    expect(raster.mock.calls.some(([svg]) => svg.includes(">NL<"))).toBe(true);
    expect(await screen.findByText(/Making the video with graphics 25%/)).toBeInTheDocument();
    raster.mockRestore();
  });
});
