import { afterEach, expect, it, vi } from "vitest";
import { codeKey, codesVersion, sameCode, setCodeAliases } from "./codes";

afterEach(() => { setCodeAliases(new Map()); vi.restoreAllMocks(); });

it("compares codes blind to case and spacing", () => {
  expect(codeKey("  demo   Player ")).toBe("DEMO PLAYER");
  expect(sameCode("Demo Player", "DEMO  PLAYER")).toBe(true);
  expect(sameCode("Demo Player", "Demo Players")).toBe(false);
});

// 25 December 2026: a library holds some 300,000 tags under a few hundred codes. Reading the
// text again for every tag froze the page for seconds on each page change.
it("reads each code once, however many tags carry it", () => {
  const split = vi.spyOn(String.prototype, "split");
  for (let i = 0; i < 1000; i++) codeKey("Only Read Once");
  expect(split.mock.calls.length).toBeLessThanOrEqual(1);
});

it("follows a player's other spellings as soon as they change", () => {
  expect(codeKey("Sami Example")).toBe("SAMI EXAMPLE");
  const before = codesVersion();
  setCodeAliases(new Map([["SAMI EXAMPLE", "SAMMY EXAMPLE"]]));
  expect(codeKey("Sami Example")).toBe("SAMMY EXAMPLE");
  expect(codesVersion()).not.toBe(before);
  const now = codesVersion();
  setCodeAliases(new Map([["SAMI EXAMPLE", "SAMMY EXAMPLE"]]));
  expect(codesVersion()).toBe(now);
});
