import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { stubFetch } from "../test/render";

// Spec 1790: hiding Hudl or Veo is the account's choice. Every hosted library shares one address, so one kept in the
// browser followed every account signed in there.
const hosted = vi.hoisted(() => ({ on: true }));
vi.mock("../api/hostedFlag", () => ({ get HOSTED() { return hosted.on; } }));
vi.mock("../api/hostedPermissions", () => ({ hostedAllows: () => true }));
const URL_ = "/api/settings/hidden-connections";
const inBrowser = (ids: string[]) => localStorage.setItem("fm.connections.hidden", JSON.stringify(ids));
const fresh = async () => { vi.resetModules(); return import("./connections"); };
beforeEach(() => { hosted.on = true; });
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); localStorage.clear(); });

it("does not take a hosted account's choice from the browser", async () => {
  inBrowser(["veo"]); stubFetch({ [URL_]: { hidden: null } });
  const c = await fresh();
  expect(c.connectionShown("veo")).toBe(true);
  await c.loadHiddenConnections();
  expect(c.connectionShown("veo")).toBe(true);
});
it.each([true, false])("uses what the account saved (hosted: %s)", async (on) => {
  hosted.on = on;
  inBrowser(["veo"]); stubFetch({ [URL_]: { hidden: ["hudl"] } });
  const c = await fresh();
  await c.loadHiddenConnections();
  expect([c.connectionShown("hudl"), c.connectionShown("veo")]).toEqual([false, true]);
});
it("keeps the owner's own install as it was until a choice is saved", async () => {
  hosted.on = false;
  inBrowser(["veo"]); stubFetch({ [URL_]: { hidden: null } });
  const c = await fresh();
  await c.loadHiddenConnections();
  expect(c.connectionShown("veo")).toBe(false);
});
it("shows both where the server gives no answer, or not one it can read", async () => {
  stubFetch({});
  const c = await fresh();
  await c.loadHiddenConnections();
  expect(c.readHidden()).toEqual([]);
  stubFetch({ [URL_]: { hidden: "veo" } });
  await c.loadHiddenConnections();
  expect(c.readHidden()).toEqual([]);
});
it("does not hold the page for a slow answer", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
  const c = await fresh();
  const done = vi.fn();
  void c.loadHiddenConnections().then(done);
  await vi.advanceTimersByTimeAsync(1000);
  expect(done).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1500);
  expect(done).toHaveBeenCalled();
});
it("does not let a slow answer undo a switch used meanwhile", async () => {
  let answer = (_: Response) => {};
  vi.stubGlobal("fetch", vi.fn((_: string, init?: RequestInit) => init?.method === "PUT"
    ? Promise.resolve(Response.json({ hidden: ["veo"] })) : new Promise<Response>((r) => { answer = r; })));
  const c = await fresh();
  const loading = c.loadHiddenConnections();
  await c.saveHidden(["veo"]);
  answer(Response.json({ hidden: [] }));
  await loading;
  expect(c.readHidden()).toEqual(["veo"]);
});
