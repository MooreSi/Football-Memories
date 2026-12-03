import { useSyncExternalStore } from "react";

/** Colour themes (owner request 2026-12-03). The choice is kept in this browser's storage
 *  under THEME_KEY and applied as `data-theme` on <html>; index.html applies it before the
 *  first paint so the page never flashes the wrong colours. Colours live in themes.css. */
export const THEME_KEY = "fm.theme";
const EVENT = "fm-theme";

export type ThemeId = "system" | "dark" | "light" | "midnight" | "pitch" | "graphite";

export const THEMES: { id: ThemeId; label: string; description: string; swatch: [string, string, string] }[] = [
  { id: "system", label: "System", description: "Light or dark to match this device.", swatch: ["#151619", "#f6f7f9", "#6375ed"] },
  { id: "dark", label: "Dark", description: "Charcoal with periwinkle highlights. The original look.", swatch: ["#151619", "#26272b", "#a6b1ff"] },
  { id: "light", label: "Light", description: "Clean daylight white with deep blue highlights.", swatch: ["#f4f5f8", "#ffffff", "#3346c4"] },
  { id: "midnight", label: "Midnight", description: "Deep navy under floodlights, electric cyan.", swatch: ["#070c18", "#111a2e", "#22d3ee"] },
  { id: "pitch", label: "Pitch", description: "Dark matchday green with a gold trim.", swatch: ["#08130e", "#13241b", "#e8c25a"] },
  { id: "graphite", label: "Graphite", description: "Neutral black and grey with a warm amber accent.", swatch: ["#0d0d0e", "#1d1d20", "#f5a524"] },
];

const IDS = new Set<string>(THEMES.map((t) => t.id));

export function readTheme(): ThemeId {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved && IDS.has(saved)) return saved as ThemeId;
  } catch {
    /* Storage blocked: fall back to the default. */
  }
  return "dark";
}

/** The palette actually drawn: System resolves to Light or Dark from the device setting. */
export function resolveTheme(id: ThemeId): Exclude<ThemeId, "system"> {
  if (id !== "system") return id;
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function applyTheme(id: ThemeId) {
  const root = document.documentElement;
  const resolved = resolveTheme(id);
  root.dataset.theme = resolved;
  root.style.colorScheme = resolved === "light" ? "light" : "dark";
}

export function saveTheme(id: ThemeId) {
  try {
    localStorage.setItem(THEME_KEY, id);
  } catch {
    /* Applies for this visit even if it cannot be remembered. */
  }
  applyTheme(id);
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(callback: () => void) {
  // Another tab changing the theme, or the device switching light/dark while on System.
  const onStorage = (e: StorageEvent) => { if (e.key === THEME_KEY) { applyTheme(readTheme()); callback(); } };
  const media = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-color-scheme: light)") : null;
  const onMedia = () => { if (readTheme() === "system") applyTheme("system"); callback(); };
  window.addEventListener("storage", onStorage);
  window.addEventListener(EVENT, callback);
  media?.addEventListener?.("change", onMedia);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(EVENT, callback);
    media?.removeEventListener?.("change", onMedia);
  };
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, readTheme, () => "dark" as ThemeId);
  return [theme, saveTheme] as const;
}

/** Called once at start-up: re-applies the saved theme and keeps System and other tabs in step. */
export function watchTheme() {
  applyTheme(readTheme());
  return subscribe(() => {});
}
