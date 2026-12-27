import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { TrialMatch } from "../../api/analysedMatches";
import { AppRail } from "./AppRail";
import type { MatchPlayers } from "./matchPlayers";

/* Spec 1870: Veo's own page of an analysed match lists our players above the app's moments, as the analysed page does. */
const tag = (id: string, type: string, time_s: number) => ({ id, type, team: "own", time_s, end_s: time_s + 1, job_id: "j", run_time_s: time_s, evidence: "" });
const trial = { app: [{ id: "a", type: "GOAL", side: "own", time_s: 50, job_id: "j", run_time_s: 50, score: .9 }], analytics: [tag("p", "pass", 100), tag("s", "shot", 200), tag("q", "pass", 300)] } as unknown as TrialMatch;
const players = { run: "r", tags: new Map([["7", 2], ["4", 1]]), by: new Map([["p", "7"], ["s", "7"], ["q", "4"]]) } as unknown as MatchPlayers;

it("lists players above the app's moments and plays a picked player's own", () => {
  const onPlay = vi.fn();
  render(<AppRail trial={trial} players={players} names={{ 7: "Sam Made-Up" }} activeId={null} onPlay={onPlay} />);
  const group = screen.getByRole("group", { name: "Players" }), rows = within(group).getAllByRole("button");
  expect(rows.map(r => r.textContent)).toEqual(["Shirt 41", "Sam Made-Up72"]);
  expect(group.compareDocumentPosition(screen.getByRole("region", { name: "App analytics" })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  fireEvent.click(rows[1]);
  const list = screen.getByRole("list", { name: "Sam Made-Up" });
  expect(within(list).getAllByRole("listitem")).toHaveLength(2);
  fireEvent.click(within(list).getAllByRole("button", { name: /SHOT/ })[0]);
  expect(onPlay).toHaveBeenCalledWith(expect.objectContaining({ id: "s", time_s: 200 }));
  fireEvent.click(rows[1]);
  expect(screen.getByRole("list", { name: "App analytics" })).toBeInTheDocument();
});
it("shows the app's moments alone where no players were read", () => {
  render(<AppRail trial={trial} players={null} activeId={null} onPlay={vi.fn()} />);
  expect(screen.queryByRole("group", { name: "Players" })).toBeNull();
  expect(screen.getByRole("list", { name: "App analytics" })).toBeInTheDocument();
});
