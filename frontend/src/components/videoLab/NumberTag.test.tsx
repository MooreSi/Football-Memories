import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NumberTag, TagCaptions } from "./NumberTag";

/* Spec 2550 (owner): the number on a player says where he is playing then, and his name where he is named. */

const tag = { player: "9", tag: 3, sure: true, how: "read" as const };
const drawn = (caption?: (player: string, at: number) => string | undefined, at = 0) => render(<svg>
  {caption ? <TagCaptions.Provider value={caption}><NumberTag tag={tag} shirts x={100} head={200} foot={260} r={10} at={at} /></TagCaptions.Provider>
    : <NumberTag tag={tag} shirts x={100} head={200} foot={260} r={10} at={at} />}
</svg>);

describe("a player's number on the video", () => {
  it("carries his name and position when Player Tags knows them, at the moment shown", () => {
    drawn((player, at) => player === "9" ? at < 600 ? "Sam · ST" : "Sam · CB" : undefined, 700);
    expect(screen.getByText("Sam · CB")).toBeTruthy();
    expect(screen.getByRole("img", { name: /Number 9, sure, Sam · CB/ })).toBeTruthy();
  });
  it("is the number alone elsewhere", () => {
    drawn();
    expect(screen.getByRole("img", { name: "Number 9, sure" })).toBeTruthy();
    expect(screen.queryByText(/·/)).toBeNull();
  });
});
