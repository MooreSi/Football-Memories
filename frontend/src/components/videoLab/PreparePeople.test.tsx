import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../test/render";
import { PrepareGrouping } from "./TeamSetup";

afterEach(() => { vi.unstubAllGlobals(); });

it("offers to update a run made before people existed, as a new run from the same footage (spec 930)", async () => {
  const posts: { url: string; body: unknown; csrf: string | null }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith("/_portal/api/me")) return Response.json({ csrf_token: "synthetic-csrf" });
    posts.push({ url, body: JSON.parse(init!.body as string), csrf: new Headers(init!.headers).get("X-CSRF-Token") });
    return Response.json({ id: "b".repeat(32) }, { status: 202 });
  }));
  const queued = vi.fn();
  renderWithProviders(<PrepareGrouping people jobId={"a".repeat(32)} sourceHash={"f".repeat(64)} onQueued={queued} />);
  expect(screen.getByRole("region", { name: "People" })).toHaveTextContent("a tag stays with one person");
  await userEvent.click(screen.getByRole("button", { name: "Update people" }));
  await waitFor(() => expect(queued).toHaveBeenCalledWith("b".repeat(32)));
  expect(posts).toEqual([{ url: expect.stringMatching(new RegExp(`/jobs/${"a".repeat(32)}/prepare-review$`)), body: { source_sha256: "f".repeat(64) }, csrf: "synthetic-csrf" }]);
});

it("offers to find the match ball on a run made before ball paths, as a new run from the same footage (spec 940)", async () => {
  const posts: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url.endsWith("/_portal/api/me")) return Response.json({ csrf_token: "synthetic-csrf" });
    posts.push(url);
    return Response.json({ id: "b".repeat(32) }, { status: 202 });
  }));
  const queued = vi.fn();
  renderWithProviders(<PrepareGrouping ball jobId={"a".repeat(32)} sourceHash={"f".repeat(64)} onQueued={queued} />);
  expect(screen.getByRole("region", { name: "Match ball" })).toHaveTextContent("spare balls");
  await userEvent.click(screen.getByRole("button", { name: "Update ball" }));
  await waitFor(() => expect(queued).toHaveBeenCalledWith("b".repeat(32)));
  expect(posts).toEqual([expect.stringMatching(/\/prepare-review$/)]);
});
