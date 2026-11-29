import { describe, expect, it } from "vitest";
import { readiness, scanPlan } from "./preAnalysis";

describe("scanPlan", () => {
  it("scans ten minutes of settled play from minute five of a full match", () => {
    expect(scanPlan(3600)).toMatchObject({ start_s: 300, duration_s: 600 });
  });
  it("starts earlier so the ten minutes still fit in a short match", () => {
    expect(scanPlan(720)).toMatchObject({ start_s: 120, duration_s: 600 });
  });
  it("scans the whole of a match shorter than ten minutes, in whole minutes", () => {
    expect(scanPlan(530)).toMatchObject({ start_s: 0, duration_s: 480 });
  });
  it("refuses a match under one minute", () => {
    expect(scanPlan(45)).toBeNull();
  });
  it("starts a minute after Veo's kick-off (261122 NL vs Bournville Greens kicked off at 10:00)", () => {
    expect(scanPlan(3904, [[600, 2156], [2314, 3831]])).toMatchObject({ start_s: 660, duration_s: 600 });
  });
  it("keeps the scan inside a short first half", () => {
    expect(scanPlan(3000, [[100, 560], [700, 1200]])).toMatchObject({ start_s: 160, duration_s: 360 });
  });
  it("skips a fragment Veo lists before the real first half (261116 RCW vs Kidderminster RMC: 0:00-3:47)", () => {
    expect(scanPlan(4750, [[0, 227], [1116, 2930], [3190, 4722]])).toMatchObject({ start_s: 1176, duration_s: 600 });
  });
  it("ignores halves that do not fit the match", () => {
    expect(scanPlan(3600, [[4000, 5000]])).toMatchObject({ start_s: 300, duration_s: 600 });
  });
  it("assumes a full match when the length is unknown", () => {
    expect(scanPlan(null)).toMatchObject({ start_s: 300, duration_s: 600 });
  });
});

const summary = { sampled_frames: 720, person_detections: 22995, ball_detections: 444, unique_tracklets: 549, ball_observation_coverage: 0.57, football_events_confirmed: 0 };
const views = (solved: number, total: number) => Array.from({ length: total }, (_, i) => (i < solved ? [1, 0, 0, 0, 1, 0, 0, 0, 1] : null));
const atlas = (unseen: boolean[], solved = 1150) => ({ projection: { kind: "cylindrical" }, frame_to_panorama: views(solved, 1199), times: views(1199, 1199).map((_, i) => i / 5),
  pitch_outline: { method: "painted_lines", unseen_sides: unseen, centre_circle: true, halfway: null } });
const status = (items: ReturnType<typeof readiness>) => Object.fromEntries(items.map(i => [i.key, i.status]));

