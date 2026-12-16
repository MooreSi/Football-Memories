import { afterEach, expect, it, vi } from "vitest";
import { storageGet, storageRemove, storageSet } from "./safeStorage";
import { scopedHudlAction } from "./archiveFilters";

afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); });

it("reads, writes and removes through localStorage", () => {
  storageSet("fm.k", "v");
  expect(localStorage.getItem("fm.k")).toBe("v");
  expect(storageGet("fm.k")).toBe("v");
  storageRemove("fm.k");
  expect(storageGet("fm.k")).toBeNull();
});

it("acts as empty storage when the browser blocks it instead of throwing", () => {
  const blocked = () => { throw new DOMException("blocked", "SecurityError"); };
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
  vi.spyOn(Storage.prototype, "removeItem").mockImplementation(blocked);
  expect(storageGet("fm.k")).toBeNull();
  expect(() => storageSet("fm.k", "v")).not.toThrow();
  expect(() => storageRemove("fm.k")).not.toThrow();
  expect(scopedHudlAction({ action: "refresh" })).toEqual({ action: "refresh" });
});
