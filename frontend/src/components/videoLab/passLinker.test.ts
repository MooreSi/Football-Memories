import { describe, expect, it } from "vitest";
import type { BallPoint } from "./ball";
import { labAnalytics } from "./decisions";
import type { Assignment, Observation } from "./labTypes";
import type { PitchSource } from "./livePitch";
import { atRestart, LINK_FEATURES, linkCandidates, linkedPasses, type LinkModel } from "./passLinker";
import { PASS_FEATURES, type PassModel, type Picture } from "./passJudge";

/* Spec 2630: passes the pitch map misses, found in the picture. Read blind on 1,600 film cards, the live rule found about a
 * third of our completed passes; the ball seen at one player's feet and then at a team-mate's, judged by trained weights,
 * found a fifth more at the same share right, the passer named right on 125 film passes against 106. */

const box = (x: number, y: number, h = 0.05) => [x - 0.005, y - h, x + 0.005, y];
const who: Record<number, Assignment> = {
  3: { team: "own", role: "player", source: "you", confidence: 1 }, 5: { team: "own", role: "player", source: "you", confidence: 1 },
  7: { team: "opponent", role: "player", source: "you", confidence: 1 }, 9: { team: null, role: "referee", source: "you", confidence: 1 },
};
const teamOf = (track: number) => { const a = who[track]; return a?.team && (a.role === "player" || a.role === "goalkeeper") ? a.team : null; };
/** The ball at each 0.1335 s from t0 to t1, moving in the picture from x0 to x1 along y = 0.5. */
function ballLeg(t0: number, t1: number, x0: number, x1: number, extra: Partial<BallPoint> = {}): BallPoint[] {
  const out: BallPoint[] = [];
  for (let t = t0; t <= t1 + 1e-9; t += 0.1335) { const f = t1 > t0 ? (t - t0) / (t1 - t0) : 0; out.push({ time_s: Math.round(t * 1000) / 1000, x: x0 + (x1 - x0) * f, y: 0.5, r: 0.002, ...extra }); }
  return out;
}
/** Everybody standing still: track -> where their feet are in the picture. */
function still(people: Record<number, [number, number]>): Picture {
  const boxes = Object.entries(people).map(([k, [x, y]]) => ({ track_id: Number(k), time_s: 0, team_id: null, role: "player", image_box: box(x, y) } as Observation));
  return { ball: [], boxesAt: () => boxes, boxesNear: () => boxes };
}
const pass3to5 = () => ({ ...still({ 3: [0.3, 0.5], 5: [0.6, 0.5] }), ball: [...ballLeg(0, 1.2, 0.3, 0.3), ...ballLeg(1.3, 1.9, 0.33, 0.57), ...ballLeg(2.0, 3.2, 0.6, 0.6)] });

describe("pass candidates from the picture", () => {
  it("joins the ball at one player's feet to the ball at a team-mate's, and measures it", () => {
    const c = linkCandidates(pass3to5(), teamOf, () => false);
    const one = c.find(x => x.track_id === 3 && x.to_track_id === 5)!;
    expect(one).toMatchObject({ team: "own" });
    const f = Object.fromEntries(LINK_FEATURES.map((n, i) => [n, one.x[i]]));
    expect(f.team_same).toBe(1);
    expect(f.n_a).toBeGreaterThanOrEqual(8);
    expect(f.gap).toBeGreaterThan(0.5);
    expect(f.moved_h).toBeGreaterThan(5);
    expect(f.stopped).toBe(0);
  });

  it("gives no team when the ball goes to an opponent, and skips balls the video never saw moving", () => {
    const pic = { ...still({ 3: [0.3, 0.5], 7: [0.6, 0.5] }), ball: [...ballLeg(0, 1.2, 0.3, 0.3), ...ballLeg(2.0, 3.2, 0.6, 0.6)] };
    expect(linkCandidates(pic, teamOf, () => false).find(x => x.to_track_id === 7)).toMatchObject({ team: null });
    const carried = { ...pass3to5(), ball: pass3to5().ball.map(b => ({ ...b, carried: true })) };
    expect(linkCandidates(carried, teamOf, () => false)).toEqual([]);
  });

  it("never names somebody who is not playing, such as the referee, as a team's", () => {
    const pic = { ...still({ 3: [0.3, 0.5], 9: [0.6, 0.5] }), ball: [...ballLeg(0, 1.2, 0.3, 0.3), ...ballLeg(2.0, 3.2, 0.6, 0.6)] };
    expect(linkCandidates(pic, teamOf, () => false).find(x => x.to_track_id === 9)?.team).toBeNull();
  });
});

