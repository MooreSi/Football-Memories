import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../test/render";
import { ConnectionsPage } from "./ConnectionsPage";

// Spec 1790: the switches save to the account, not only to this browser.
const URL_ = "/api/settings/hidden-connections";
const idle = { configured: false, busy: false, state: "idle", message: "", matches: [], summary: null };
function open(ok: boolean) {
  const saved: unknown[] = [];
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url === "/api/connectors") return Response.json([]);
    if (url === URL_ && init?.method === "PUT") { const body = JSON.parse(String(init.body)); saved.push(body); return Response.json(ok ? body : {}, { status: ok ? 200 : 503 }); }
    return Response.json(url.endsWith("/account") ? idle : {}, { status: url.endsWith("/account") ? 200 : 599 });
  }));
  renderWithProviders(<ConnectionsPage embedded />);
  return saved;
}
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

it("saves a switch to the account, and nothing by only opening the page", async () => {
  const saved = open(true);
  const veo = await screen.findByRole("switch", { name: /Show Veo/ });
  expect(saved).toEqual([]);
  expect(localStorage.getItem("fm.connections.hidden")).toBeNull();
  await userEvent.click(veo);
  await waitFor(() => expect(saved).toEqual([{ hidden: ["veo"] }]));
  await userEvent.click(veo);
  await waitFor(() => expect(saved).toEqual([{ hidden: ["veo"] }, { hidden: [] }]));
  expect(screen.queryByRole("alert")).toBeNull();
});
it("says so when the choice could not be saved, and still applies it", async () => {
  open(false);
  await userEvent.click(await screen.findByRole("switch", { name: /Show Veo/ }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/not saved/);
  expect(screen.getByRole("switch", { name: /Show Veo/ })).toHaveAttribute("aria-checked", "false");
});
