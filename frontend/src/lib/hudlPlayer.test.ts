import { expect, it } from "vitest";
import { displayCode, looksLikePlayer } from "./hudlPlayer";

it.each([
  "Period Start", "PERIOD END", "  Period   Start  ",
  "ANALYST CLIP", "ANALYST CLIPS", "ANALYSTS FOCUS", "COACH CLIP",
  "PHYSICAL FOCUS", "YELLOW SET PIECE", "BIB SET PIECE",
  "Technical Focus", "Tactical Focus", "Coach Clips", "Set Pieces",
])("does not treat %s as a player", code => {
  expect(looksLikePlayer(code)).toBe(false);
});
it.each(["SAM EXAMPLE", "JO HART-SMITH", "SAM O'DEMO", "SAM START", "LEE PERIOD", "PHYSICAL EXAMPLE"])("retains plain names such as %s", code => {
  expect(looksLikePlayer(code)).toBe(true);
});
it("does not title-case a period code as a player's name", () => {
  expect(displayCode("PERIOD START")).toBe("PERIOD START");
});

// Owner request 4 December 2026: one player under several spellings shows as one name.
it("shows every spelling of a player under the spelling tagged in the most matches", async () => {
  const { displayLibrary } = await import("./hudlPlayer");
  const { sameCode, setCodeAliases } = await import("./codes");
  const m = (id: string, code: string) => ({ id, title: "U11 v Town", age_group: "U11", capture_key: id, moments: [{ id: `${id}-1`, category: code, time_s: 1, duration_s: 5 }] });
  const shown = displayLibrary([m("a", "SAMMY EXAMPLE"), m("b", "SAMMY EXAMPLE"), m("c", "SAMMY EXAMPEL"), m("d", "GOAL")]);
  expect(shown.map(x => x.moments![0].category)).toEqual(["Sammy Example", "Sammy Example", "Sammy Example", "GOAL"]);
  expect(shown[2].moments![0].spelling).toBe("SAMMY EXAMPEL");
  expect(shown[0].moments![0].spelling).toBeUndefined();
  expect(sameCode("Sammy Exampel", "Sammy Example")).toBe(true);
  setCodeAliases(new Map());
});
