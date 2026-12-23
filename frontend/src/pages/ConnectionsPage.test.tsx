import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders, stubFetch } from "../test/render";
import { ConnectionsPage } from "./ConnectionsPage";

afterEach(() => vi.unstubAllGlobals());

describe("ConnectionsPage", () => {
  it("asks for the Hudl account in one place only, the saved-account form (owner request 2026-12-23)", async () => {
    stubFetch({
      "/api/connectors": [{
        id: "hudl", name: "Hudl", available: false, reason: "Desktop capture helper", docs: "HUDL_INTEGRATION.md",
        limitations: ["The capture helper runs on your desktop with Chrome and ffmpeg, outside Docker."], capabilities: {},
      }],
      "http://127.0.0.1:8766/account": { configured: false, busy: false, state: "idle", message: "", matches: [] },
    });
    renderWithProviders(<ConnectionsPage />);
    const hudl = await screen.findByRole("region", { name: "Hudl" });
    expect(await within(hudl).findByLabelText("Hudl username")).toBeInTheDocument();
    expect(within(hudl).getByLabelText("Hudl password")).toBeInTheDocument();
    expect(within(hudl).queryByRole("link", { name: /sign in/i })).toBeNull();
    expect(within(hudl).queryByText(/does not connect this app/i)).toBeNull();
    expect(within(hudl).queryByText(/outside Docker/)).toBeNull();
    expect(within(hudl).queryByText(/in the project folder/)).toBeNull();
  });

  it("explains why Hudl is unavailable and offers no dead connect button", async () => {
    stubFetch({
      "/api/connectors": [
        {
          id: "hudl", name: "Hudl", available: false,
          reason: "Hudl's Terms of Service prohibit automated access.",
          docs: "HUDL_INTEGRATION.md", limitations: [],
          capabilities: { list_matches: false, import_files: false },
        },
        {
          id: "local_import", name: "Import from folder", available: true, reason: "",
          docs: "", limitations: [], capabilities: { list_matches: false, import_files: true },
        },
      ],
    });
    renderWithProviders(<ConnectionsPage />);
    expect(await screen.findByText(/Terms of Service prohibit/)).toBeInTheDocument();
    expect(screen.getByText("Not available")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /connect/i })).toBeNull();
  });

  it("puts Veo beside Hudl where Import from folder was (owner request 2026-11-13)", async () => {
    stubFetch({
      "/api/connectors": [
        { id: "hudl", name: "Hudl", available: true, reason: "", docs: "", limitations: [], capabilities: {} },
        { id: "local_import", name: "Import from folder", available: true, reason: "", docs: "", limitations: [], capabilities: {} },
      ],
      "http://127.0.0.1:8766/veo/account": { configured: true, busy: false, state: "ready", message: "Connected to Veo", summary: null },
    });
    renderWithProviders(<ConnectionsPage />);
    const hudl = await screen.findByRole("region", { name: "Hudl" });
    const veo = screen.getByRole("region", { name: "Veo" });
    expect(hudl.parentElement).toBe(veo.parentElement);
    expect(screen.queryByRole("region", { name: "Import from folder" })).toBeNull();
    expect(await within(veo).findByText("Connected")).toBeInTheDocument();
  });
});
