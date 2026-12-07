import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { AtlasReview } from "./AtlasReview";
import { veoBird } from "./veoAtlas";
import { atlas, geometry, SHA } from "./veoGeometry.testdata";

/* Owner, 7 December 2026: on a Veo run the halfway line has to be changed, and the bird's-eye view
 * only drew it. While you edit the halfway line, its two ends are handles on the bird's-eye view too,
 * and moving one there moves the same line on the whole-pitch picture. */
it("moves the halfway line from the bird's-eye view, and Accept saves where you left it", async () => {
  const onAccept = vi.fn();
  render(<AtlasReview jobId="j" sourceHash={SHA} data={atlas} review={null} onAccept={onAccept} onQueued={() => {}} veo={{ src: null, ground: veoBird(geometry), picture: null }} />);
  const bird = screen.getByRole("region", { name: "Bird’s-eye boundary editor" });
  expect(within(bird).queryAllByRole("slider")).toHaveLength(0);
  await userEvent.click(screen.getByRole("button", { name: "Edit halfway line" }));
  const ends = within(bird).getAllByRole("slider", { name: /Halfway line end/ });
  expect(ends).toHaveLength(2);
  ends[0].focus();
  await userEvent.keyboard("{Shift>}{ArrowRight}{ArrowRight}{/Shift}");
  await userEvent.click(screen.getByRole("button", { name: "Accept pitch calibration" }));
  const saved = onAccept.mock.calls[0][0].halfway, before = atlas.pitch_outline!.halfway!;
  expect(saved).toHaveLength(2);
  expect(Math.hypot(saved[0][0] - before[0][0], saved[0][1] - before[0][1])).toBeGreaterThan(1e-4);
  expect(saved[1]).toEqual(before[1]);
});
