import { expect, it } from "vitest";
import { resolveClub } from "./clubs";

// Owner report 2026-11-15: "AFC Birmingham" (a grassroots side) showed as Birmingham City.
it("keeps a club written with AFC apart from the professional club of the same town", () => {
  expect(resolveClub("AFC Birmingham")).toBe("AFC Birmingham");
  expect(resolveClub("Birmingham")).toBe("Birmingham City"); // negative control
  expect(resolveClub("AFC Bournemouth")).toBe("AFC Bournemouth");
  expect(resolveClub("Bournemouth")).toBe("AFC Bournemouth");
});

// Owner request 2026-11-26: "NL" in titles is Norton Lindsey, so its crest is asked for by name.
it("reads NL as Norton Lindsey", () => {
  expect(resolveClub("NL")).toBe("Norton Lindsey");
  expect(resolveClub("NL U11")).toBe("Norton Lindsey");
  expect(resolveClub("Northgate")).toBe("Northgate"); // negative control
});

// Owner report 2026-12-09: "RCW" in Veo titles (16 games) is Racing Club Warwick, the
// account's own club; its crest is asked for by name.
it("reads RCW as Racing Club Warwick", () => {
  expect(resolveClub("RCW")).toBe("Racing Club Warwick");
  expect(resolveClub("RCW U10")).toBe("Racing Club Warwick");
});
