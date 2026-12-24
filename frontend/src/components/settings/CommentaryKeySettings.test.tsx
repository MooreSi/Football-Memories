import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../test/render";
import { AdvancedSettings } from "./AdvancedSettings";
vi.mock("../../api/hostedFlag", () => ({ HOSTED: true }));
afterEach(() => vi.unstubAllGlobals());

// Spec 1580 (owner, 24 December 2026): "Add the ai key field settings > advanced and only visible to the admin user".
const KEY = "sk-ant-api03-planted";
type Reply = { status?: number; body: unknown };
function serve({ role = "admin", start = { available: true, saved: false } as unknown, get, put }: { role?: string; start?: unknown; get?: Reply; put?: Reply } = {}) {
  const calls: { url: string; init?: RequestInit }[] = [];
  let state = start;
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    if (url.endsWith("/me")) return Response.json({ role, stage: "full", csrf_token: "fresh-csrf" });
    if (url.endsWith("/commentary-key")) {
      const reply = init?.method === "PUT" ? put : !init?.method ? get : undefined;
      if (reply) return Response.json(reply.body, { status: reply.status ?? 200 });
      if (init?.method) state = { available: true, saved: init.method === "PUT" };
      return Response.json(state);
    }
    return Response.json([]);
  }));
  return { writes: () => calls.filter(c => c.url.endsWith("/commentary-key") && c.init?.method), calls };
}
const field = () => screen.findByLabelText("Claude API key");

it("saves the key with fresh CSRF, then clears the field and never shows the key", async () => {
  const { writes } = serve();
  renderWithProviders(<AdvancedSettings />);
  const input = await field();
  expect(input).toHaveAttribute("type", "password");
  expect(screen.getByText("No key saved. AI Commentary is off.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Save key" })).toBeDisabled();
  await userEvent.type(input, ` ${KEY} `);
  await userEvent.click(screen.getByRole("button", { name: "Save key" }));
  expect(await screen.findByText("Key saved. AI Commentary is on.")).toBeInTheDocument();
  expect(input).toHaveValue("");
  expect(document.body.innerHTML).not.toContain(KEY);
  expect(writes()).toEqual([{ url: "/_admin/api/commentary-key", init: { method: "PUT", credentials: "same-origin",
    headers: { "Content-Type": "application/json", "X-CSRF-Token": "fresh-csrf" }, body: JSON.stringify({ key: KEY }) } }]);
});

it("removes a saved key only after a second click", async () => {
  const { writes } = serve({ start: { available: true, saved: true } });
  renderWithProviders(<AdvancedSettings />);
  await userEvent.click(await screen.findByRole("button", { name: "Remove key" }));
  expect(writes()).toEqual([]);
  await userEvent.click(screen.getByRole("button", { name: "Keep key" }));
  await userEvent.click(screen.getByRole("button", { name: "Remove key" }));
  await userEvent.click(screen.getByRole("button", { name: "Yes, remove key" }));
  expect(await screen.findByText("No key saved. AI Commentary is off.")).toBeInTheDocument();
  expect(writes().map(c => c.init?.method)).toEqual(["DELETE"]);
  expect(screen.queryByRole("button", { name: "Remove key" })).toBeNull();
});

it("says why a key was refused and keeps it in the field to correct", async () => {
  serve({ put: { status: 400, body: { detail: "That does not look like a Claude API key." } } });
  renderWithProviders(<AdvancedSettings />);
  await userEvent.type(await field(), "nonsense");
  await userEvent.click(screen.getByRole("button", { name: "Save key" }));
  expect(await screen.findByText("That does not look like a Claude API key.")).toHaveAttribute("role", "alert");
  expect(await field()).toHaveValue("nonsense");
});

it.each([["a gateway without the route", { status: 404, body: {} }], ["a gateway without the file", { body: { available: false, saved: false } }]])(
  "leaves the field out on %s", async (_name, get) => {
    const { calls } = serve({ get });
    renderWithProviders(<AdvancedSettings />);
    await screen.findByRole("button", { name: "Update all users" });
    await waitFor(() => expect(calls.some(c => c.url.endsWith("/commentary-key"))).toBe(true));
    await waitFor(() => expect(screen.queryByText("Checking the Claude API key")).toBeNull());
    expect(screen.queryByLabelText("Claude API key")).toBeNull();
  });

it("shows nothing to, and asks nothing for, a family user", async () => {
  const { calls } = serve({ role: "user" });
  renderWithProviders(<AdvancedSettings />);
  expect(await screen.findByText(/only available to the signed-in admin/)).toBeInTheDocument();
  expect(screen.queryByLabelText("Claude API key")).toBeNull();
  expect(calls.map(c => c.url)).toEqual(["/_portal/api/me"]);
});
