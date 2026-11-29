import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useReview } from "./useLabData";

/* Spec 890: labels made just before the Training tab (or a run) closes are not lost. */
const JOB = "c".repeat(32), SHA = "e".repeat(64);
type Call = { url: string; method: string; body?: Record<string, unknown> };

function serve() {
  const calls: Call[] = [];
  let revision = 4;
  let release: (() => void) | null = null;
  const held = { hold: false };
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    if (url.endsWith("/_portal/api/me")) return Response.json({ csrf_token: "synthetic-csrf" });
    const body = init?.body ? JSON.parse(init.body as string) as Record<string, unknown> : undefined;
    calls.push({ url, method, body });
    if (url.endsWith(`/jobs/${JOB}/review`) && method === "PUT") {
      if (held.hold) await new Promise<void>(resolve => { release = resolve; });
      revision = (body!.revision as number) + 1;
      return Response.json({ ...body, revision });
    }
    if (url.endsWith(`/jobs/${JOB}/review`)) return Response.json({ revision, source_sha256: SHA, events: [], identities: [], reviewed_intervals: [], review_complete: false, track_labels: [] });
    throw new Error(`unstubbed ${url}`);
  }));
  return { calls, held, release: () => release?.() };
}

afterEach(() => vi.unstubAllGlobals());

const label = { track_id: 7, team: "own" as const, role: "player" as const };

it("a change still waiting to be saved is sent when the panel closes", async () => {
  const { calls } = serve();
  const { result, unmount } = renderHook(() => useReview(JOB, 60_000));
  await waitFor(() => expect(result.current.review).not.toBeNull());
  act(() => result.current.update(r => ({ ...r, track_labels: [label] })));
  unmount();
  await waitFor(() => expect(calls.filter(c => c.method === "PUT")).toHaveLength(1));
  expect(calls.find(c => c.method === "PUT")!.body).toMatchObject({ revision: 4, track_labels: [label] });
});

it("closing with nothing changed sends nothing", async () => {
  const { calls } = serve();
  const { result, unmount } = renderHook(() => useReview(JOB, 60_000));
  await waitFor(() => expect(result.current.review).not.toBeNull());
  unmount();
  await new Promise(resolve => setTimeout(resolve, 20));
  expect(calls.filter(c => c.method === "PUT")).toHaveLength(0);
});

it("opening the same run again waits for that save, so it shows the label and the new revision", async () => {
  const server = serve();
  server.held.hold = true;
  const first = renderHook(() => useReview(JOB, 60_000));
  await waitFor(() => expect(first.result.current.review).not.toBeNull());
  act(() => first.result.current.update(r => ({ ...r, track_labels: [label] })));
  first.unmount();
  await waitFor(() => expect(server.calls.filter(c => c.method === "PUT")).toHaveLength(1));
  const second = renderHook(() => useReview(JOB, 60_000));
  await new Promise(resolve => setTimeout(resolve, 20));
  // The save is still on its way: the second panel has not asked for the labels yet.
  expect(server.calls.filter(c => c.method === "GET")).toHaveLength(1);
  server.release();
  await waitFor(() => expect(second.result.current.review?.revision).toBe(5));
  expect(server.calls.map(c => c.method)).toEqual(["GET", "PUT", "GET"]);
});

it("a save already on its way when the panel closes is followed by the newer change, on its new revision", async () => {
  const server = serve();
  server.held.hold = true;
  const { result, unmount } = renderHook(() => useReview(JOB, 10));
  await waitFor(() => expect(result.current.review).not.toBeNull());
  act(() => result.current.update(r => ({ ...r, track_labels: [label] })));
  await waitFor(() => expect(server.calls.filter(c => c.method === "PUT")).toHaveLength(1));
  const later = { track_id: 8, team: null, role: "referee" as const };
  act(() => result.current.update(r => ({ ...r, track_labels: [...r.track_labels, later] })));
  unmount();
  server.held.hold = false;
  server.release();
  await waitFor(() => expect(server.calls.filter(c => c.method === "PUT")).toHaveLength(2));
  expect(server.calls.filter(c => c.method === "PUT")[1].body).toMatchObject({ revision: 5, track_labels: [label, later] });
});