describe("passes judged from the candidates", () => {
  const all = (score: number): LinkModel => ({ features: LINK_FEATURES, cut: 0, nets: [{ mu: LINK_FEATURES.map(() => 0), sd: LINK_FEATURES.map(() => 1), a: [LINK_FEATURES.map(() => 0)], b: [0], c: [0], d: score }] });

  it("keeps those over the cut, one pass for each time a player had the ball, and none without a team", () => {
    const pic = { ...still({ 3: [0.3, 0.5], 5: [0.6, 0.5], 7: [0.45, 0.5] }), ball: [...ballLeg(0, 1.2, 0.3, 0.3), ...ballLeg(1.3, 1.9, 0.33, 0.57), ...ballLeg(2.0, 3.2, 0.6, 0.6)] };
    // Weights that score a pass by whether both ends are one team's: 3 to 5 over the cut, 3 to the opponent 7 under it.
    const sameTeam: LinkModel = { ...all(0), nets: [{ ...all(0).nets[0], a: [LINK_FEATURES.map(n => (n === "team_same" ? 1 : 0))], c: [2] }] };
    const kept = linkedPasses(sameTeam, linkCandidates(pic, teamOf, () => false));
    expect(kept.every(k => k.team !== null)).toBe(true);
    expect(new Set(kept.map(k => `${k.track_id}@${k.time_s}`)).size).toBe(kept.length);
    expect(kept).toEqual(expect.arrayContaining([expect.objectContaining({ track_id: 3, to_track_id: 5, team: "own" })]));
    expect(linkedPasses(all(-1), linkCandidates(pic, teamOf, () => false))).toEqual([]);
  });

  it("refuses weights trained on other measures rather than judge with them", () => {
    expect(() => linkedPasses({ ...all(1), features: LINK_FEATURES.slice(1) }, linkCandidates(pass3to5(), teamOf, () => false))).toThrow(/other measures/);
  });
});

describe("restarts", () => {
  // The ball kicked from a corner reaches a team-mate too: on one published match a corner was counted again as a pass
  // 0.09 s after it. A restart is its own moment, and the ball is dead while play is stopped.
  const stops = [{ start: 100, end: 110 }];
  it("are no passes: the ball played while play is stopped or within a second of the restart", () => {
    expect([105, 109.5, 110, 110.9].map(t => atRestart(stops, t))).toEqual([true, true, true, true]);
  });
  it("leave open play alone", () => {
    expect([98, 111.2, 130].map(t => atRestart(stops, t))).toEqual([false, false, false]);
  });
});

describe("in the app's passes", () => {
  const SIZE = { length_m: 60, width_m: 40 };
  const VEO: PitchSource = { exact: true, project: (_t, [u, v]) => [u * 60, v * 40] };
  const standing = (track: number, x: number, y: number, until = 8): Observation[] => {
    const out: Observation[] = [];
    for (let t = 0; t <= until + 1e-9; t += 1 / 3) out.push({ track_id: track, time_s: Math.round(t * 1000) / 1000, team_id: null, role: "player", image_box: box(x / 60, y / 40) });
    return out;
  };
  const roles: Record<number, Assignment> = { 1: { team: "own", role: "goalkeeper", source: "you", confidence: 1 }, 2: { team: "opponent", role: "goalkeeper", source: "you", confidence: 1 }, ...who,
    ...Object.fromEntries([11, 12, 13, 14, 15].map(k => [k, { team: "opponent", role: "player", source: "you", confidence: 1 } as Assignment])) };
  const timeline = { at: (track: number) => roles[track], tracks: new Map(Object.entries(roles).map(([k, v]) => [Number(k), v])) };
  /** Somebody running across the far side at 4 m/s: the app reads play as stopped when nearly everybody stands still. */
  const running = (track: number, y: number, until = 8): Observation[] => {
    const out: Observation[] = [];
    for (let t = 0; t <= until + 1e-9; t += 1 / 3) out.push({ track_id: track, time_s: Math.round(t * 1000) / 1000, team_id: null, role: "player", image_box: box((10 + 4 * t) / 60, y / 40) });
    return out;
  };
  const rows = [...standing(1, 2, 20), ...standing(2, 58, 20), ...standing(3, 20, 20), ...standing(5, 35, 20), ...[11, 12, 13, 14, 15].flatMap((k, i) => running(k, 2 + i))];
  /** Pass weights that keep none of the pitch map's passes. */
  const noPitchPasses: PassModel = { features: PASS_FEATURES, cut: 0, nets: [{ mu: PASS_FEATURES.map(() => 0), sd: PASS_FEATURES.map(() => 1), a: [PASS_FEATURES.map(() => 0)], b: [0], c: [0], d: -1 }] };
  const passes = (ball: BallPoint[], linkModel?: LinkModel | null, passModel?: PassModel) =>
    labAnalytics({ rows, camera: undefined, source: VEO, marks: [], size: SIZE, ball, frame: { w: 1920, h: 1080 }, timeline, ...(linkModel !== undefined ? { linkModel } : {}), ...(passModel ? { passModel } : {}) }).filter(t => t.type === "pass");
  const keepAll: LinkModel = { features: LINK_FEATURES, cut: 0, nets: [{ mu: LINK_FEATURES.map(() => 0), sd: LINK_FEATURES.map(() => 1), a: [LINK_FEATURES.map(() => 0)], b: [0], c: [0], d: 1 }] };

  it("adds the picture's pass where the pitch map has none", () => {
    const ball = [...ballLeg(0, 2, 20 / 60, 20 / 60), ...ballLeg(2.13, 2.9, 22 / 60, 34 / 60), ...ballLeg(3.0, 6, 35 / 60, 35 / 60)];
    expect(passes(ball, null, noPitchPasses)).toEqual([]);
    expect(passes(ball, keepAll, noPitchPasses)).toMatchObject([{ team: "own", track_id: 3, to_track_id: 5 }]);
  });

  it("does not count a pass twice when the pitch map already has it", () => {
    const ball = [...ballLeg(0, 2, 20 / 60, 20 / 60), ...ballLeg(2.13, 2.9, 22 / 60, 34 / 60), ...ballLeg(3.0, 6, 35 / 60, 35 / 60)];
    const live = passes(ball, null);
    expect(live).toHaveLength(1);
    expect(passes(ball, keepAll)).toHaveLength(1);
  });
});
