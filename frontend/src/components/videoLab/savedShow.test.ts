import { beforeEach, describe, expect, it } from "vitest";
import { savedShow, shownAs } from "./useSquadNumbers";

// Owner, 27 December 2026: "read shirt numbers by default and default when playing in video lab and player tags".
describe("which number a player's badge shows", () => {
  beforeEach(() => localStorage.clear());
  it("is the shirt's own number until somebody chooses otherwise", () => {
    expect(savedShow()).toBe("shirts");
  });
  it("does not go back to the app's own numbers because of a choice made before shirt numbers were the default", () => {
    localStorage.setItem("fm-lab-player-numbers", "tags");
    expect(savedShow()).toBe("shirts");
  });
  it("stays off for somebody who had turned the numbers off", () => {
    localStorage.setItem("fm-lab-player-numbers", "off");
    expect(savedShow()).toBe("off");
  });
  it("keeps a choice made since: the app's own numbers, shirt numbers or off", () => {
    for (const choice of ["tags", "shirts", "off"] as const) {
      localStorage.setItem("fm-player-numbers-shown", choice);
      expect(savedShow()).toBe(choice);
    }
  });
  it("takes a value it does not know for no choice", () => {
    localStorage.setItem("fm-player-numbers-shown", "everything");
    expect(savedShow()).toBe("shirts");
  });
});

describe("a match where no shirt of ours was read", () => {
  it("shows no numbers where shirt numbers were chosen, since there is no shirt number to show", () => {
    // Owner, 30 December 2026 (decision 045): "show none until read". Until then the app's own numbers stood in, in
    // the badge a shirt number has, and shirt 5 with a 2 over it read as a wrong shirt number.
    expect(shownAs("shirts", ["gk", "x1", "x2"])).toBe("off");
    expect(shownAs("shirts", ["gk"])).toBe("off");
  });
  it("shows shirt numbers as soon as one shirt was read", () => {
    expect(shownAs("shirts", ["gk", "x1", "8"])).toBe("shirts");
  });
  it("leaves the app's own numbers, and off, as chosen", () => {
    expect(shownAs("tags", ["gk", "8"])).toBe("tags");
    expect(shownAs("off", ["gk", "x1"])).toBe("off");
  });
});
