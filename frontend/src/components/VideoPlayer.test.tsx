import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { MatchEvent } from "../api/types";
import { VideoPlayer } from "./VideoPlayer";

const ev = (id: number, time_s: number): MatchEvent =>
  ({ id, time_s, duration_s: 0, category: "Goal", players: [], note: "" });
const A = ev(1, 100), B = ev(2, 200), C = ev(3, 300);
const buffers = { pre: 2, post: 2 };

afterEach(() => vi.restoreAllMocks());

describe("VideoPlayer moments only", () => {
  it("plays the moment after the current one even when the filter removed earlier moments", () => {
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
    const onActive = vi.fn();
    const props = { mediaId: 1, src: "/m.mp4", fps: 25, buffers, momentsOnly: true,
      onMomentsOnlyChange: () => undefined, onActiveEvent: onActive };
    const view = render(<VideoPlayer {...props} events={[A, B, C]} request={null} />);
    expect(onActive).toHaveBeenLastCalledWith(A.id);
    const video = view.container.querySelector("video")!;
    video.currentTime = 103;
    video.dispatchEvent(new Event("timeupdate"));
    expect(onActive).toHaveBeenLastCalledWith(B.id);
    view.rerender(<VideoPlayer {...props} events={[B, C]} request={null} />);
    video.currentTime = 203;
    video.dispatchEvent(new Event("timeupdate"));
    expect(onActive).toHaveBeenLastCalledWith(C.id);
  });
});

describe("VideoPlayer resume point", () => {
  afterEach(() => localStorage.clear());
  it("forgets the resume point once the match has been watched to the end", () => {
    localStorage.setItem("fm.resume.7", "120");
    const view = render(<VideoPlayer mediaId={7} src="/m.mp4" fps={25} buffers={buffers} momentsOnly={false}
      onMomentsOnlyChange={() => undefined} onActiveEvent={() => undefined} events={[]} request={null} />);
    const video = view.container.querySelector("video")!;
    Object.defineProperty(video, "duration", { value: 600, configurable: true });
    video.currentTime = 598;
    video.dispatchEvent(new Event("timeupdate"));
    expect(localStorage.getItem("fm.resume.7")).toBeNull();
  });
});
