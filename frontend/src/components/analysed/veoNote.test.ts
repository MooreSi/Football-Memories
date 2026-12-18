import { describe, expect, it } from "vitest";
import { veoFixNote, veoScoreNote } from "./veoNote";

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
  it("says so when Veo swapped the teams for the second half only and gives what Veo showed", () => {
    // NL v Birmingham Rangers, 13 Dec 2026: Veo saw no half-time, so its sides flipped at the break.
    // Its 2-3 came from crediting NL with the opponents' two second-half goals; the record's
    // copy of Veo's figures has the second half corrected (0-5) and keeps Veo's own score.
    expect(veoScoreNote({ score: { ours: 0, theirs: 5 }, veo_sides_fixed: "second half flipped", veo_score: { ours: 2, theirs: 3 } }))
      .toBe("Veo had the two teams the wrong way round in the second half, so its figures here are corrected: 0–5 (Veo showed 2–3).");
  });
  it("is nothing without a score", () => {
    expect(veoScoreNote({})).toBeNull();
  });
});

describe("The line under a Veo match's score when Veo missed half-time (spec 1330)", () => {
  it("says what Veo showed and why the score differs", () => {
    expect(veoFixNote({ score: { ours: 0, theirs: 5 }, veo_score: { ours: 2, theirs: 3 },
      veo_sides_fixed: { from_s: 2210.2, reason: "..." } }))
      .toBe("Veo missed half-time and had the teams the wrong way round after it; Veo showed 2–3.");
  });
  it("is nothing for a match Veo read right", () => {
    expect(veoFixNote({ score: { ours: 4, theirs: 0 } })).toBeNull();
  });
});

describe("When the half Veo had wrong was the first (owner, 16 Dec 2026)", () => {
  // NL v Birmingham Rangers on video: NL (yellow and blue) won 5-0; Veo's first half was the one
  // turned round, the half it listed (the second) was right.
  const fixed = { score: { ours: 5, theirs: 0 }, veo_score: { ours: 2, theirs: 3 }, veo_sides_fixed: { from_s: 2210.2, half: "first" as const, reason: "..." } };
  it("the Veo page line says before half-time", () => {
    expect(veoFixNote(fixed)).toBe("Veo missed half-time and had the teams the wrong way round before it; Veo showed 2–3.");
  });
  it("the Trial line says the first half", () => {
    expect(veoScoreNote(fixed)).toBe("Veo had the two teams the wrong way round in the first half, so its figures here are corrected: 5–0 (Veo showed 2–3).");
  });
});

it("gives Hudl's score from its codings for a Hudl match", () => {
  expect(veoScoreNote({ provider: "hudl", score: { ours: 3, theirs: 2 } })).toBe("Hudl's score from its codings for the whole match: 3–2.");
});
