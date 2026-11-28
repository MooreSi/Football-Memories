import { describe, expect, it } from "vitest";
import { ballAt, denseBalls, parseBalls, trackBall } from "./ball";

const W = 1920, H = 1080;
const ball = (x: number, y: number, score = 0.8) => ({ kind: "ball", box: [x - 15, y - 15, x + 15, y + 15], score });
const person = { kind: "person", box: [100, 100, 150, 300], score: 0.9, track_id: 1 };
const line = (time_s: number, detections: object[]) => JSON.stringify({ time_s, source_time_s: 960 + time_s, detections });

describe("parseBalls", () => {
  it("reads ball detections per sample from the worker's detections.jsonl and ignores people", () => {
    const text = [line(0, [person, ball(960, 540)]), line(1 / 3, [person]), "", line(2 / 3, [ball(980, 545, 0.6)])].join("\n");
    const samples = parseBalls(text);
    expect(samples.map(s => s.time_s)).toEqual([0, 1 / 3, 2 / 3]);
    expect(samples[0].balls).toEqual([{ box: [945, 525, 975, 555], score: 0.8 }]);
    expect(samples[1].balls).toEqual([]);
  });
  it("skips malformed lines instead of failing the whole overlay", () => {
    expect(parseBalls(`{oops\n${line(0, [ball(1, 1)])}`)).toHaveLength(1);
  });
});

describe("trackBall", () => {
  it("follows the moving match ball and ignores a spare ball resting at the edge of the picture", () => {
    const samples = Array.from({ length: 12 }, (_, i) => ({ time_s: i / 3, balls: [ball(800 + i * 20, 600).box, ball(60, 1000).box].map((box, j) => ({ box, score: j ? 0.85 : 0.75 })) }));
    const path = trackBall(samples, W, H);
    expect(path).toHaveLength(12);
    expect(path.every(p => p.x > 0.3)).toBe(true);
  });
  it("ignores a ball resting in one spot for many seconds (a spare by the bags), but keeps a ball waiting for a free kick", () => {
    const samples = Array.from({ length: 36 }, (_, i) => ({ time_s: i / 3, balls: [
      { box: ball(1770, 608).box, score: 0.75 },                                   // spare: 12 s in one spot
      ...(i < 15 ? [{ box: ball(1200, 536).box, score: 0.6 }] : i < 21 || i > 27 ? [{ box: ball(1200 - (i - 15) * 15, 520).box, score: 0.6 }] : []), // free kick: 5 s rest, played, then unseen 2 s
    ] }));
    const path = trackBall(samples, W, H);
    expect(path.every(p => p.x < 1700 / W)).toBe(true);
    expect(path.filter(p => p.time_s < 5)).toHaveLength(15);
  });
  it("a spare is still a spare after it was out of view for a few seconds (RCW vs CG 0:03-0:15, keeper holding the match ball)", () => {
    const at = (t: number) => ({ time_s: t, balls: [{ box: ball(120, 750).box, score: 0.85 }] });
    const samples = [...Array.from({ length: 13 }, (_, i) => at(3 + i / 10)), ...Array.from({ length: 52 }, (_, i) => at(9.8 + i / 10))];
    expect(trackBall(samples, W, H)).toEqual([]);
  });
  it("checked ten times a second, a ball seen in just one or two frames is a stray detection, not a bridge for the ring (RCW vs CG 0:14)", () => {
    const seen = (t: number, x: number, score = 0.8) => ({ time_s: t, balls: [{ box: ball(x, 600).box, score }] });
    const samples = Array.from({ length: 50 }, (_, i) => {
      const t = i / 10;
      if (t <= 1) return seen(t, 800 + i * 5);
      if (Math.abs(t - 1.8) < 1e-6) return seen(t, 1250, 0.33);
      if (t >= 3) return seen(t, 700 - (i - 30) * 5);
      return { time_s: t, balls: [] };
    });
    const path = trackBall(samples, W, H);
    expect(path.some(p => Math.abs(p.time_s - 1.8) < 1e-6)).toBe(false);
    expect(ballAt(path, 1.8)).toBeNull();
  });
  it("checked three times a second, a single sighting still counts", () => {
    const samples = [0, 1 / 3, 2 / 3, 1].map((t, i) => ({ time_s: t, balls: i === 1 ? [{ box: ball(900, 500).box, score: 0.8 }] : [] }));
    expect(trackBall(samples, W, H)).toHaveLength(1);
  });
  it("a ball held for a set piece (seen in the same spot before and after a few unseen seconds) stays shown (RCW vs CG 2:35 corner)", () => {
    const seen = (t: number, x: number) => ({ time_s: t, balls: [{ box: ball(x, 290).box, score: 0.65 }] });
    const samples = [...[153.5, 153.6, 153.7].map(t => seen(t, 875)), ...Array.from({ length: 31 }, (_, i) => ({ time_s: 153.8 + i / 10, balls: [] })), ...[156.9, 157.0, 157.1].map(t => seen(t, 893))];
    const path = trackBall(samples, W, H);
    expect(path.map(p => p.time_s)).toEqual([153.5, 153.6, 153.7, 156.9, 157.0, 157.1]);
    expect(ballAt(path, 155)!.x).toBeCloseTo(884 / W, 2);
  });
  it("a ball carried while the camera pans to keep it in the same picture spot is not 'held' (RCW vs CG 0:12-0:15, keeper walking)", () => {
    const seen = (t: number) => ({ time_s: t, balls: [{ box: ball(740, 370).box, score: 0.7 }] });
    const samples = [...[12, 12.1, 12.2].map(seen), ...Array.from({ length: 30 }, (_, i) => ({ time_s: 12.3 + i / 10, balls: [] })), ...[15.3, 15.4, 15.5].map(seen)];
    const toPitch = (t: number, x: number, y: number): [number, number, number] => [0, x + (t - 12) * 0.016, y];
    const path = trackBall(samples, W, H, toPitch);
    expect(ballAt(path, 13.8)).toBeNull();
  });
  it("a ball that moved far while unseen is not glided across a long gap", () => {
    const path = [{ time_s: 10, x: 0.3, y: 0.5, r: 0.01 }, { time_s: 13, x: 0.6, y: 0.5, r: 0.01 }];
    expect(ballAt(path, 11.5)).toBeNull();
  });
  it("ignores a ball cut off at the side of the picture (Veo keeps the match ball inside the frame)", () => {
    const samples = Array.from({ length: 6 }, (_, i) => ({ time_s: i / 3, balls: [{ box: [1895, 590, 1920, 612], score: 0.95 }] }));
    expect(trackBall(samples, W, H)).toEqual([]);
  });
  it("does not jump to a far-away ball for one sample", () => {
    const samples = Array.from({ length: 9 }, (_, i) => ({ time_s: i / 3, balls: [{ box: ball(900 + i * 10, 500).box, score: 0.7 }, ...(i === 4 ? [{ box: ball(1800, 100).box, score: 0.9 }] : [])] }));
    const path = trackBall(samples, W, H);
    expect(path.find(p => Math.abs(p.time_s - 4 / 3) < 1e-6)!.x).toBeCloseTo(940 / W, 2);
  });
  // 261122 U11 v Wolves (Game 4), Hudl indoors: the detector scores the ball lower on this camera
  // (median 0.45; Veo windows 0.65-0.89), so a fixed confidence bar dropped nearly every sighting:
  // window b0546a36 showed the ball at 1 of 720 sampled moments.
  it("follows a ball the detector is less sure of on this camera: sightings are judged against the run's own", () => {
    const samples = Array.from({ length: 12 }, (_, i) => ({ time_s: i / 3, balls: [{ box: ball(290 + i * 25, 600).box, score: 0.42 }] }));
    expect(trackBall(samples, W, H)).toHaveLength(12);
  });
  it("picks the ball up again where it reappears after a few unseen seconds", () => {
    const stretch = (from: number, x: number) => [0, 1, 2].map(i => ({ time_s: from + i / 3, balls: [{ box: ball(x + i * 20, 500).box, score: 0.7 }] }));
    const unseen = Array.from({ length: 8 }, (_, i) => ({ time_s: 1 + i / 3, balls: [] }));
    const path = trackBall([...stretch(0, 700), ...unseen, ...stretch(3.67, 1200)], W, H);
    expect(path.map(p => Math.round(p.time_s * 3))).toEqual([0, 1, 2, 11, 12, 13]);
  });
  it("leaves gaps where no ball was seen", () => {
    const samples = [{ time_s: 0, balls: [{ box: ball(900, 500).box, score: 0.8 }] }, { time_s: 1 / 3, balls: [] }, { time_s: 2 / 3, balls: [{ box: ball(920, 500).box, score: 0.8 }] }];
    expect(trackBall(samples, W, H).map(p => p.time_s)).toEqual([0, 2 / 3]);
  });
});

