import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { renderWithProviders } from "../../test/render";
import { AppMomentList, SourceCompare } from "./AppAnalytics";
import type { AppMoment } from "../../lib/appMatch";

// App spec 1280: the app's analytics listed apart from Veo's, and counted beside them. Synthetic data.
const app: AppMoment[] = [
  { id: "m1", type: "SHOT", side: "own", time_s: 610, job_id: "a", run_time_s: 10, score: 0.81 },
  { id: "m2", type: "CORNER KICK", side: "opponent", time_s: 700, job_id: "a", run_time_s: 100, score: 0.7 },
];

it("lists the app's moments by side with the model's confidence, and plays one", async () => {
  const onPlay = vi.fn();
  renderWithProviders(<AppMomentList moments={app} onPlay={onPlay} />);
  const list = screen.getByRole("list", { name: "App analytics" });
  expect(within(list).getByText("OUR SHOT")).toBeInTheDocument();
  expect(within(list).getByText("OPPONENT CORNER KICK")).toBeInTheDocument();
  expect(within(list).getByText(/App analytics, unconfirmed · 81%/)).toBeInTheDocument();
  await userEvent.click(within(list).getByTitle("OUR SHOT"));
  expect(onPlay).toHaveBeenCalledWith(app[0]);
});

it("counts the app and Veo side by side and marks where they differ", () => {
  renderWithProviders(<SourceCompare ours="Riverside" theirs="Rovers"
    app={{ stats: {}, events: [{ type: "SHOT", side: "own", time_s: 610, period: 1 }, { type: "CORNER KICK", side: "opponent", time_s: 700, period: 1 }]}}
    veo={{ stats: {}, events: [{ type: "SHOT", side: "own", time_s: 612, period: 1 }, { type: "SHOT", side: "opponent", time_s: 800, period: 1 }]}} />);
  const attempts = screen.getByRole("rowheader", { name: "Attempts" }).closest("tr")!;
  expect(within(attempts).getByText("1–0")).toHaveClass("text-warn");
  expect(within(attempts).getByText("1–1")).toBeInTheDocument();
  const corners = screen.getByRole("rowheader", { name: "Corners" }).closest("tr")!;
  expect(within(corners).getAllByRole("cell").map(c => c.textContent)).toEqual(["0–1", "0–0"]);
});

it("names Hudl, not Veo, when the match's own tags are Hudl's codings", () => {
  renderWithProviders(<SourceCompare ours="Riverside" theirs="Rovers" source="Hudl"
    app={{ stats: {}, events: [{ type: "SHOT", side: "own", time_s: 610, period: 1 }]}}
    veo={{ stats: {}, events: [{ type: "SHOT", side: "own", time_s: 612, period: 1 }]}} />);
  const table = screen.getByRole("region", { name: "App analytics and Hudl compared" });
  expect(within(table).getByRole("heading", { name: "App v Hudl" })).toBeInTheDocument();
  expect(within(table).getByRole("columnheader", { name: "Hudl" })).toBeInTheDocument();
  expect(within(table).queryByText(/Veo/)).toBeNull();
});
