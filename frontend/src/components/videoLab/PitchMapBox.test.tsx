import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { Markings } from "./PitchMap";

/* Spec 1040: the live 2D pitch draws the penalty boxes at the size you set in the pitch line editor,
 * the same boxes the analytics count box entries in. A 60 x 40 m pitch. */
const boxes = (size?: { depth: number; width: number }) => {
  const { container } = render(<svg><Markings l={60} w={40} line={0.3} size={size} /></svg>);
  // Each end draws its penalty box first, then its goal area.
  return [...container.querySelectorAll("g > g")].map(end => end.querySelector("rect")!).map(r => ["x", "y", "width", "height"].map(k => Number(r.getAttribute(k))));
};

it("draws the boxes you set: 12 m deep and 20 m wide at both ends", () => {
  expect(boxes({ depth: 0.2, width: 0.5 })).toEqual([[0, 10, 12, 20], [48, 10, 12, 20]]);
});

it("draws the full-size proportions when you have set none", () => {
  const [left] = boxes();
  expect(left[2]).toBeCloseTo(60 * 0.157, 9);
  expect(left[3]).toBeCloseTo(40 * 0.593, 9);
});
