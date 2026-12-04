import { afterEach, expect, it } from "vitest";
import type { HudlMatch } from "../api/hudl";
import { sameCode, setCodeAliases } from "./codes";
import { playerSpellings } from "./playerNames";

// Owner request 4 December 2026: one player tagged under several spellings is one player,
// named by the spelling used in the most matches. Synthetic names only.
afterEach(() => setCodeAliases(new Map()));
let n = 0;
const match = (...codes: string[]): HudlMatch => ({ id: `m${++n}`, title: "U11 v Rovers", age_group: "U11", capture_key: "k", moments: codes.map((c, i) => ({ id: `${n}-${i}`, category: c, time_s: i, duration_s: 5 })) });
const merged = (library: HudlMatch[]) => Object.fromEntries(playerSpellings(library));

it("merges a misspelt name into the spelling used in the most matches", () => {
  const library = [match("SAMMY EXAMPEL"), match("SAMMY EXAMPLE"), match("SAMMY EXAMPLE"), match("SAMMI EXAMPLE")];
  expect(merged(library)).toEqual({ "SAMMY EXAMPEL": "SAMMY EXAMPLE", "SAMMI EXAMPLE": "SAMMY EXAMPLE" });
});

it("lets matches decide before moments, then moments break a tie", () => {
  const byMatches = [match("JO DEMOS", "JO DEMOS", "JO DEMOS"), match("JO DEMO"), match("JO DEMO")];
  expect(merged(byMatches)).toEqual({ "JO DEMOS": "JO DEMO" });
  const byMoments = [match("KIT TESTER", "KIT TESTER"), match("KIT TESTOR")];
  expect(merged(byMoments)).toEqual({ "KIT TESTOR": "KIT TESTER" });
});

it("merges hyphen, space and apostrophe variants of one name", () => {
  const library = [match("ARTIE HART-SAMPLE"), match("ARTIE HART-SAMPLE"), match("ARTIE HART SAMPLE"), match("ARTIE-HART SAMPLE"), match("R'NEE DEMO"), match("R'NEE DEMO"), match("RNEE DEMO")];
  expect(merged(library)).toEqual({ "ARTIE HART SAMPLE": "ARTIE HART-SAMPLE", "ARTIE-HART SAMPLE": "ARTIE HART-SAMPLE", "RNEE DEMO": "R'NEE DEMO" });
});

it("merges a short or familiar first name with the full one", () => {
  const library = [match("BENJAMIN SAMPLE"), match("BENJAMIN SAMPLE"), match("BEN SAMPLE"), match("OLIVER DEMO"), match("OLIVER DEMO"), match("OLLIE DEMO")];
  expect(merged(library)).toEqual({ "BEN SAMPLE": "BENJAMIN SAMPLE", "OLLIE DEMO": "OLIVER DEMO" });
});

it("keeps apart two spellings tagged in the same match: they are two players", () => {
  expect(merged([match("ISAAC SAMPLE", "ISSAC SAMPLE"), match("ISAAC SAMPLE")])).toEqual({});
});

it("keeps apart names that differ by more than a slip, and codes that are not names", () => {
  const library = [match("MARLOW DEMO"), match("MAXTON DEMO"), match("TRANSITION TO D"), match("TRANSITION TO A"), match("ANALYST CLIP"), match("ANALYST CLIPS"), match("SAM SAMPLE"), match("SAM SIMPLE", "SAM SAMPLE")];
  expect(merged(library)).toEqual({});
});

it("teaches sameCode the merged spellings", () => {
  setCodeAliases(playerSpellings([match("SAMMY EXAMPLE"), match("SAMMY EXAMPLE"), match("SAMMY EXAMPEL")]));
  expect(sameCode("Sammy Exampel", "SAMMY EXAMPLE")).toBe(true);
  expect(sameCode("Sammy Exampel", "Sammy Other")).toBe(false);
});

// Owner decision 4 December 2026: a tag of the first name alone ("SAMMY", "SAMMY (T)") is the
// one player with that first name, when exactly one has it and they are never in one match.
it("merges a first name tagged alone into the one player with that first name", () => {
  const library = [match("SAMMY EXAMPLE"), match("SAMMY EXAMPLE"), match("SAMMY"), match("SAMMY (T)"), match("OLLIE (T)"), match("OLIVER DEMO"), match("OLIVER DEMO"), match("OLLIE DEMO")];
  expect(merged(library)).toEqual({ "SAMMY": "SAMMY EXAMPLE", "SAMMY (T)": "SAMMY EXAMPLE", "OLLIE DEMO": "OLIVER DEMO", "OLLIE (T)": "OLIVER DEMO" });
});

it("leaves a first name alone when two players share it, or it is tagged beside the player", () => {
  const library = [match("JO SAMPLE"), match("JO OTHER"), match("JO (T)"), match("KIT TESTER", "KIT"), match("KIT TESTER"), match("ANALYST"), match("ANALYST CLIP")];
  expect(merged(library)).toEqual({});
});
