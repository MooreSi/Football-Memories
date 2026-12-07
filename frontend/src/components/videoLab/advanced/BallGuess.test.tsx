import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../../test/render";
import VideoLabPage from "../../../pages/VideoLabPage";

/* Spec 1130: the Advanced switch for the guessed ball in gaps. Off until the owner turns it on;
   saved through the gateway's own endpoint. */
type Call = { url: string; init?: RequestInit };

function serve(show: boolean | null = false) {
  const calls: Call[] = [];
  let current = show;
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    if (url.endsWith("/_portal/api/me")) return Response.json({ csrf_token: "synthetic-csrf" });
    if (url.endsWith("/detection")) return Response.json({ ball_follows_player: true, new_ball_model: true, new_detector: true });
    if (url.endsWith("/ball-guess") && init?.method === "PUT") {
      current = JSON.parse(init.body as string).show;
      return Response.json({ show: current });
    }
    if (url.endsWith("/ball-guess")) return current === null ? Response.json({ detail: "no" }, { status: 404 }) : Response.json({ show: current });
    if (url.endsWith("/samples")) return Response.json([]);
    if (url.endsWith("/jobs")) return Response.json([]);
    if (url.endsWith("/training")) return Response.json({ requests: [], models: [] });
    if (url.endsWith("/ball-sets")) return Response.json([]);
    return Response.json({ detail: `unstubbed ${url}` }, { status: 599 });
  }));
  return calls;
}

afterEach(() => vi.unstubAllGlobals());

const NAME = "Guessed ball in gaps";

it("is off by default, also when the gateway has nothing saved", async () => {
  serve(null);
  renderWithProviders(<VideoLabPage />, "/video-lab?tab=advanced");
  expect(await screen.findByRole("switch", { name: NAME })).toHaveAttribute("aria-checked", "false");
});

it("turns on and saves through its own endpoint with CSRF", async () => {
  const calls = serve(false);
  renderWithProviders(<VideoLabPage />, "/video-lab?tab=advanced");
  const sw = await screen.findByRole("switch", { name: NAME });
  await userEvent.click(sw);
  const put = await waitFor(() => { const c = calls.find(x => x.url.endsWith("/ball-guess") && x.init?.method === "PUT"); if (!c) throw new Error("not saved"); return c; });
  expect(JSON.parse(put.init?.body as string)).toEqual({ show: true });
  expect((put.init?.headers as Record<string, string>)["X-CSRF-Token"]).toBe("synthetic-csrf");
  await waitFor(() => expect(screen.getByRole("switch", { name: NAME })).toHaveAttribute("aria-checked", "true"));
  expect(calls.some(c => c.url.endsWith("/detection") && c.init?.method === "PUT")).toBe(false);
});
