import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import indexHtml from "../../index.html?raw";
import { THEMES, THEME_KEY, applyTheme, readTheme, resolveTheme, saveTheme, syncThemeFromAccount } from "./theme";

const themesCss = readFileSync("src/themes.css", "utf8"); // Vitest runs from frontend/ and hands CSS imports back empty.

function stubSystem(prefersLight: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("light") ? prefersLight : !prefersLight,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  delete document.documentElement.dataset.theme;
});

describe("theme choice", () => {
  it("defaults to the original dark theme when nothing is saved", () => {
    expect(readTheme()).toBe("dark");
  });

  it("keeps a saved choice across a reload", () => {
    saveTheme("light");
    expect(localStorage.getItem(THEME_KEY)).toBe("light");
    expect(readTheme()).toBe("light");
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("ignores a value that is not a theme", () => {
    localStorage.setItem(THEME_KEY, "neon-pink");
    expect(readTheme()).toBe("dark");
  });

  it("still applies a theme when storage is blocked", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    saveTheme("pitch");
    expect(document.documentElement.dataset.theme).toBe("pitch");
    vi.restoreAllMocks();
  });

  it("follows the device for System", () => {
    stubSystem(true);
    expect(resolveTheme("system")).toBe("light");
    stubSystem(false);
    expect(resolveTheme("system")).toBe("dark");
    applyTheme("system");
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("offers dark, light and further themes", () => {
    const ids = THEMES.map((t) => t.id);
    expect(ids).toEqual(expect.arrayContaining(["system", "dark", "light"]));
    expect(ids.length).toBeGreaterThanOrEqual(5);
  });

  it("applies the saved theme before the app loads, with the same storage key", () => {
    const boot = indexHtml.split("<script>")[1]?.split("</script>")[0] ?? "";
    expect(boot).toContain(`"${THEME_KEY}"`);
    expect(boot).toContain("dataset.theme");
    expect(indexHtml.indexOf("<script>")).toBeLessThan(indexHtml.indexOf("</head>"));
  });
});

// WCAG 2.1 relative luminance and contrast ratio.
function luminance(hex: string): number {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
function tokens(theme: string): Record<string, string> {
  const block = themesCss.split(`/* tokens:${theme} */`)[1]?.split("}")[0] ?? "";
  return Object.fromEntries([...block.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
}

describe.each(THEMES.filter((t) => t.id !== "system" && t.id !== "dark").map((t) => t.id))("%s theme is readable", (id) => {
  const t = tokens(id);
  it("defines every colour the screens use", () => {
    for (const name of ["ink-950", "ink-900", "ink-850", "ink-800", "ink-700", "line", "fg", "fg-muted", "fg-subtle", "accent", "accent-strong"]) {
      expect(t[name], `${id} --color-${name}`).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });
  it("body, secondary and hint text pass WCAG AA on the canvas and on panels", () => {
    for (const surface of ["ink-950", "ink-900", "ink-800"]) {
      expect(contrast(t.fg, t[surface]), `fg on ${surface}`).toBeGreaterThanOrEqual(7);
      expect(contrast(t["fg-muted"], t[surface]), `fg-muted on ${surface}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t["fg-subtle"], t[surface]), `fg-subtle on ${surface}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.accent, t[surface]), `accent on ${surface}`).toBeGreaterThanOrEqual(3);
    }
  });
  it("box borders are visible against the canvas", () => {
    expect(contrast(t.line, t["ink-950"])).toBeGreaterThanOrEqual(1.3);
  });
});

describe("theme saved to the account", () => {
  function account(saved: string | null, ok = true) {
    const calls: { method: string; body?: unknown }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toBe("/api/settings/theme");
      const method = init?.method ?? "GET";
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ method, body });
      if (!ok) return new Response("{}", { status: 503 });
      if (method === "PUT") saved = body.theme;
      return Response.json({ theme: saved });
    }));
    return calls;
  }

  it("takes the account's theme on a new device", async () => {
    account("pitch");
    await syncThemeFromAccount();
    expect(readTheme()).toBe("pitch");
    expect(document.documentElement.dataset.theme).toBe("pitch");
  });

  it("saves a choice to the account as well as this browser", async () => {
    const calls = account("dark");
    expect(await saveTheme("graphite")).toBe(true);
    expect(calls).toContainEqual({ method: "PUT", body: { theme: "graphite" } });
    expect(readTheme()).toBe("graphite");
  });

  it("uploads a choice made before accounts kept themes", async () => {
    localStorage.setItem(THEME_KEY, "midnight");
    const calls = account(null);
    await syncThemeFromAccount();
    expect(calls).toContainEqual({ method: "PUT", body: { theme: "midnight" } });
    expect(readTheme()).toBe("midnight");
  });

  it("does not upload the default when nothing was ever chosen", async () => {
    const calls = account(null);
    await syncThemeFromAccount();
    expect(calls.filter((c) => c.method === "PUT")).toEqual([]);
    expect(readTheme()).toBe("dark");
  });

  it("keeps working on this device when the account cannot be reached", async () => {
    account("light", false);
    localStorage.setItem(THEME_KEY, "pitch");
    await syncThemeFromAccount();
    expect(readTheme()).toBe("pitch");
    expect(await saveTheme("light")).toBe(false);
    expect(readTheme()).toBe("light");
  });

  it("ignores a theme name this build does not know", async () => {
    account("neon");
    localStorage.setItem(THEME_KEY, "graphite");
    await syncThemeFromAccount();
    expect(readTheme()).toBe("graphite");
  });
});
