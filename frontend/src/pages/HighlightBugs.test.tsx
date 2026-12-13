import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders, stubFetch } from "../test/render";
import { App } from "../App";
import { HudlMatchPage } from "./HudlMatchPage";

// Owner request 13 December 2026 (mockup B): both highlight panels use broadcast bugs, goals
// in their own colour, and the long help text folds behind a "How this works" button.
// Synthetic data only.
const H = "http://127.0.0.1:8766";
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

it("shows Veo highlights as bugs with goals marked, and folds the help text", async () => {
  const match = { id: "veo-a", source: "veo", title: "261108 RJ vs Northgate CB", age_group: "U11", available: true, duration_s: 3300,
    moments: [{ id: "h1", category: "SHOT ON GOAL", time_s: 64, duration_s: 20, ai: true }, { id: "h2", category: "GOAL", time_s: 300, duration_s: 20 }] };
  stubFetch({ [`${H}/veo/library`]: [match], [`${H}/veo/account`]: { configured: true, busy: false, state: "ready", message: "", summary: null, match_id: "veo-a", stream_url: `${H}/veo/stream/tok` },
    [`${H}/veo/action`]: { accepted: true }, [`${H}/library`]: [], [`${H}/account`]: { configured: false, state: "idle", busy: false },
    "/api/settings/home-teams": { hudl: null, veo: null }, "/api/notes": [] });
  renderWithProviders(<App />, "/veo/veo-a");
  const list = await screen.findByRole("list", { name: "Veo highlights" });
  const tones = within(list).getAllByRole("listitem").map(li => li.getAttribute("data-tone"));
  expect(tones).toEqual(["moment", "goal"]);
  const panel = screen.getByRole("region", { name: "Veo highlight moments" });
  expect(within(panel).queryByText(/N and B step through them/)).not.toBeInTheDocument();
  const help = within(panel).getByRole("button", { name: "How this works" });
  expect(help).toHaveAttribute("aria-expanded", "false");
  await userEvent.setup().click(help);
  expect(help).toHaveAttribute("aria-expanded", "true");
  expect(within(panel).getByText(/N and B step through them/)).toBeInTheDocument();
});

it("shows Hudl moments as bugs with goals marked, and folds the help text", async () => {
  const t = (id: string, category: string, time_s: number) => ({ id, category, time_s, duration_s: 5 });
  stubFetch({
    [`${H}/library`]: [{ id: "a", title: "261101 U11 v Derby County", age_group: "U11", tag_status: "synced",
      moments: [t("c1", "ROVERS CHANCE", 30), t("g1", "OPPOSITION GOAL", 110)] }],
    [`${H}/account`]: { configured: true, state: "ready", busy: false, match_id: "a", stream_url: `${H}/stream/x/playlist.m3u8` },
    [`${H}/account/action`]: { accepted: true }, "/api/notes": [], "/api/scores": {}, "/api/watching": { ok: true }, "/api/players": [],
  });
  renderWithProviders(<Routes><Route path="/hudl/:id" element={<HudlMatchPage />} /></Routes>, "/hudl/a");
  const panel = await screen.findByRole("region", { name: "Hudl tagged moments" });
  const list = within(panel).getByRole("list", { name: "Hudl moments" });
  const tones = within(list).getAllByRole("listitem").map(li => [li.textContent, li.getAttribute("data-tone")]);
  expect(tones).toEqual([[expect.stringContaining("ROVERS CHANCE"), "moment"], [expect.stringContaining("OPPOSITION GOAL"), "goal"]]);
  expect(within(panel).queryByText(/encoded as H.264/)).not.toBeInTheDocument();
  await userEvent.setup().click(within(panel).getByRole("button", { name: "How this works" }));
  expect(within(panel).getByText(/encoded as H.264/)).toBeInTheDocument();
});
