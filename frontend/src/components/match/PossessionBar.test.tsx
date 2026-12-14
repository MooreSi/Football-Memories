import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { PossessionBar } from "./MatchInsights";

// Owner, 14 Dec 2026: "8m · 22m" read as if the app had not looked at the whole match; for a match
// the app analysed the minutes are said to be the ball in play (about 60% of a match is).
it("says what the possession minutes are when the page gives a note", () => {
  render(<PossessionBar value={{ ours: 480, theirs: 1320, oursPct: 27, theirsPct: 73, contested: 0 }} ours="Racing Club Warwick" theirs="Easington sports"
    note="ball in play, whole match" />);
  expect(screen.getByText("Racing Club Warwick 8m · Easington sports 22m · ball in play, whole match")).toBeInTheDocument();
});
