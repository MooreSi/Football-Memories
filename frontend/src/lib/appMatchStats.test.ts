import { describe, expect, it } from "vitest";
import { appAnalytics, appHudlMoments } from "./appMatch";
import type { LibraryVersion } from "../components/analysed/libraryVersion";
import { appMatchStats } from "./appMatchStats";

/* Owner request 14 December 2026: a Veo match the app analysed shows its match stats and momentum
 * as a Hudl match does, read from the app's analytics (not from Veo's own team events). Synthetic. */

const version = (tags: [string, "own" | "opponent", number][]): LibraryVersion => ({
  source_sha256: "f".repeat(64), review_revision: 1,
  tags: tags.map(([type, team, t], i) => ({ id: `t${i}`, type: type as never, team, time_s: t, end_s: t, track_id: null, evidence: "Lab" })),
  possession: { own: 300, opponent: 100 },
});
const window = { job_id: "a".repeat(32), offset_s: 600, duration_s: 600, own_kit_index: 0 as const };

function trialMoments(club: string) {
  const v = version([["chance", "own", 10], ["penalty_area_entry", "own", 12], ["attacking_third_entry", "opponent", 70],
    ["goal", "own", 130], ["corner", "opponent", 200], ["pass", "own", 210], ["throw", "own", 220], ["throw", "opponent", 230]]);
  const tags = appAnalytics([{ window, version: v, file: null }], null);
  return appHudlMoments(tags, [{ window, version: v }], club);
}

describe("a Veo match's stats from the app's analytics, read as a Hudl match's (appMatchStats)", () => {
  it("gives Hudl's rows: possession from time on the ball, chances, entries, corners", () => {
    const { rows } = appMatchStats(trialMoments("Us"), "Us", [[0, 1500], [1800, 3300]], 3300);
    expect(rows.find(r => r.label === "Possession %")).toEqual({ label: "Possession %", own: 75, opponent: 25 });
    expect(rows.find(r => r.label === "Chances")).toMatchObject({ own: 1, opponent: 0 });
    expect(rows.find(r => r.label === "Penalty area entries")).toMatchObject({ own: 1, opponent: 0 });
    expect(rows.find(r => r.label === "Attacking third entries")).toMatchObject({ own: 0, opponent: 1 });
    expect(rows.find(r => r.label === "Corners")).toMatchObject({ own: 0, opponent: 1 });
    expect(rows.find(r => r.label === "Goals")).toMatchObject({ own: 1, opponent: 0 });
    // The app calls a throw-in "THROW IN" (Hudl codes use either word): counted all the same.
    expect(rows.find(r => r.label === "Throw-ins")).toMatchObject({ own: 1, opponent: 1 });
  });

  it("weighs momentum as Hudl does (entries, chances, goals) and breaks it at Veo's half-time", () => {
    const { flow } = appMatchStats(trialMoments("Racing Club Warwick"), "Racing Club Warwick", [[0, 1500], [1800, 3300]], 3300);
    // Minute 10: our chance (3) and penalty area entry (2); minute 11: their entry (1); minute 12: our goal (5).
    expect(flow.minutes[10]).toMatchObject({ ours: 5, theirs: 0, oursAt: 610 });
    expect(flow.minutes[11]).toMatchObject({ ours: 0, theirs: 1 });
    expect(flow.minutes[12]).toMatchObject({ ours: 5, goals: { ours: 1, theirs: 0 } });
    expect(flow.minutes).toHaveLength(55);
    expect(flow.halves).toEqual([1500]);
  });

  it("gives the charts' events from the analytics, sided", () => {
    const { events } = appMatchStats(trialMoments("Us"), "Us", undefined, 3300);
    expect(events).toEqual([
      { side: "ours", kind: "attempt", time_s: 610 },
      { side: "ours", kind: "goal", time_s: 730 },
      { side: "theirs", kind: "corner", time_s: 800 },
    ]);
  });

  it("draws Veo's own chances and goals on the momentum bar, with the app's entries (spec 1410)", () => {
    // The app gave us a goal at 12:10 and a chance at 10:10; Veo has their shot at 10:20 and our goal at 13:20.
    const events = [{ type: "SHOT", side: "own" as const, time_s: 60, period: null }, { type: "SHOT", side: "opponent" as const, time_s: 620, period: 1 }, { type: "GOAL", side: "own" as const, time_s: 800, period: 1 },
      { type: "THROW IN", side: "own" as const, time_s: 900, period: 1 }];
    const { flow } = appMatchStats(trialMoments("Racing Club Warwick"), "Racing Club Warwick", [[590, 1500], [1800, 3300]], 3300, events);
    expect(flow.minutes[10]).toMatchObject({ ours: 2, theirs: 3 }); // our penalty area entry, their chance
    expect(flow.minutes[11]).toMatchObject({ ours: 0, theirs: 1 }); // their entry
    expect(flow.minutes[12]).toMatchObject({ ours: 0, goals: { ours: 0, theirs: 0 } });
    expect(flow.minutes[13]).toMatchObject({ ours: 8, goals: { ours: 1, theirs: 0 } }); // a goal is a chance too, as Hudl tags it
    expect(flow.minutes[1]).toMatchObject({ ours: 0 }); // the warm-up is not the match
  });
  it("keeps the app's chances and goals when Veo has none with a side", () => {
    const { flow } = appMatchStats(trialMoments("Us"), "Us", undefined, 3300, [{ type: "GOAL", side: null, time_s: 800, period: 1 }]);
    expect(flow.minutes[12]).toMatchObject({ goals: { ours: 1, theirs: 0 } });
  });
});
