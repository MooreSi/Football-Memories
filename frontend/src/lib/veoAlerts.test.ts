import { expect, it } from "vitest";
import type { VeoMatch } from "../api/veo";
import { daysLeft, nextToSave, veoAlerts, veoSnapshot, type VeoSaving } from "./veoAlerts";

// Spec 1930: what is new on Veo, what is about to leave it, and what to save next. Synthetic matches only.
const NOW = new Date(2026, 11, 28, 12).getTime(), DAY = 86400000;
const veo = (id: string, date: string, more: Partial<VeoMatch> = {}): VeoMatch => ({ id, source: "veo", title: `${date} Riverside vs ${id}`, age_group: "U11", available: true, ...more });
const OLD = veo("old", "260120"), OLDER = veo("older", "260105"), NEW = veo("new", "261220"), GONE = veo("gone", "250101", { available: false });
const analysed = [{ id: "analysed-a", record: "a", title: "261220 Riverside vs new" }];
const ALL = { matches: [NEW, OLD, OLDER, GONE], saved: new Set<string>(), analysed, moments: [], now: NOW };

it("counts twelve months from the match, and believes Veo when it says soon", () => {
  expect(daysLeft(OLD, NOW)).toBe(23);
  expect(daysLeft(veo("a", "260226"), NOW)).toBe(60);
  expect(daysLeft(veo("a", "261001", { expiration_status: "expires-soon" }), NOW)).toBe(30);
  expect(daysLeft(veo("a", "260110", { expiration_status: "expires-soon" }), NOW)).toBe(13);
  expect(daysLeft({ ...OLD, title: "Riverside vs nobody" }, NOW)).toBeNull();
  // A match Veo keeps for good is never about to leave.
  expect(daysLeft(veo("a", "260105", { expiration_status: "does-not-expire" }), NOW)).toBeNull();
  // Past its twelve months and still there: the estimate has nothing better to say than today.
  expect(daysLeft(veo("a", "251001"), NOW)).toBe(0);
});
it("says nothing of an old library on the first look but what is about to leave", () => {
  expect(veoAlerts(null, ALL).map(a => [a.kind, a.id, a.days])).toEqual([["leaving", "older", 8], ["leaving", "old", 23]]);
});
it("names new matches, newly analysed ones and the player's new moments once each", () => {
  const seen = { matches: ["old", "older"], analysed: [], leaving: ["old:30", "older:30"] };
  const got = veoAlerts(seen, { ...ALL, moments: [{ id: "analysed-b", record: "b", title: "B", count: 4 }, { id: "analysed-a", record: "a", title: "A", count: 2 }] });
  // An analysed match brings its moments with it, so those are not said twice.
  expect(got.map(a => [a.kind, a.id, a.count])).toEqual([["match", "new", undefined], ["analysed", "analysed-a", 2], ["moments", "analysed-b", 4]]);
  expect(got.map(a => a.to)).toEqual(["/veo/new", "/analysed/a", "/analysed/b"]);
});
it("warns at 60 days and again at 30, never of a saved or a gone match", () => {
  const at60 = veo("mid", "260220"), base = { ...ALL, matches: [at60, GONE], analysed: [] };
  expect(veoAlerts(null, base).map(a => [a.id, a.days])).toEqual([["mid", 54]]);
  const read = veoSnapshot(base, null);
  expect(read.leaving).toEqual(["mid:60"]);
  expect(veoAlerts(read, base)).toEqual([]);
  expect(veoAlerts(read, { ...base, now: NOW + 26 * DAY }).map(a => a.days)).toEqual([28]);
  expect(veoAlerts(null, { ...base, saved: new Set(["mid"]) })).toEqual([]);
});
it("keeps what was read when a list comes back without it", () => {
  const seen = { matches: ["old", "gone-from-list"], analysed: ["analysed-z"], leaving: ["x:60"] };
  expect(veoSnapshot({ ...ALL, matches: [NEW] }, seen)).toEqual({ matches: ["old", "gone-from-list", "new"], analysed: ["analysed-z", "analysed-a"], leaving: ["x:60"] });
});

const club = () => "Riverside", choice = (more: Partial<VeoSaving> = {}): VeoSaving => ({ on: true, clubs: ["Riverside"], tried: {}, ...more });
const next = (c: VeoSaving, more: Partial<typeof ALL> = {}, clubOf: () => string | null = club) => nextToSave(c, { ...ALL, ...more }, clubOf)?.id;
it("saves the match with least time left first, of a chosen team only", () => {
  expect(next(choice())).toBe("older");
  expect(next(choice(), { saved: new Set(["older"]) })).toBe("old");
  expect(next(choice(), { saved: new Set(["older", "old"]) })).toBeUndefined(); // "new" has months left
  expect(next(choice({ on: false }))).toBeUndefined();
  expect(next(choice({ clubs: ["Hill Town"] }))).toBeUndefined();
  expect(next(choice(), {}, () => null)).toBeUndefined();
});
it("leaves a match alone for a day after trying it, and starts three a day at most", () => {
  expect(next(choice({ tried: { older: NOW - DAY / 2 } }))).toBe("old");
  expect(next(choice({ tried: { older: NOW - DAY - 1 } }))).toBe("older");
  const three = Object.fromEntries(["a", "b", "c"].map(id => [id, NOW - 1000]));
  expect(next(choice({ tried: three }))).toBeUndefined();
  expect(next(choice({ tried: { ...three, c: NOW - DAY - 1 } }))).toBe("older");
});
