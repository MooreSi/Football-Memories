import { describe, expect, it } from "vitest";
import { trialFrom, type AnalysedRecord } from "../api/analysedMatches";
import type { LibraryVersion } from "../components/analysed/libraryVersion";
import type { MatchMoments } from "../components/videoLab/matchMoments";
import { listedMoments } from "./appMatch";
import { appSaves, matchGoals } from "./goals";
import { hudlTeamStats } from "./hudlTeamStats";
import { keepingOf } from "./keeping";
import { savedChances } from "./shotOutcomes";

/* Spec 1460 (owner, 23 December 2026): "build the watchable list of saves". The worker reads each shot on
 * the film and says how likely it was saved; an analysed match lists those shots as saves. Synthetic. */

const m = (type: string, side: "own" | "opponent", time_s: number, saved?: number) => ({ type, side, time_s, source_time_s: time_s, score: 0.9, rule: null, label_origin: "analytics_model", confirmed: false, ...(saved === undefined ? {} : { saved }) });
const JOB = "a".repeat(32);
const record = { id: "r", title: "261115 RJ vs Northgate", label: "Trial", veo_match_id: "v", created_at: "2026-12-23T00:00:00Z", kit_runs: [], mine: true,
  windows: [{ job_id: JOB, offset_s: 600, duration_s: 600, own_kit_index: 0 }], match: { team: "RJ" } } as AnalysedRecord;
const file = (moments: ReturnType<typeof m>[]): MatchMoments => ({ version: 1, label_origin: "analytics_model", model_sha256: null, kits_ab: null, own_ref_ab: null, moments });
/** The part as the Lab saved it: the same moments, with no word of the saves. */
const saved = (f: MatchMoments): LibraryVersion => ({ source_sha256: "s", review_revision: 1, saved_at: "2026-12-23T00:00:00Z", tags: f.moments.flatMap((x, i) => {
  const type = ({ SHOT: "shot", GOAL: "goal", "CORNER KICK": "corner" } as const)[x.type]!;
  return [{ id: `moment-${type}-${i}-${Math.round(x.time_s * 100)}`, type, team: x.side, time_s: x.time_s, end_s: x.time_s, track_id: null, evidence: "" }]; }) });
const film = file([m("SHOT", "opponent", 30, 0.9), m("SHOT", "opponent", 90, 0.1), m("SHOT", "own", 150, 0.8), m("SHOT", "opponent", 200, 0.95), m("GOAL", "opponent", 201.5), m("CORNER KICK", "own", 170)]);
const saves = (t: ReturnType<typeof trialFrom>) => t.analytics.filter(x => x.type === "save").map(x => [x.team, x.time_s, x.run_time_s]);

describe("an analysed match's saves, read on film", () => {
  it.each([["from the library version", saved(film)], ["from the moments alone", null]])("lists each keeper's saves in match time, %s", (_, version) => {
    // Their 0.9 is our keeper's save, ours at 0.8 their keeper's; the shot that went in is no save, whatever the film said.
    expect(saves(trialFrom(record, [film], [version]))).toEqual([["own", 630, 30], ["opponent", 750, 150]]);
  });

  it("says as many saves as it lists, everywhere the match's goalkeeping is shown", () => {
    const trial = trialFrom(record, [film], [saved(film)]);
    const kept = matchGoals(trial, "RJ");
    expect(kept.saves).toEqual({ ours: [630], theirs: [750], estimated: true, film: true });
    expect(appSaves(trial.moments!, "RJ")).toEqual(kept.saves);
    expect(keepingOf(kept)).toMatchObject({ film: true, ours: { saves: 1, faced: 2 }, theirs: { saves: 1, faced: 1 } });
    expect(hudlTeamStats(trial.moments!, "RJ").find(r => /on target/i.test(r.label))).toMatchObject({ own: 1, opponent: 2 });
  });

  it("keeps the saves out of the tags the library counts and lists", () => {
    const trial = trialFrom(record, [film], [saved(film)]);
    expect(listedMoments(trial.moments).some(x => /SAVE/.test(x.category))).toBe(false);
    expect(trial.app.some(x => /SAVE/i.test(x.type))).toBe(false);
  });

  it("lists none where no shot was read on film, and the count stays the estimate", () => {
    const plain = file([m("SHOT", "opponent", 30), m("SHOT", "opponent", 90)]);
    const trial = trialFrom(record, [plain], [saved(plain)]);
    expect(saves(trial)).toEqual([]);
    expect(matchGoals(trial, "RJ").saves).toMatchObject({ estimated: true });
    expect(matchGoals(trial, "RJ").saves?.film).toBeUndefined();
  });

  it("does not take a reading from a version whose shots are not the file's", () => {
    const other = saved(film);
    other.tags[0] = { ...other.tags[0], time_s: 44, id: "moment-shot-0-4400" };
    const shots = trialFrom(record, [film], [other]).analytics.filter(t => t.type === "shot");
    expect(shots.map(t => [t.run_time_s, t.saved])).toEqual([[44, undefined], [90, 0.1], [150, 0.8], [200, 0.95]]);
  });
});

it("the film's word stands before what followed the shot", () => {
  const e = [{ kind: "shot" as const, side: "own" as const, time_s: 100, saved: 0.93 }, { kind: "out" as const, side: "own" as const, time_s: 100.9 }, { kind: "goal_kick" as const, side: "opponent" as const, time_s: 120 }];
  expect(savedChances(e).map(s => s.chance)).toEqual([0.93]);
});
