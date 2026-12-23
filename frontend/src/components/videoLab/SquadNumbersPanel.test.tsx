import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useState } from "react";
import { renderWithProviders } from "../../test/render";
import { SquadNumbersPanel } from "./SquadNumbersPanel";
import type { SquadReview, SquadTracks } from "./squadNumbers";
import type { Review } from "./labTypes";

const W = "a".repeat(32), RUN = "d".repeat(32);
beforeEach(() => { vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined); vi.spyOn(HTMLMediaElement.prototype, "pause").mockReturnValue(undefined); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

/** The keeper; 8, read for the first ten seconds and then carried; 4, read throughout. */
const DOC: SquadTracks = {
  version: 1, pitch: { length_m: 60, width_m: 40 }, outfield: 2, windows: [{ job_id: W, offset_s: 600, duration_s: 200, read: true }],
  pieces: [
    { id: 0, w: 0, track: 1, from_s: 0, to_s: 200, a: [2, 20], b: [2, 20], keeper: true, votes: {}, reads: [] },
    { id: 1, w: 0, track: 2, from_s: 0, to_s: 200, a: [20, 20], b: [20, 20], keeper: false, votes: { "8": 2.7 }, reads: [[2, 8, 0.9], [5, 8, 0.9], [9, 8, 0.9]] },
    { id: 2, w: 0, track: 3, from_s: 0, to_s: 200, a: [40, 20], b: [40, 20], keeper: false, votes: { "4": 2.7 }, reads: [[1, 4, 0.9], [100, 4, 0.9], [199, 4, 0.9]] },
  ], links: [],
};
const person = (id: number, x: number) => ({ id, kind: "person", samples: Array.from({ length: 601 }, (_, i) => [i / 3, 10, 20, x, 300, 1, 0, 117, 148, 169, null]) });
const FILES: Record<string, unknown> = {
  "squad_tracks.json": DOC,
  "pitch_tracks.json": { version: 1, sample_fps: 3, fields: ["t", "x_m", "y_m", "view_x", "view_y", "score", "lens", "L", "a", "b", "follow_track"], tracks: [person(1, 100), person(2, 500), person(3, 900)] },
  "veo_geometry.json": { version: 1, pitch: { length_m: 60, width_m: 40 }, first_frame: 0, frames: 6000, fps: 29.97, follow: { width: 1920, height: 1080, ground: [[0, 0, 0, 0, 0, 0, 0, 0, 0]] },
    view: { width: 2000, height: 600, focal: 1, theta0: 0, phi0: 0, camera_m: [0, 0, 0], pitch_lines: [] } },
};
const REVIEW: Review = { revision: 1, source_sha256: "b".repeat(64), events: [], identities: [], reviewed_intervals: [], review_complete: false, track_labels: [], group_labels: [], rejected_suggestions: [] };
let saved: SquadReview | null | undefined;

function Harness({ artifacts = ["squad_tracks.json"] }: { artifacts?: string[] }) {
  const [review, setReview] = useState<Review>(REVIEW);
  saved = review.squad;
  return <SquadNumbersPanel job={{ id: RUN, artifacts }} review={review} update={change => setReview(r => change(r))} />;
}
function open(artifacts?: string[]) {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => { const name = url.split("/").pop()!; return new Response(JSON.stringify(FILES[name] ?? {}), { status: FILES[name] ? 200 : 404 }); }));
  return renderWithProviders(<Harness artifacts={artifacts} />);
}

it("is not there on a run without the file", () => {
  open([]);
  expect(screen.queryByRole("region", { name: "Numbered players" })).toBeNull();
});

it("tags the keeper 1 and the others upwards, and says which are unsure", async () => {
  open();
  const film = await screen.findByRole("img", { name: /3 numbered players/ });
  expect(within(film).getByLabelText("1, sure")).toBeInTheDocument();
  expect(within(film).getByLabelText("2, sure")).toBeInTheDocument(); // shirt 4
  // The film waits at the question: the far end of the stretch where 8 was only carried.
  const video = screen.getByLabelText("Whole pitch film") as HTMLVideoElement;
  fireEvent.loadedMetadata(video);
  expect(video.currentTime).toBeGreaterThan(190);
  expect(within(film).getByLabelText("3, not sure")).toBeInTheDocument(); // shirt 8
  video.currentTime = 5;
  fireEvent.timeUpdate(video);
  expect(await within(film).findByLabelText("3, sure")).toBeInTheDocument();
});

