import { afterEach, expect, it, vi } from "vitest";
import { stubFetch } from "../test/render";
import { readLibrary } from "./hudl";

// 25 December 2026: the library is read every 15 seconds and can be 47 MB. One that has not
// changed is not unpacked again, which stopped the page for about a second each time.
const H = "http://127.0.0.1:8766/library";
const lib = (title: string) => [{ id: "a", title, age_group: "U11", capture_key: "k", moments: [{ id: "1", category: "SAM EXAMPLE", time_s: 1, duration_s: 2 }] }];
afterEach(() => vi.unstubAllGlobals());

it("hands back the same large library when nothing changed, and the new one when something did", async () => {
  const large = (title: string) => [{ ...lib(title)[0], tag_error: "x".repeat(1_000_000) }];
  const routes: Record<string, unknown> = { [H]: large("One") };
  stubFetch(routes);
  const first = await readLibrary();
  expect(first[0].moments![0].category).toBe("Sam Example");
  expect(await readLibrary()).toBe(first);
  routes[H] = large("Two");
  const second = await readLibrary();
  expect(second).not.toBe(first);
  expect(second[0].title).toBe("Two");
});

it("still says what went wrong, with its status", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ detail: "Not now" }), { status: 503 })));
  await expect(readLibrary()).rejects.toMatchObject({ message: "Not now", status: 503 });
  vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>", { status: 502 })));
  await expect(readLibrary()).rejects.toMatchObject({ status: 502 });
});

it("reads a small library without waiting for a digest", async () => {
  const digest = vi.spyOn(crypto.subtle, "digest");
  stubFetch({ [H]: lib("Small") });
  expect((await readLibrary())[0].title).toBe("Small");
  expect(digest).not.toHaveBeenCalled();
  digest.mockRestore();
});
