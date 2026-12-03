import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../test/render";
import LabelFramesPage from "./LabelFramesPage";

// Spec 670: confirm or correct the detector's boxes; only confirmed frames train it.
const ID = "b".repeat(32), SHA = "c".repeat(64);
const set = {
  id: ID, match_title: "RCW vs CG", source_sha256: SHA, width: 1920, height: 1080,
  presort: { "1": { ball: "visible", note: "by the corner flag" } },
  frames: [
    { index: 1, time_s: 12, image: "frames/0001.jpg", reasons: ["players overlap"], proposals: [{ kind: "person", box: [0.1, 0.2, 0.12, 0.3], score: 0.9 }, { kind: "ball", box: [0.4, 0.4, 0.405, 0.41], score: 0.8 }] },
    { index: 2, time_s: 75, image: "frames/0002.jpg", reasons: ["random"], proposals: [] },
  ],
};

function serve(put: (body: unknown) => Response) {
  const calls: { url: string; init?: RequestInit }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    if (url === "/_portal/api/me") return Response.json({ csrf_token: "t" });
    if (url.endsWith("/label-sets")) return Response.json([{ id: ID, match_title: "RCW vs CG", frames: 2, confirmed: 0, revision: 0 }]);
    if (url.endsWith(`/label-sets/${ID}`)) return Response.json(set);
    if (url.endsWith(`/label-sets/${ID}/labels`)) return init?.method === "PUT" ? put(JSON.parse(String(init.body))) : Response.json({ revision: 0, source_sha256: SHA, frames: {} });
    throw new Error(`unstubbed ${url}`);
  }));
  return calls;
}
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it("confirming a frame saves the boxes you kept, as human labels, and moves to the next frame", async () => {
  const calls = serve(body => Response.json({ ...(body as object), revision: 1, label_origin: "human_reviewed" }));
  renderWithProviders(<LabelFramesPage />);
  fireEvent.click(await screen.findByRole("button", { name: /RCW vs CG.*0 of 2 confirmed/ }));
  expect(await screen.findByRole("img", { name: "Frame 1 of 2 at 0:12" })).toBeInTheDocument();
  expect(screen.getByText("Players overlap")).toBeInTheDocument();
  expect(screen.getByText(/Assistant pre-sort: ball visible, by the corner flag/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Remove person box 1" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm frame" }));
  await screen.findByRole("img", { name: "Frame 2 of 2 at 1:15" });
  const put = calls.find(c => c.init?.method === "PUT")!;
  expect((put.init!.headers as Record<string, string>)["X-CSRF-Token"]).toBe("t");
  expect(JSON.parse(String(put.init!.body))).toEqual({ revision: 0, source_sha256: SHA, frames: { 1: { status: "confirmed", boxes: [{ kind: "ball", box: [0.4, 0.4, 0.405, 0.41] }] } } });
});

it("skipping saves the frame as skipped, and a stale window is told to reload", async () => {
  serve(() => new Response("{}", { status: 409 }));
  renderWithProviders(<LabelFramesPage />);
  fireEvent.click(await screen.findByRole("button", { name: /RCW vs CG/ }));
  await screen.findByRole("img", { name: "Frame 1 of 2 at 0:12" });
  fireEvent.click(screen.getByRole("button", { name: "Skip frame" }));
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Labels changed in another window"));
  expect(screen.getByRole("img", { name: "Frame 1 of 2 at 0:12" })).toBeInTheDocument();
});

// Spec 970: sets of frames at moments the Lab had no ball: balls only, opened from a link.
const BALLS = "d".repeat(32);
const ballSet = { id: BALLS, match_title: "U11 v SW", source_sha256: SHA, width: 1920, height: 1080, kinds: ["ball"],
  frames: [{ index: 1, time_s: 138, image: "frames/0001.jpg", reasons: ["ball unseen"], proposals: [{ kind: "ball", box: [0.7, 0.6, 0.71, 0.62], score: 0.5 }] }] };

