import { screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "../../App";
import { renderWithProviders, stubFetch } from "../../test/render";
import { allowedLabIdentity } from "../PlayerLabAccess";
import { PlayerTagsLink, PlayerTagsRoute } from "./PlayerTagsAccess";

// App spec 1720: the Player Tags button and page, only for an account with that switch.
vi.mock("../../api/hostedFlag", () => ({ HOSTED: true }));
vi.mock("../hudl/useHudlAutoCheck", () => ({ useHudlAutoCheck: () => undefined }));
vi.mock("../veo/useVeoAutoCheck", () => ({ useVeoAutoCheck: () => undefined }));
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

const LAMBRO = { role: "user", stage: "full", email: "lambro@example.test", labs: { player_lab: false, video_lab: false }, player_tags: true };
const me = (body: unknown) => { const fetchMock = vi.fn(async (_url: RequestInfo | URL) => Response.json(body)); vi.stubGlobal("fetch", fetchMock); return fetchMock; };

it("shows the button to an account with the switch, whatever its role and labs", async () => {
  me(LAMBRO);
  renderWithProviders(<PlayerTagsLink />);
  expect(await screen.findByRole("link", { name: /Player Tags/ })).toHaveAttribute("href", "/player-tags");
});

it.each([
  { role: "user", stage: "full", email: "parent@example.test", labs: { player_lab: true, video_lab: true } }, // both labs, not the switch
  { role: "user", stage: "full", email: "parent@example.test", player_tags: false },
  { role: "admin", stage: "full", email: "admin@example.test" }, // a gateway that does not know the switch yet
  { role: "admin", stage: "mfa", email: "admin@example.test", player_tags: true },
  { role: "user", stage: "full", player_tags: true }, // nobody in particular
  {},
])("hides the button and the page, and asks for no match, for %j", async body => {
  const fetchMock = me(body);
  renderWithProviders(<><PlayerTagsLink /><PlayerTagsRoute /></>);
  expect(await screen.findByText(/Player Tags is not switched on for this account/)).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /Player Tags/ })).toBeNull();
  expect(fetchMock.mock.calls.every(call => String(call[0]).includes("/_portal/api/me"))).toBe(true);
});

it("fails closed when the account cannot be read", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 401 })));
  renderWithProviders(<><PlayerTagsLink /><PlayerTagsRoute /></>);
  expect(await screen.findByText(/Player Tags is not switched on for this account/)).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /Player Tags/ })).toBeNull();
});

it("is never offered outside a hosted library", () => {
  expect(allowedLabIdentity(LAMBRO, false, "player_tags")).toBeNull();
  expect(allowedLabIdentity(LAMBRO, true, "player_tags")).toBe("lambro@example.test");
  // The switch opens neither lab.
  expect(allowedLabIdentity(LAMBRO, true, "video_lab")).toBeNull();
  expect(allowedLabIdentity(LAMBRO, true, "player_lab")).toBeNull();
});

const routes = (who: object) => ({ "/_portal/api/me": who, "/_portal/api/connections": { hudl: { confirmed_at: null }, veo: { confirmed_at: "2026-11-23" } }, "/_portal/api/update": {}, "/api/alerts/seen": {},
  "/api/preferences": { primary_player_id: null }, "/api/players": [], "/_portal/api/analysed-matches": [], [`${window.location.origin}/helper/library`]: [] });

it("sits straight after My Player in the top bar and opens the page", async () => {
  stubFetch(routes(LAMBRO));
  renderWithProviders(<App />, "/player-tags");
  const nav = screen.getByRole("navigation", { name: "Main" });
  const tags = await within(nav).findByRole("link", { name: /Player Tags/ });
  const names = within(nav).getAllByRole("link").map(l => l.textContent);
  expect(names[names.indexOf("My Player") + 1]).toBe("Player Tags");
  expect(tags).toHaveAttribute("aria-current", "page");
  expect(within(nav).getByRole("link", { name: "My Player" })).not.toHaveAttribute("aria-current");
  expect(await screen.findByRole("heading", { name: "Player Tags" })).toBeInTheDocument();
});

it("is not in the top bar without the switch", async () => {
  stubFetch(routes({ ...LAMBRO, player_tags: false }));
  renderWithProviders(<App />, "/player");
  const nav = screen.getByRole("navigation", { name: "Main" });
  await within(nav).findByRole("link", { name: "My Player" });
  await screen.findByRole("heading", { name: /Choose your player|Add your player|My Player/ }).catch(() => null);
  expect(within(nav).queryByRole("link", { name: /Player Tags/ })).toBeNull();
});