it("asks about the unsure run, and one click settles it", async () => {
  open();
  const ask = await screen.findByRole("group", { name: "Who is this?" });
  expect(ask).toHaveTextContent("3:01"); // how long the app has been unsure
  await userEvent.click(within(ask).getByRole("button", { name: "3 (shirt 8), as tagged" }));
  expect(saved!.marks).toHaveLength(1);
  expect(saved!.marks[0]).toMatchObject({ job_id: W, track: 2, player: "8" });
  expect(saved!.tags).toEqual(expect.arrayContaining([{ player: "4", tag: 2 }, { player: "8", tag: 3 }]));
  await waitFor(() => expect(screen.queryByRole("group", { name: "Who is this?" })).toBeNull());
  await userEvent.click(screen.getByRole("button", { name: "Undo last answer" }));
  expect(saved!.marks).toHaveLength(0);
  expect(await screen.findByRole("group", { name: "Who is this?" })).toBeInTheDocument();
});

it("opens the part of the match the question is in, and the next question's after an answer", async () => {
  const LATER = "b".repeat(32), shift = (p: SquadTracks["pieces"][number]) => ({ ...p, id: p.id + 3, w: 1 });
  FILES["squad_tracks.json"] = { ...DOC, windows: [DOC.windows[0], { job_id: LATER, offset_s: 1000, duration_s: 200, read: true }],
    pieces: [...DOC.pieces.map(p => p.id === 1 ? { ...p, to_s: 100 } : p), ...DOC.pieces.map(shift)] };
  open();
  const film = async () => (await screen.findByLabelText("Whole pitch film")).getAttribute("src");
  await waitFor(async () => expect(await film()).toContain(LATER)); // 3:01 unsure there, 1:21 in the first part
  await userEvent.click(within(await screen.findByRole("group", { name: "Who is this?" })).getByRole("button", { name: /shirt 8/ }));
  await waitFor(async () => expect(await film()).toContain(W));
  FILES["squad_tracks.json"] = DOC;
});

it("waits where the person is tracked, when the tracker missed them at the moment asked about", async () => {
  const tracks = FILES["pitch_tracks.json"] as { tracks: ReturnType<typeof person>[] }, whole = tracks.tracks[1].samples;
  tracks.tracks[1].samples = whole.filter(s => (s[0] as number) < 196);
  open();
  const video = await screen.findByLabelText("Whole pitch film") as HTMLVideoElement;
  fireEvent.loadedMetadata(video);
  expect(video.currentTime).toBeCloseTo(195.67, 1);
  tracks.tracks[1].samples = whole;
});

it("lets you add somebody whose number was never read, or say it is not one of ours", async () => {
  open();
  await userEvent.click(within(await screen.findByRole("group", { name: "Who is this?" })).getByRole("button", { name: "Another player of ours" }));
  expect(saved!.marks[0].player).toBe("x1");
  await userEvent.click(screen.getByRole("button", { name: "Undo last answer" }));
  await userEvent.click(within(screen.getByRole("group", { name: "Who is this?" })).getByRole("button", { name: "Not one of ours" }));
  expect(saved!.marks[0].player).toBeNull();
});

it("does not offer somebody who is certainly elsewhere at that moment", async () => {
  open();
  const ask = await screen.findByRole("group", { name: "Who is this?" });
  expect(within(ask).queryByRole("button", { name: /shirt 4/ })).toBeNull();
});

it("shows shirt numbers instead of tags when asked", async () => {
  open();
  const film = await screen.findByRole("img", { name: /3 numbered players/ });
  await userEvent.click(screen.getByRole("button", { name: "Shirt numbers" }));
  expect(within(film).getByLabelText("8, not sure")).toBeInTheDocument();
});

it("says so when the numbers could not be read for this kit", async () => {
  FILES["squad_tracks.json"] = { ...DOC, windows: [{ ...DOC.windows[0], read: false }], pieces: DOC.pieces.map(p => ({ ...p, votes: {}, reads: [] })) };
  open();
  expect(await screen.findByText(/could not be read/)).toBeInTheDocument();
  FILES["squad_tracks.json"] = DOC;
});
