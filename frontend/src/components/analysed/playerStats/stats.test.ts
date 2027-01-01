import { expect, it } from "vitest";
import type { AppTag } from "../../../lib/appMatch";
import { creditPlayers } from "../../../lib/playerCredits";
import type { MatchPlayers } from "../matchPlayers";
import { statsOf } from "./stats";

/* Spec 2610: what a person logging a match would count that the app's own counts can support: tackles and interceptions, and the share of a
 * player's shots that came off. Track 1 is shirt 4, 9 is one of theirs. */
let n = 0;
const tag = (type: AppTag["type"], over: Partial<AppTag> = {}): AppTag => ({ id: `${type}-${n++}`, type, team: "own", time_s: n, end_s: n, job_id: "a", run_time_s: n, evidence: "", track_id: 1, ...over });
const counted = (tags: AppTag[]) => ({ credits: creditPlayers(tags, (_, t) => t === 1 ? { player: "4", sure: true } : t === 2 ? { player: "8", sure: true } : null), movement: new Map() }) as unknown as MatchPlayers;
const stat = (found: MatchPlayers, key: string) => statsOf(found).find(s => s.key === key)!;

it("counts tackles and interceptions apart", () => {
  const found = counted([tag("ball_won", { how: "tackle", from_track_id: 9 }), tag("ball_won", { how: "interception", from_track_id: 9 }), tag("ball_won", { how: "interception", from_track_id: 9 })]);
  expect(stat(found, "tackles").of("4")).toBe(1);
  expect(stat(found, "interceptions").of("4")).toBe(2);
});

it("gives no pass accuracy: the app sees too few intercepted passes for one", () => {
  expect(statsOf(counted([tag("pass", { to_track_id: 2 })])).map(s => s.key)).not.toContain("passAccuracy");
});

it("gives shot accuracy and conversion from the player's own shots", () => {
  const shots = [tag("shot", { time_s: 10 }), tag("shot", { time_s: 20 }), tag("shot", { time_s: 30, saved: 0.9 }), tag("shot", { time_s: 40 }), tag("shot", { time_s: 50 })];
  const found = counted([...shots, tag("goal", { time_s: 11, track_id: null })]);
  expect(stat(found, "conversion").of("4")).toBeCloseTo(20);
  expect(stat(found, "shotAccuracy").of("4")).toBeGreaterThanOrEqual(20);
  const few = stat(counted(shots.slice(0, 3)), "conversion");
  expect(few.of("4")).toBe(0);
  expect(few.say(0)).toBe("Too few");
});
