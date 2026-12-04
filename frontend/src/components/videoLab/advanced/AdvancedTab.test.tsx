import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../../test/render";
import VideoLabPage from "../../../pages/VideoLabPage";

/* Spec 1080: the Advanced tab's detection switches, on by default, saved through the gateway. */
type Call = { url: string; init?: RequestInit };

function serve(saved: Record<string, boolean> | null = { ball_follows_player: true, new_ball_model: true, new_detector: true }, putStatus = 200) {
  const calls: Call[] = [];
  let current = saved;
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    if (url.endsWith("/_portal/api/me")) return Response.json({ csrf_token: "synthetic-csrf" });
    if (url.endsWith("/detection") && init?.method === "PUT") {
      if (putStatus !== 200) return Response.json({ detail: "no" }, { status: putStatus });
      current = JSON.parse(init.body as string);
      return Response.json(current);
    }
    if (url.endsWith("/detection")) return current ? Response.json(current) : Response.json({ detail: "none" }, { status: 404 });
    if (url.endsWith("/samples")) return Response.json([]);
    if (url.endsWith("/jobs")) return Response.json([]);
    if (url.endsWith("/training")) return Response.json({ requests: [], models: [] });
    if (url.endsWith("/ball-sets")) return Response.json([]);
    return Response.json({ detail: `unstubbed ${url}` }, { status: 599 });
  }));
  return calls;
}

afterEach(() => vi.unstubAllGlobals());

it("sits next to Training and can be linked to", async () => {
  serve();
  renderWithProviders(<VideoLabPage />, "/video-lab?tab=advanced");
  const tabs = await screen.findByRole("tablist", { name: "Video Lab" });
  expect(within(tabs).getByRole("tab", { name: "Advanced" })).toHaveAttribute("aria-selected", "true");
  expect(await screen.findByRole("heading", { name: "Detection options" })).toBeInTheDocument();
});

it("shows every available option on by default", async () => {
  serve();
  renderWithProviders(<VideoLabPage />, "/video-lab?tab=advanced");
  for (const name of ["Ball stays with its player", "New player and ball detector (YOLO26)"])
    await waitFor(() => expect(screen.getByRole("switch", { name })).toHaveAttribute("aria-checked", "true"));
});

it("shows the defaults (all on) when no options are saved yet", async () => {
  serve(null);
  renderWithProviders(<VideoLabPage />, "/video-lab?tab=advanced");
  expect(await screen.findByRole("switch", { name: "Ball stays with its player" })).toHaveAttribute("aria-checked", "true");
});

it("turns one option off and saves exactly that, with CSRF", async () => {
  const calls = serve();
  renderWithProviders(<VideoLabPage />, "/video-lab?tab=advanced");
  const model = await screen.findByRole("switch", { name: "New player and ball detector (YOLO26)" });
  await waitFor(() => expect(model).toHaveAttribute("aria-checked", "true"));
  await userEvent.click(model);
  const put = await waitFor(() => { const c = calls.find(x => x.url.endsWith("/detection") && x.init?.method === "PUT"); if (!c) throw new Error("not saved"); return c; });
  expect(JSON.parse(put.init?.body as string)).toEqual({ ball_follows_player: true, new_ball_model: true, new_detector: false });
  expect((put.init?.headers as Record<string, string>)["X-CSRF-Token"]).toBe("synthetic-csrf");
  await waitFor(() => expect(screen.getByRole("switch", { name: "New player and ball detector (YOLO26)" })).toHaveAttribute("aria-checked", "false"));
  expect(screen.getByRole("switch", { name: "Ball stays with its player" })).toHaveAttribute("aria-checked", "true");
});

it("says plainly when only the admin may change the options", async () => {
  serve(undefined, 403);
  renderWithProviders(<VideoLabPage />, "/video-lab?tab=advanced");
  const sw = await screen.findByRole("switch", { name: "New player and ball detector (YOLO26)" });
  await waitFor(() => expect(sw).toHaveAttribute("aria-checked", "true"));
  await userEvent.click(sw);
  expect(await screen.findByRole("alert")).toHaveTextContent("Only the admin can change these settings.");
  expect(screen.getByRole("switch", { name: "New player and ball detector (YOLO26)" })).toHaveAttribute("aria-checked", "true");
});

it("moves between all three tabs with the arrow keys", async () => {
  serve();
  renderWithProviders(<VideoLabPage />, "/video-lab?tab=training");
  const tabs = await screen.findByRole("tablist", { name: "Video Lab" });
  within(tabs).getByRole("tab", { name: "Training" }).focus();
  await userEvent.keyboard("{ArrowRight}");
  await waitFor(() => expect(within(tabs).getByRole("tab", { name: "Advanced" })).toHaveAttribute("aria-selected", "true"));
  await userEvent.keyboard("{ArrowRight}");
  await waitFor(() => expect(within(tabs).getByRole("tab", { name: "Analysis" })).toHaveAttribute("aria-selected", "true"));
  await userEvent.keyboard("{ArrowLeft}");
  await waitFor(() => expect(within(tabs).getByRole("tab", { name: "Advanced" })).toHaveAttribute("aria-selected", "true"));
});

it("shows the new ball model as not available yet, and says why, since it did not beat ball-v2", async () => {
  const calls = serve();
  renderWithProviders(<VideoLabPage />, "/video-lab?tab=advanced");
  const sw = await screen.findByRole("switch", { name: "New ball model" });
  expect(sw).toBeDisabled();
  expect(sw).toHaveAttribute("aria-checked", "false");
  expect(screen.getByText(/Not available yet/)).toBeInTheDocument();
  expect(screen.getByText(/77 of 130/)).toBeInTheDocument();
  await userEvent.click(sw);
  expect(calls.some(c => c.url.endsWith("/detection") && c.init?.method === "PUT")).toBe(false);
});
