import { expect, it } from "vitest";
import type { AnalyticsTag } from "./analyticsTags";
import type { PitchPoint } from "./livePitch";
import { withShooters } from "./shooters";

/* Spec 1630: who took a shot is the last of ours on the ball before it. Synthetic paths in metres. */
const still = (x: number, y: number): PitchPoint[] => Array.from({ length: 21 }, (_, i) => ({ time_s: i / 2, x, y }));
const ball = (at: (t: number) => [number, number], to = 10): PitchPoint[] => Array.from({ length: to * 10 + 1 }, (_, i) => { const t = i / 10, [x, y] = at(t); return { time_s: t, x, y }; });
const shot = (over: Partial<AnalyticsTag> = {}): AnalyticsTag => ({ id: "s", type: "shot", team: "own", time_s: 5, end_s: 5, track_id: null, evidence: "", ...over });
const teamAt = (k: number) => ({ team: k < 10 ? "own" : "opponent", role: "player" }) as never;
const who = (tag: AnalyticsTag, paths: [number, PitchPoint[]][], b: PitchPoint[]) => withShooters([tag], { paths: new Map(paths), ball: b, teamAt })[0].track_id;

it("names the last of ours on the ball before the shot, not who had it first", () => {
  expect(who(shot(), [[1, still(20, 20)], [2, still(30, 20)]], ball(t => t < 4.2 ? [20, 20] : [30, 20]))).toBe(2);
});
it("does not name somebody the ball only reached after the shot", () => {
  expect(who(shot(), [[1, still(20, 20)], [2, still(40, 20)]], ball(t => t < 5 ? [20, 20] : [40, 20]))).toBe(1);
});
it("names nobody when the ball was not near one of ours", () => {
  expect(who(shot(), [[1, still(20, 20)]], ball(() => [25, 20]))).toBeNull();
});
it("names nobody when only one of theirs was on the ball", () => {
  expect(who(shot(), [[1, still(22, 20)], [11, still(20, 20)]], ball(() => [20, 20]))).toBeNull();
});
it("leaves the other side's shots and every other tag alone", () => {
  const b = ball(() => [20, 20]), pass = shot({ type: "pass", track_id: 7 });
  expect(who(shot({ team: "opponent" }), [[1, still(20, 20)]], b)).toBeNull();
  expect(withShooters([pass], { paths: new Map([[1, still(20, 20)]]), ball: b, teamAt })[0]).toBe(pass);
});
/* Spec 1960: a free kick at Easington. The ball lay still at the kicker's feet, and the next place the tracker had for it,
 * a fraction of a second later, was beside a team-mate in front of him, who got the goal. */
it("names who struck a ball lying still, not a team-mate it was beside an instant later", () => {
  expect(who(shot(), [[1, still(20, 20)], [2, still(26, 22)]], ball(t => t < 4.85 ? [20.5, 20] : [26, 21]))).toBe(1);
});
it("still names whoever a free kick was rolled to when he had time to shoot", () => {
  expect(who(shot(), [[1, still(20, 20)], [2, still(26, 22)]], ball(t => t < 3.8 ? [20.5, 20] : [Math.min(26, 20.5 + (t - 3.8) * 6), 21]))).toBe(2);
});
it("does not take a ball kept moving at somebody's feet for one lying still", () => {
  expect(who(shot(), [[1, [{ time_s: 0, x: 0, y: 20 }, { time_s: 1, x: 4, y: 20 }, { time_s: 2, x: 8, y: 20 }, { time_s: 3, x: 12, y: 20 }, { time_s: 4, x: 16, y: 20 }, { time_s: 5, x: 20, y: 20 }]], [2, still(23, 20)]],
    ball(t => t < 4.85 ? [t * 4, 20] : [23, 20]))).toBe(2);
});
it("keeps the last on the ball when nobody of ours was at the ball lying still", () => {
  expect(who(shot(), [[1, still(10, 20)], [2, still(26, 22)]], ball(t => t < 4.85 ? [20.5, 20] : [26, 21]))).toBe(2);
});

/* Spec 1970: the match moments model has one shot and one goal when a blocked shot is put in by somebody else, and the
 * goal went to whoever was blocked. The shot that went in belongs to the last of ours to have the ball before the goal. */
const goal = (over: Partial<AnalyticsTag> = {}) => shot({ id: "g", type: "goal", time_s: 6.5, end_s: 6.5, ...over });
const scorer = (paths: [number, PitchPoint[]][], b: PitchPoint[], g = goal()) => withShooters([shot(), g], { paths: new Map(paths), ball: b, teamAt })[0].track_id;
const two: [number, PitchPoint[]][] = [[1, still(20, 20)], [2, still(26, 20)]];
const across = (until: number, back = 40) => ball(t => t < 5 ? [20, 20] : t < 5.6 ? [20 + (t - 5) * 10, 20] : t < until ? [26, 20] : [back, 20]);

