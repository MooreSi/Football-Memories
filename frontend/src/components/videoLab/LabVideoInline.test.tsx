import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import { describe, expect, it } from "vitest";
import { LabVideo } from "./LabVideo";

/* Owner, 1 January 2027: on a phone the Player Tags video showed none of the graphics the desktop
 * draws over it. iPhone Safari plays a video without playsinline in its own full-screen player,
 * which leaves the rings, numbers and analytics drawn over the video behind. */
describe("the follow-cam video on a phone", () => {
  it("plays inside the page, so the graphics over it stay in view", () => {
    render(<LabVideo src="clip.mp4" videoRef={createRef<HTMLVideoElement>()} at={0} onTime={() => undefined} assignments={undefined} teams={new Map()} selected={null} onSelect={() => undefined} showBoxes={false} />);
    expect(screen.getByLabelText("Match video").hasAttribute("playsinline")).toBe(true);
  });
});
