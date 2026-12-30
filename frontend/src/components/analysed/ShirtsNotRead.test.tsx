import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { ShirtsNotRead } from "./ShirtsNotRead";

const tags = (...players: string[]) => new Map(players.map((p, i) => [p, i + 1]));

it("says why no numbers are shown in a match where no shirt of ours was read", () => {
  // Owner decision 045, 30 December 2026: no numbers until shirts are read, and a line that says so.
  render(<ShirtsNotRead tags={tags("gk", "x1", "x2")} />);
  expect(screen.getByRole("note")).toHaveTextContent("No shirt number has been read in this match yet, so no numbers are shown over our players");
});

it("says nothing once one shirt was read, or where the match has no players of ours at all", () => {
  const { rerender, container } = render(<ShirtsNotRead tags={tags("gk", "x1", "8")} />);
  expect(container).toBeEmptyDOMElement();
  rerender(<ShirtsNotRead tags={new Map()} />);
  expect(container).toBeEmptyDOMElement();
  rerender(<ShirtsNotRead tags={undefined} />);
  expect(container).toBeEmptyDOMElement();
});