describe("readiness", () => {
  it("is ready for the pitch when you accepted the outline and nearly every view is registered", () => {
    const items = readiness({ summary, atlas: atlas([false, false, false, false]), accepted: true, groups: 6, labels: { own: true, opponent: true, referee: true } });
    expect(status(items)).toEqual({ panorama: "ready", outline: "ready", players: "ready", ball: "ready", teams: "ready", referee: "ready" });
  });
  it("never calls an unchecked automatic outline ready (four sides found is not proof of the right pitch)", () => {
    const outline = readiness({ summary, atlas: atlas([false, false, false, false]), groups: 6, labels: { own: true, opponent: true, referee: true } }).find(i => i.key === "outline")!;
    expect(outline.status).toBe("partial");
    expect(outline.detail).toMatch(/check that it frames the pitch the match is played on/);
  });
  it("does not call an accepted outline ready when it holds few of the players (261122: 18%)", () => {
    const outline = readiness({ summary, atlas: atlas([false, false, false, false]), accepted: true, play: 0.18, groups: 6, labels: { own: true, opponent: true, referee: true } }).find(i => i.key === "outline")!;
    expect(outline.status).toBe("partial");
    expect(outline.detail).toMatch(/Only 18% of players' positions fall inside the accepted outline/);
  });
  it("keeps an accepted outline ready when it holds the play", () => {
    expect(readiness({ summary, atlas: atlas([false, false, false, false]), accepted: true, play: 0.96, groups: 6, labels: { own: true, opponent: true, referee: true } }).find(i => i.key === "outline")!.status).toBe("ready");
  });
  it("says how much of the play an automatic outline holds", () => {
    expect(readiness({ summary, atlas: atlas([false, false, false, false]), play: 0.3, groups: 6, labels: { own: true, opponent: true, referee: true } }).find(i => i.key === "outline")!.detail).toMatch(/Only 30% of players' positions fall inside the automatic outline/);
  });
  it("marks the outline partial and names how many sides were estimated", () => {
    const outline = readiness({ summary, atlas: atlas([false, true, false, false]), groups: 6, labels: { own: false, opponent: false, referee: false } }).find(i => i.key === "outline")!;
    expect(outline.status).toBe("partial");
    expect(outline.detail).toMatch(/1 side estimated/);
  });
  it("marks the panorama partial when a fifth of the views did not register (NL 260926: 954 of 1199)", () => {
    expect(status(readiness({ summary, atlas: atlas([false, false, false, false], 954), groups: 6, labels: { own: true, opponent: true, referee: true } })).panorama).toBe("partial");
  });
  it("reports a missing pitch when the run has no atlas", () => {
    expect(status(readiness({ summary, atlas: undefined, groups: 0, labels: { own: false, opponent: false, referee: false } }))).toMatchObject({ panorama: "missing", outline: "missing", teams: "missing" });
  });
  it("does not claim teams or a referee from look-alike groups alone", () => {
    const items = status(readiness({ summary, atlas: atlas([false, false, false, false]), groups: 6, labels: { own: true, opponent: false, referee: false } }));
    expect(items.teams).toBe("partial");
    expect(items.referee).toBe("partial");
  });
  it("counts kits remembered from another window of the same match as taught", () => {
    const items = readiness({ summary, atlas: atlas([false, false, false, false]), groups: 6, labels: { own: false, opponent: false, referee: false }, remembered: { own: true, opponent: true, referee: true } });
    expect(status(items)).toMatchObject({ teams: "ready", referee: "ready" });
    expect(items.find(i => i.key === "teams")!.detail).toMatch(/remembered from an earlier run of this match/);
  });
  it("marks thin ball and player evidence", () => {
    const thin = { ...summary, person_detections: 4000, ball_observation_coverage: 0.1 };
    expect(status(readiness({ summary: thin, atlas: atlas([false, false, false, false]), groups: 6, labels: { own: true, opponent: true, referee: true } }))).toMatchObject({ players: "partial", ball: "missing" });
  });
});

describe("readiness on a whole-pitch Veo run (spec 880)", () => {
  const veo = { camera_check: { corners_px: 1.48, median_px: 0.71, max_px: 1.27 }, people_on_pitch: { median: 22 }, links: { linked_share_on_pitch: 0.96 } };
  const summary = { sampled_frames: 100, person_detections: 2000, ball_observation_coverage: 0.6 };
  const labels = { own: true, opponent: true, referee: true };

  it("replaces the stitched panorama and outline with Veo's calibration and counts the whole pitch", () => {
    const checks = readiness({ summary, groups: 3, labels, veo });
    expect(checks.map(c => c.key)).toEqual(["veo", "players", "ball", "teams", "referee"]);
    const pitch = checks[0];
    expect(pitch.label).toBe("Pitch: Veo calibration");
    expect(pitch.status).toBe("ready");
    expect(pitch.detail).toMatch(/0\.7 px/);
    expect(checks[1].detail).toMatch(/22 people on the pitch/);
    expect(checks[1].detail).toMatch(/96%/);
  });

  it("calls a loose camera check partly ready", () => {
    const loose = readiness({ summary, groups: 3, labels, veo: { ...veo, camera_check: { corners_px: 1.48, median_px: 3.1, max_px: 21.8 } } });
    expect(loose[0].status).toBe("partial");
  });

  it("keeps today's checks for a run without Veo's calibration", () => {
    expect(readiness({ summary, groups: 3, labels }).map(c => c.key)).toEqual(["panorama", "outline", "players", "ball", "teams", "referee"]);
  });
});
