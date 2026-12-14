import { describe, expect, it } from "vitest";
import { veoScoreNote } from "./veoNote";

describe("Veo's score under a Trial match", () => {
  it("is Veo's own score", () => {
    expect(veoScoreNote({ score: { ours: 4, theirs: 0 } })).toBe("Veo's own score for the whole match: 4–0.");
  });
  it("says so when Veo had the two teams the wrong way round and its figures here are swapped", () => {
    // Easington, 7 Dec 2026: Veo credited Racing Club Warwick with Easington's moments (2-10); the
    // real result was 10-2, so the record's copy of Veo's figures is swapped.
    expect(veoScoreNote({ score: { ours: 10, theirs: 2 }, veo_sides_swapped: true }))
      .toBe("Veo had the two teams the wrong way round for this match, so its figures here are swapped: 10–2 (Veo showed 2–10).");
  });
  it("is nothing without a score", () => {
    expect(veoScoreNote({})).toBeNull();
  });
});
