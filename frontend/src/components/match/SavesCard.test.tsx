import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { GoalsSource } from "../../lib/goals";
import { renderWithProviders, stubFetch } from "../../test/render";
import { GoalsPanel } from "./GoalsPanel";

/* Spec 1460 (owner, 23 December 2026): the saves in Goals & Keepers, each one to select and watch. */
beforeEach(() => { stubFetch({ "/api/goals": {} }); });
afterEach(() => vi.unstubAllGlobals());
const show = (match: GoalsSource & { id: string }, onSeek?: (t: number) => void) => renderWithProviders(<GoalsPanel match={match} club="RJ" ours="RJ" theirs="Northgate" onSeek={onSeek} />);
const film = { id: "v", source: "veo", team_data: { stats: {}, events: [] }, saves: { ours: [65, 1.5], theirs: [600], estimated: true, film: true as const } };

it("plays each keeper's saves from just before the shot", async () => {
  const seek = vi.fn(), user = userEvent.setup();
  show(film, seek);
  const ours = await screen.findByRole("list", { name: "Saves by RJ's keepers" }), theirs = screen.getByRole("list", { name: "Saves by Northgate's keepers" });
  expect(within(ours).getAllByRole("button")).toHaveLength(2);
  await user.click(within(ours).getByRole("button", { name: "Watch RJ save at 1:05" }));
  await user.click(within(theirs).getByRole("button", { name: "Watch Northgate save at 10:00" }));
  await user.click(within(ours).getByRole("button", { name: "Watch RJ save at 0:01" }));
  expect(seek.mock.calls).toEqual([[62], [597], [0]]);
  expect(screen.getByRole("region", { name: "Saves" })).toHaveTextContent(/read on the film.*about 6 in 10 are right/i);
});

it("says so where a keeper has none", async () => {
  show({ ...film, saves: { ...film.saves, theirs: [] } }, () => undefined);
  expect(await screen.findByRole("region", { name: "Saves" })).toHaveTextContent("No saves found");
});

it("lists nothing where the saves are only an estimate from what followed, and says why", async () => {
  show({ ...film, saves: { ours: [65], theirs: [600], estimated: true } }, () => undefined);
  expect(await screen.findByRole("group", { name: "Goalkeeping, both teams" })).toHaveTextContent(/analysed/);
  expect(screen.queryByRole("region", { name: "Saves" })).toBeNull();
});

it("lists a Hudl match's saves from its on-target tags", async () => {
  const seek = vi.fn();
  const tag = (id: string, category: string, time_s: number, duration_s: number) => ({ id, category, time_s, duration_s });
  show({ id: "h", source: "hudl", moments: [tag("a", "RJ ON TARGET", 100, 10), tag("b", "OPP ON TARGET", 200, 10), tag("c", "RJ POSSESSION", 0, 50)] }, seek);
  const region = await screen.findByRole("region", { name: "Saves" });
  expect(within(region).getAllByRole("button")).toHaveLength(2);
  expect(region).toHaveTextContent(/on-target tags/i);
});

it("shows the times without buttons where there is no video to play", async () => {
  show(film);
  const region = await screen.findByRole("region", { name: "Saves" });
  expect(region).toHaveTextContent("1:05");
  expect(within(region).queryAllByRole("button")).toHaveLength(0);
});