describe("ballAt", () => {
  const path = [{ time_s: 0, x: 0.4, y: 0.5, r: 0.01 }, { time_s: 0.5, x: 0.5, y: 0.5, r: 0.01 }, { time_s: 3, x: 0.9, y: 0.5, r: 0.01 }];
  it("glides between neighbouring sightings", () => {
    expect(ballAt(path, 0.25)!.x).toBeCloseTo(0.45, 5);
  });
  it("glides across a short unseen stretch (up to a second and a half) between sightings", () => {
    const gap = [{ time_s: 10, x: 0.4, y: 0.5, r: 0.01 }, { time_s: 11.4, x: 0.54, y: 0.5, r: 0.01 }];
    expect(ballAt(gap, 10.7)!.x).toBeCloseTo(0.47, 5);
  });
  it("shows nothing across a long gap or far from any sighting", () => {
    expect(ballAt(path, 1.6)).toBeNull();
    expect(ballAt(path, 9)).toBeNull();
  });
});

describe("denseBalls", () => {
  it("turns whole-clip refinement balls (normalised boxes) into per-time samples in pixels", () => {
    const samples = denseBalls({ balls: [{ time_s: 0.1, image_box: [0.5, 0.5, 0.51, 0.52], score: 0.7 }, { time_s: 0.1, image_box: [0.1, 0.1, 0.11, 0.12], score: 0.4 }, { time_s: 0.2, image_box: [0.52, 0.5, 0.53, 0.52], score: 0.7 }] }, W, H);
    expect(samples.map(s => [s.time_s, s.balls.length])).toEqual([[0.1, 2], [0.2, 1]]);
    expect(samples[0].balls[0].box[0]).toBeCloseTo(960, 5);
  });
  it("is empty when the refinement kept no balls", () => {
    expect(denseBalls({}, W, H)).toEqual([]);
  });
});

describe("spares while the camera pans", () => {
  it("a ball resting on the ground is a spare even when the camera pan moves it across the picture", () => {
    const pan = (t: number) => t * 60; // pixels the camera has panned by time t
    const samples = Array.from({ length: 36 }, (_, i) => ({ time_s: i / 3, balls: [{ box: ball(1400 - pan(i / 3), 900).box, score: 0.9 }] }));
    const toPitch = (t: number, x: number, y: number): [number, number, number] => [0, x + pan(t) / W, y];
    expect(trackBall(samples, W, H, toPitch)).toEqual([]);
    expect(trackBall(samples, W, H).length).toBeGreaterThan(0); // in picture terms it moves
  });
});
