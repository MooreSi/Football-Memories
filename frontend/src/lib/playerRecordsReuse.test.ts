import { afterEach, expect, it } from "vitest";
import { setCodeAliases } from "./codes";
import { EMPTY_ENTRY } from "./goals";
import { footballRecordData } from "./playerRecords";

// 25 December 2026: the player page worked every match out again for each panel and each render,
// which froze it for over ten seconds on a large library.
afterEach(() => setCodeAliases(new Map()));
const match = (id: string) => ({ id, title: "261108 Demo Rovers v Demo Town", moments: [
  { id: "g", category: "DEMO ROVERS GOAL", time_s: 60, duration_s: 25 },
  { id: "p", category: "Sam Example", time_s: 65, duration_s: 15 },
  { id: "q", category: "Alex Sample", time_s: 200, duration_s: 15 }] });

it("works a match out once for the same player and club", () => {
  const library = [match("a"), match("b")];
  const first = footballRecordData(library, "Sam Example", "Demo Rovers", {});
  const again = footballRecordData(library, "Sam Example", "Demo Rovers", {});
  expect(again[0]).toBe(first[0]);
  expect(again[1]).toBe(first[1]);
  expect(first[0].player?.name).toBe("Sam Example");
});

it("works it out again when the player, club, saved answers, tags or spellings change", () => {
  const m = match("a"), read = (name = "Sam Example", club = "Demo Rovers", entries = {}) => footballRecordData([m], name, club, entries)[0];
  const first = read();
  expect(read("Alex Sample").player?.name).toBe("Alex Sample");
  expect(read("Sam Example", "Demo Town")).not.toBe(first);
  const saved = read("Sam Example", "Demo Rovers", { a: { ...EMPTY_ENTRY, keepers: [{ name: "Sam Example", saves: 4 }] } });
  expect(saved.keeper?.saves).toBe(4);
  expect(read().keeper?.saves).not.toBe(4);
  expect(footballRecordData([{ ...m, moments: m.moments.slice(0, 1) }], "Sam Example", "Demo Rovers", {})[0].player).toBeUndefined();
  setCodeAliases(new Map([["SAMI EXAMPLE", "SAM EXAMPLE"]]));
  expect(read()).not.toBe(first);
  expect(read("Sami Example").player?.name).toBe("Sam Example");
});
