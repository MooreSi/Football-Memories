import { afterEach, describe, expect, it, vi } from "vitest";
import type { MomentItem } from "../../api/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { QueuePlayer } from "./QueuePlayer";

const moment = (event_id: number, time_s: number) =>
  ({ event_id, time_s, category: "Goal", players: [], team_name: "Us", opponent: "Them",
    match_date: "2026-01-01", stream_url: "/media/match-1.mp4", viewed: true, offline: true }) as unknown as MomentItem;

afterEach(() => vi.restoreAllMocks());

describe("QueuePlayer", () => {
  it("does not seek back to an earlier moment when the first load's metadata arrives late", () => {
    vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => undefined);
    const queue = [moment(1, 100), moment(2, 300)];
    const windowOf = (m: MomentItem) => ({ start: m.time_s, end: m.time_s + 10 });
    const client = new QueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const view = render(<QueuePlayer queue={queue} index={0} onIndex={() => undefined} playToken={0} windowOf={windowOf} />, { wrapper });
    view.rerender(<QueuePlayer queue={queue} index={1} onIndex={() => undefined} playToken={0} windowOf={windowOf} />);
    const video = view.container.querySelector("video")!;
    expect(video.currentTime).toBe(300);
    video.dispatchEvent(new Event("loadedmetadata"));
    expect(video.currentTime).toBe(300);
  });
});