it("gives the shot that went in to whoever put the rebound away", () => {
  expect(scorer(two, across(6.4))).toBe(2);
});
it("leaves a shot that was not a goal with whoever took it", () => {
  expect(withShooters([shot()], { paths: new Map(two), ball: across(6.4), teamAt })[0].track_id).toBe(1);
  expect(scorer(two, across(6.4), goal({ team: "opponent" }))).toBe(1);
});
it("does not give the goal to somebody the ball only flew past", () => {
  expect(scorer(two, ball(t => t < 5 ? [20, 20] : [20 + (t - 5) * 18, 22.4]))).toBe(1);
});
it("does not give the goal to a team-mate the ball could not have reached so soon", () => {
  expect(scorer([[1, still(20, 20)], [2, still(30, 20)]], ball(t => t < 5 ? [20, 20] : [30, 20]))).toBe(1);
});
it("does not give the goal to somebody who had the ball only after it", () => {
  expect(scorer(two, ball(t => t < 5 ? [20, 20] : t < 7 ? [60, 20] : [26, 20]))).toBe(1);
});
it("keeps the shooter when he had his own rebound last", () => {
  expect(scorer(two, ball(t => t < 5 ? [20, 20] : t < 5.6 ? [20 + (t - 5) * 10, 20] : t < 6.15 ? [26, 20] : t < 6.25 ? [20, 20] : [40, 20]))).toBe(1);
});
it("names no scorer from a rebound when nobody was on the ball for the shot", () => {
  expect(scorer(two, ball(t => t < 5 ? [50, 20] : [26, 20]))).toBeNull();
});
it("measures the kick from the last of ours on the ball, not from the shooter", () => {
  expect(scorer([[1, still(20, 20)], [3, still(50, 20)], [2, still(54, 20)]], ball(t => t < 5 ? [20, 20] : t < 5.15 ? [50, 20] : t < 5.4 ? [60, 30] : [54, 20]))).toBe(2);
});
it("counts only the time somebody had the ball before the goal, not after it", () => {
  expect(scorer(two, ball(t => t < 5 ? [20, 20] : t < 6.35 ? [40, 40] : [26, 20]))).toBe(1);
});

/* The other side's goalkeeper, whose shirt was close to ours in colour: the app had him as their keeper by where he stood, but
 * for single moments as a player of ours, and one of those moments, with the ball in front of him, gave him our shot. */
const keeperWhen = (keeper: (t: number) => boolean) => (k: number, t: number) => (k === 5 && keeper(t) ? { team: "opponent", role: "goalkeeper" } : { team: "own", role: "player" }) as never;
const cross: [number, PitchPoint[]][] = [[1, still(20, 20)], [5, still(38, 14)]];
const inFront = ball(t => t < 4.4 ? [20, 20] : [37.5, 14]);
const by = (teamAt: ReturnType<typeof keeperWhen>, tags = [shot()]) => withShooters(tags, { paths: new Map(cross), ball: inFront, teamAt })[0].track_id;

it("does not give our shot to their goalkeeper when he reads as ours for a moment", () => {
  expect(by(keeperWhen(t => !(t > 4.3 && t < 5.3)))).toBe(1);
});
it("does not give our goal to their goalkeeper either", () => {
  expect(by(keeperWhen(t => !(t > 4.3 && t < 5.9)), [shot(), goal({ time_s: 5.8, end_s: 5.8 })])).toBe(1);
});
it("still names a player of ours who reads as their goalkeeper for a moment", () => {
  expect(by(keeperWhen(t => t > 3.3 && t < 4.4))).toBe(5);
});
it("still names a player of ours whose track was their goalkeeper's until the tracker mixed them up", () => {
  expect(by(keeperWhen(t => t < 3))).toBe(5);
});
it("does not count moments when he was not in the picture", () => {
  const seen = still(38, 14).filter(p => p.time_s >= 4);
  // Out of sight before 4 s, where the reading says keeper; in sight, he is ours.
  expect(withShooters([shot()], { paths: new Map([[1, still(20, 20)], [5, seen]]), ball: inFront, teamAt: keeperWhen(t => t < 3.5) })[0].track_id).toBe(5);
});
it("counts their goalkeeper as theirs on the ball, so somebody of ours further from it is not named", () => {
  expect(withShooters([shot()], { paths: new Map([[2, still(36, 14)], [5, still(38, 14)]]), ball: ball(() => [38, 14]), teamAt: keeperWhen(t => !(t > 3.4 && t < 5.1)) })[0].track_id).toBeNull();
});
