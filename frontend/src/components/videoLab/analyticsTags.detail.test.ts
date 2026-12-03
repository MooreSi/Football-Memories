import { describe, expect, it } from "vitest";
import { analyticsTags, type AnalyticsTag } from "./analyticsTags";
import type { Assignment, Team } from "./labTypes";
import type { PitchPoint } from "./livePitch";

/* Spec 980: what a tag knows beyond its team, for drawing it on the video. Synthetic 60 x 40 m
 * pitch, sampled every 0.2 s; our keeper at x = 2, theirs at x = 58, so we attack towards x = 60. */
const SIZE = { length_m: 60, width_m: 40 };
const STEP = 0.2;
type Leg = [t0: number, t1: number, x0: number, y0: number, x1: number, y1: number];
function move(...legs: Leg[]): PitchPoint[] {
  const out: PitchPoint[] = [];
  for (const [t0, t1, x0, y0, x1, y1] of legs)
    for (let t = t0; t <= t1 + 1e-9; t += STEP) {
      const f = t1 > t0 ? (t - t0) / (t1 - t0) : 0;
      out.push({ time_s: Math.round(t * 100) / 100, x: x0 + (x1 - x0) * f, y: y0 + (y1 - y0) * f });
    }
  return out;
}
const still = (t0: number, t1: number, x: number, y: number) => move([t0, t1, x, y, x, y]);
type Roles = Record<number, [Team | null, Assignment["role"]]>;
function run(players: Record<number, PitchPoint[]>, ball: PitchPoint[], roles: Roles, end = 20) {
  const all: Roles = { 1: ["own", "goalkeeper"], 2: ["opponent", "goalkeeper"], ...roles };
  const paths = new Map<number, PitchPoint[]>([[1, still(0, end, 2, 20)], [2, still(0, end, 58, 20)], ...Object.entries(players).map(([k, v]) => [Number(k), v] as [number, PitchPoint[]])]);
  return analyticsTags({ paths, ball, size: SIZE, teamAt: track => { const v = all[track]; return v ? { team: v[0], role: v[1], source: "you", confidence: 1 } : undefined; } });
}
const of = (tags: AnalyticsTag[], type: string) => tags.filter(t => t.type === type);
// 3 holds at x 20 until 2 s, the ball travels 15 m in 1 s, 5 receives it at x 35.
const PASS_BALL = [...still(0, 2, 20, 20), ...move([2.2, 3, 22, 20, 35, 20]), ...still(3.2, 6, 35, 20)];
const passRun = (receiver: Team) => run({ 3: still(0, 6, 20, 20.4), 5: still(0, 6, 35, 20.4) }, PASS_BALL, { 3: ["own", "player"], 5: [receiver, "player"] });

describe("what a tag knows beyond its team (spec 980)", () => {
  it("a pass names the team-mate who receives it and how far it went", () => {
    const [pass] = of(passRun("own"), "pass");
    expect(pass).toMatchObject({ team: "own", track_id: 3, to_track_id: 5 });
    expect(pass.metres).toBeCloseTo(15, 0);
  });

  it("a possession lists who is on the ball as it moves between team-mates", () => {
    const [spell] = of(passRun("own"), "possession");
    expect(spell.carriers?.map(c => c.track_id)).toEqual([3, 5]);
    // The receiver is on the ball from when it reaches him, not from the start of the spell.
    expect(spell.carriers![0].time_s).toBeLessThan(0.5);
    expect(spell.carriers![1].time_s).toBeGreaterThan(2.5);
    expect(spell.carriers![1].time_s).toBeLessThan(3.6);
  });

  it("a ball that goes to the other team is two possessions, each with its own player, and no receiver", () => {
    const tags = passRun("opponent");
    expect(of(tags, "pass")).toEqual([]);
    expect(of(tags, "possession").map(t => [t.team, t.carriers?.map(c => c.track_id)])).toEqual([["own", [3]], ["opponent", [5]]]);
    expect(tags.some(t => t.to_track_id !== undefined)).toBe(false);
  });

  it("an entry carries its zone on the pitch and the way the team attacks", () => {
    // Our 3 wins it at x 10 and carries it to x 55 (inside their box): we attack towards x = 60.
    const tags = run({ 3: move([0, 9, 10, 20.5, 55, 20.5]) }, move([0, 9, 10, 20, 55, 20]), { 3: ["own", "player"] });
    expect(of(tags, "defensive_third_entry")[0]).toMatchObject({ zone: { x0: 0, x1: 20, y0: 0, y1: 40 }, attack: 1 });
    expect(of(tags, "attacking_third_entry")[0]).toMatchObject({ zone: { x0: 40, x1: 60, y0: 0, y1: 40 }, attack: 1 });
    const box = of(tags, "penalty_area_entry")[0];
    expect(box.attack).toBe(1);
    expect(box.zone!.x1).toBe(60);
    expect(box.zone!.x0).toBeCloseTo(60 * (1 - 0.157), 6);
    expect(box.zone!.y0).toBeCloseTo(20 - (0.593 * 40) / 2, 6);
    expect(box.zone!.y1).toBeCloseTo(20 + (0.593 * 40) / 2, 6);
  });

  it("the opponent's zones are counted from the other end", () => {
    // Their 4 wins it at x 50 (their defensive third: they defend x = 60) and carries it to x 5.
    const tags = run({ 4: move([0, 9, 50, 20.5, 5, 20.5]) }, move([0, 9, 50, 20, 5, 20]), { 4: ["opponent", "player"] });
    expect(of(tags, "defensive_third_entry")[0]).toMatchObject({ team: "opponent", zone: { x0: 40, x1: 60 }, attack: -1 });
    expect(of(tags, "attacking_third_entry")[0]).toMatchObject({ team: "opponent", zone: { x0: 0, x1: 20 }, attack: -1 });
  });

  it("a chance carries how fast the ball went towards goal", () => {
    // Our 3 shoots from x 45 into the goal at x 60: 13 m in 0.8 s.
    const ball = [...still(0, 1, 45, 20), ...move([1.2, 2, 48, 20, 61, 20.5])];
    const [chance] = of(run({ 3: still(0, 3, 45, 20.4) }, ball, { 3: ["own", "player"] }), "chance");
    expect(chance.speed_ms).toBeGreaterThan(10);
    expect(chance.speed_ms).toBeLessThan(25);
  });

  it("tags with nothing to add carry no detail, and ids are as before", () => {
    const tags = passRun("own");
    const pass = of(tags, "pass")[0];
    expect(pass.id).toBe(`analytics-pass-own-${Math.round(pass.time_s * 100)}`);
    expect(pass.zone).toBeUndefined();
    expect(pass.carriers).toBeUndefined();
    expect(of(tags, "possession")[0].to_track_id).toBeUndefined();
  });
});
