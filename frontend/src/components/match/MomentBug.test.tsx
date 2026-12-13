import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { MomentBug, isGoalMoment } from "./MomentBug";

// Owner request 13 December 2026 (mockup B): Veo and Hudl highlights as compact
// broadcast "bugs": the time in a coloured block, the moment beside it; goals in cyan.
it("treats goals as goals, but not shots on goal or goal kicks", () => {
  for (const label of ["GOAL", "OUR GOAL", "OPPONENT GOAL", "ROVERS GOAL", "Goal: Entry → Chance → Goal"]) expect(isGoalMoment(label), label).toBe(true);
  for (const label of ["SHOT ON GOAL", "OUR GOAL KICK", "OPPONENT GOAL KICK", "ROVERS CHANCE", "Chance: Entry → Chance"]) expect(isGoalMoment(label), label).toBe(false);
});

function bug(props: Partial<Parameters<typeof MomentBug>[0]> = {}) {
  const onPlay = vi.fn(), onCheck = vi.fn();
  render(<ul><MomentBug id="m1" time="9:30" label="OUR GOAL" checkLabel="Select OUR GOAL at 9:30" checked={false}
    onCheck={onCheck} onPlay={onPlay} {...props} /></ul>);
  return { onPlay, onCheck, item: screen.getByRole("listitem") };
}

it("plays the moment from its bug and ticks it from its own box", async () => {
  const { onPlay, onCheck } = bug({ detail: "Veo AI" });
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: /9:30.*OUR GOAL.*Veo AI/ }));
  expect(onPlay).toHaveBeenCalledOnce();
  await user.click(screen.getByRole("checkbox", { name: "Select OUR GOAL at 9:30" }));
  expect(onCheck).toHaveBeenCalledWith(true);
});

it("marks goals, the current moment and keeps the whole label for a cut-off one", () => {
  const { item } = bug({ active: true });
  expect(item).toHaveAttribute("data-tone", "goal");
  expect(item).toHaveAttribute("data-moment", "m1");
  expect(item).toHaveAttribute("aria-current", "true");
  expect(screen.getByRole("button")).toHaveAttribute("title", "OUR GOAL");
});

it("leaves other moments plain and not current", () => {
  const { item } = bug({ label: "SHOT ON GOAL" });
  expect(item).toHaveAttribute("data-tone", "moment");
  expect(item).not.toHaveAttribute("aria-current");
});
