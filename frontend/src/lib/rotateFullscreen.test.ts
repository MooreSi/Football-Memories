import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useRotateFullscreen } from "./rotateFullscreen";

// Owner request 2026-12-03: on a phone, turning it sideways while the video plays shows the
// video full screen, not the whole page in landscape; turning it back ends full screen.
let orientation = "portrait-primary";
let touch = true;
beforeEach(() => {
  orientation = "portrait-primary"; touch = true;
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("hover: none") ? touch : false, media: q, addEventListener() {}, removeEventListener() {} }));
  Object.defineProperty(screen, "orientation", { configurable: true, value: Object.defineProperty(new EventTarget(), "type", { get: () => orientation }) });
});
afterEach(() => { vi.unstubAllGlobals(); Object.defineProperty(document, "fullscreenElement", { configurable: true, value: null }); });

function setup(opts: { paused?: boolean; standard?: boolean } = {}) {
  const video = document.createElement("video") as HTMLVideoElement & Record<string, unknown>;
  Object.defineProperty(video, "paused", { configurable: true, value: opts.paused ?? false });
  const enter = vi.fn(), webkit = vi.fn(), exit = vi.fn(), webkitExit = vi.fn();
  if (opts.standard !== false) video.requestFullscreen = enter.mockImplementation(async () => { Object.defineProperty(document, "fullscreenElement", { configurable: true, value: video }); });
  video.webkitEnterFullscreen = webkit.mockImplementation(() => { video.webkitDisplayingFullscreen = true; });
  video.webkitExitFullscreen = webkitExit;
  document.exitFullscreen = exit.mockResolvedValue(undefined);
  renderHook(() => useRotateFullscreen({ current: video }));
  return { enter, webkit, exit, webkitExit };
}
const turn = (to: string) => { orientation = to; screen.orientation.dispatchEvent(new Event("change")); };

it("goes full screen when a phone turns sideways while the video plays, and back when it turns upright", async () => {
  const s = setup();
  turn("landscape-primary");
  expect(s.enter).toHaveBeenCalledTimes(1);
  await Promise.resolve();
  turn("portrait-primary");
  expect(s.exit).toHaveBeenCalledTimes(1);
});

it("leaves a paused video alone", () => {
  const s = setup({ paused: true });
  turn("landscape-primary");
  expect(s.enter).not.toHaveBeenCalled();
});

it("does nothing on a computer", () => {
  touch = false;
  const s = setup();
  turn("landscape-primary");
  expect(s.enter).not.toHaveBeenCalled();
});

it("uses the iPhone's own video full screen where pages cannot go full screen", () => {
  const s = setup({ standard: false });
  turn("landscape-secondary");
  expect(s.webkit).toHaveBeenCalledTimes(1);
  turn("portrait-primary");
  expect(s.webkitExit).toHaveBeenCalledTimes(1);
});

it("does not end a full screen the viewer chose", () => {
  const s = setup();
  Object.defineProperty(document, "fullscreenElement", { configurable: true, value: document.body });
  turn("landscape-primary");
  turn("portrait-primary");
  expect(s.enter).not.toHaveBeenCalled();
  expect(s.exit).not.toHaveBeenCalled();
});

// Owner request 2026-12-03 (broadcast graphics): a match page puts its player and graphics full
// screen. Where the page cannot (iPhone), it fills the screen itself rather than switching to the
// video's own player, which would hide the graphics.
it("fills the screen with the page's own player where pages cannot go full screen, if it has one", () => {
  const video = document.createElement("video") as HTMLVideoElement & Record<string, unknown>;
  Object.defineProperty(video, "paused", { configurable: true, value: false });
  const webkit = vi.fn();
  video.webkitEnterFullscreen = webkit;
  const shell = document.createElement("div");
  Object.defineProperty(shell, "requestFullscreen", { configurable: true, value: undefined });
  const fill = { enter: vi.fn(), exit: vi.fn() };
  renderHook(() => useRotateFullscreen({ current: video }, { current: shell }, fill));
  turn("landscape-primary");
  expect(fill.enter).toHaveBeenCalledTimes(1);
  expect(webkit).not.toHaveBeenCalled();
  turn("portrait-primary");
  expect(fill.exit).toHaveBeenCalledTimes(1);
});