function serveBoth() {
  const puts: unknown[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/_portal/api/me") return Response.json({ csrf_token: "t" });
    if (url.endsWith("/label-sets")) return Response.json([{ id: ID, match_title: "RCW vs CG", frames: 2, confirmed: 0, revision: 0, kinds: null, created_at: null }, { id: BALLS, match_title: "U11 v SW", frames: 1, confirmed: 0, revision: 0, kinds: ["ball"], created_at: "2026-12-03T15:00:00+00:00" }]);
    for (const s of [set, ballSet]) {
      if (url.endsWith(`/label-sets/${s.id}`)) return Response.json(s);
      if (url.endsWith(`/label-sets/${s.id}/labels`)) { if (init?.method !== "PUT") return Response.json({ revision: 0, source_sha256: SHA, frames: {} }); puts.push(JSON.parse(String(init.body))); return Response.json({ ...(puts.at(-1) as object), revision: 1 }); }
    }
    return new Response("{}", { status: 404 });
  }));
  return puts;
}
function draw(from: number[], to: number[]) {
  const area = screen.getByLabelText("Drag to draw a box");
  area.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 500, right: 1000, bottom: 500, x: 0, y: 0, toJSON: () => ({}) });
  fireEvent.pointerDown(area, { clientX: from[0], clientY: from[1], pointerId: 1 });
  fireEvent.pointerUp(area, { clientX: to[0], clientY: to[1], pointerId: 1 });
}

it("a set named in the link opens without choosing it from the list", async () => {
  serveBoth();
  renderWithProviders(<LabelFramesPage />, `/video-lab/labels?set=${BALLS}`);
  expect(await screen.findByRole("img", { name: "Frame 1 of 1 at 2:18" })).toBeInTheDocument();
});

it("a link to a set that is not yours shows the list and says so", async () => {
  serveBoth();
  renderWithProviders(<LabelFramesPage />, `/video-lab/labels?set=${"e".repeat(32)}`);
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the label set");
  expect(await screen.findByRole("button", { name: /RCW vs CG/ })).toBeInTheDocument();
});

it("the list says which sets are missed balls", async () => {
  serveBoth();
  renderWithProviders(<LabelFramesPage />);
  expect(await screen.findByRole("button", { name: /U11 v SW.*0 of 1 confirmed.*missed balls/ })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /RCW vs CG/ })).not.toHaveTextContent("missed balls");
});

it("a balls-only set offers no Person tool, says what to do, and P does not switch to people", async () => {
  const puts = serveBoth();
  renderWithProviders(<LabelFramesPage />, `/video-lab/labels?set=${BALLS}`);
  await screen.findByRole("img", { name: "Frame 1 of 1 at 2:18" });
  expect(screen.queryByRole("group", { name: "Box to draw" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Person (P)" })).toBeNull();
  expect(screen.getByText(/Draw a box round every ball you can see/)).toBeInTheDocument();
  expect(screen.getByText(/confirm the frame with no box/)).toBeInTheDocument();
  fireEvent.keyDown(window, { key: "p" });
  draw([100, 100], [120, 115]);
  expect(screen.getByRole("button", { name: "Remove ball box 2" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Remove person box/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Confirm frame" }));
  await waitFor(() => expect(puts).toHaveLength(1));
  expect(puts[0]).toEqual({ revision: 0, source_sha256: SHA, frames: { 1: { status: "confirmed", boxes: [{ kind: "ball", box: [0.7, 0.6, 0.71, 0.62] }, { kind: "ball", box: [0.1, 0.2, 0.12, 0.23] }] } } });
});

it("a set that does not say its kinds keeps both tools, and P draws people", async () => {
  serveBoth();
  renderWithProviders(<LabelFramesPage />, `/video-lab/labels?set=${ID}`);
  await screen.findByRole("img", { name: "Frame 1 of 2 at 0:12" });
  expect(screen.getByRole("group", { name: "Box to draw" })).toBeInTheDocument();
  expect(screen.queryByText(/Draw a box round every ball you can see/)).toBeNull();
  fireEvent.keyDown(window, { key: "p" });
  draw([100, 100], [120, 160]);
  expect(screen.getByRole("button", { name: "Remove person box 2" })).toBeInTheDocument();
});
