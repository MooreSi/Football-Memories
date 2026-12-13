import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { stubFetch } from "../../test/render";
import { LabBaseContext, useJobFile, useReview } from "../videoLab/useLabData";
import { matchLink } from "../../lib/veoAsHudl";

// App spec 1280: the shared view reads a published match's runs through its own base, read-only.
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
const JOB = "a".repeat(32), SHARE = `/_portal/api/analysed-matches/${"e".repeat(32)}`;
const wrap = (value: { base: string; readOnly: boolean } | null) => ({ children }: { children: ReactNode }) =>
  <QueryClientProvider client={new QueryClient()}><LabBaseContext.Provider value={value}>{children}</LabBaseContext.Provider></QueryClientProvider>;

it("reads a run's files from the share's base", async () => {
  const calls = stubFetch({ [`${SHARE}/jobs/${JOB}/files/summary.json`]: { ok: true } });
  const { result } = renderHook(() => useJobFile(JOB, "summary.json", true, (v): v is { ok: boolean } => !!v), { wrapper: wrap({ base: SHARE, readOnly: true }) });
  await waitFor(() => expect(result.current.data).toEqual({ ok: true }));
  expect(calls).toEqual([`${SHARE}/jobs/${JOB}/files/summary.json`]);
});

it("never saves labels in the shared view", async () => {
  const calls = stubFetch({ [`${SHARE}/jobs/${JOB}/review`]: { revision: 3, source_sha256: "f", events: [] } });
  const { result } = renderHook(() => useReview(JOB, 5), { wrapper: wrap({ base: SHARE, readOnly: true }) });
  await waitFor(() => expect(result.current.review?.revision).toBe(3));
  result.current.update(r => ({ ...r, review_complete: true }));
  await new Promise(r => setTimeout(r, 50));
  expect(calls).toEqual([`${SHARE}/jobs/${JOB}/review`]);
  expect(result.current.review?.review_complete).toBe(false);
});

it("opens a published analysis on its own page, Veo and Hudl matches on theirs", () => {
  expect(matchLink({ id: `analysed-${"e".repeat(32)}`, source: "veo" })).toBe(`/analysed/${"e".repeat(32)}`);
  expect(matchLink({ id: "veo-1", source: "veo" })).toBe("/veo/veo-1");
  expect(matchLink({ id: "h1" })).toBe("/hudl/h1");
});
