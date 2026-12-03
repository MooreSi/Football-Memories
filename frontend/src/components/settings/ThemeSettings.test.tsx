import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../test/render";
import { SettingsLayout } from "../../pages/SettingsPage";
import { ThemeSettings } from "./ThemeSettings";

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  delete document.documentElement.dataset.theme;
});

it("lists Themes between Connections and Update in the settings tabs", () => {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({})));
  renderWithProviders(<SettingsLayout />);
  const names = screen.getAllByRole("link").map((l) => l.textContent?.trim());
  expect(names.indexOf("Themes")).toBe(names.indexOf("Connections") + 1);
  expect(names.indexOf("Update")).toBe(names.indexOf("Themes") + 1);
  expect(screen.getByRole("link", { name: "Themes" })).toHaveAttribute("href", "/settings/themes");
});

it("marks the current theme and switches the whole app when another is picked", async () => {
  renderWithProviders(<ThemeSettings />);
  expect(screen.getByRole("radio", { name: /Dark/ })).toBeChecked();
  await userEvent.click(screen.getByRole("radio", { name: /Light/ }));
  expect(screen.getByRole("radio", { name: /Light/ })).toBeChecked();
  expect(document.documentElement.dataset.theme).toBe("light");
  expect(localStorage.getItem("fm.theme")).toBe("light");
});

it("shows the saved theme after the page is opened again", () => {
  localStorage.setItem("fm.theme", "pitch");
  renderWithProviders(<ThemeSettings />);
  expect(screen.getByRole("radio", { name: /Pitch/ })).toBeChecked();
});
