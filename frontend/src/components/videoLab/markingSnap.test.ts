import { describe, expect, it } from "vitest";
import type { Point } from "./landmarks";
import { markingMap, snapLine } from "./markingSnap";
import { block, cone, grass, line, segment, yAt } from "./markingSnap.testdata";

/* Spec 1040: snapping a pitch line onto the marking nearest it in the paused frame. Synthetic frames
 * 960 x 540 (the analysis size) unless said; positions in picture pixels. */
const W = 960, H = 540;
const norm = ([x, y]: Point, w = W, h = H): Point => [x / w, y / h];
/** How far a snapped line is from a true one at two places across the picture, in pixels. */
const miss = (to: [Point, Point], a: Point, b: Point, xs: number[], w = W, h = H) => xs.map(x => {
  const [p, q] = to.map(t => [t[0] * w, t[1] * h]);
  return Math.abs(p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]) - yAt(a, b, x));
});

describe("snapping onto a painted line", () => {
  const A: Point = [0, 300.3], B: Point = [960, 268.7];
  it("lays the line on the paint's middle to a fraction of a pixel, from 15 pixels off", () => {
    const f = grass(W, H); line(f, A, B, 3);
    const s = snapLine(markingMap(f), [norm([0, 315.3]), norm([960, 283.7])])!;
    expect(s.kind).toBe("paint");
    for (const d of miss(s.to, A, B, [40, 480, 920])) expect(d).toBeLessThan(0.25);
    expect(s.shift).toBeCloseTo(15, 0);
  });
  it("also when the line as drawn is turned a few degrees off it", () => {
    const f = grass(W, H); line(f, A, B, 3);
    const s = snapLine(markingMap(f), [norm([0, 290]), norm([960, 300])])!;
    for (const d of miss(s.to, A, B, [40, 480, 920])) expect(d).toBeLessThan(0.25);
  });
  it("reaches a long line turned as much as 7 degrees off it", () => {
    const f = grass(W, H); line(f, A, B, 3);
    // Through the paint's middle, turned 7 degrees.
    const m: Point = [480, yAt(A, B, 480)], t = Math.atan2(B[1] - A[1], B[0] - A[0]) + (7 * Math.PI) / 180;
    const s = snapLine(markingMap(f), [norm([m[0] - 470 * Math.cos(t), m[1] - 470 * Math.sin(t)]), norm([m[0] + 470 * Math.cos(t), m[1] + 470 * Math.sin(t)])])!;
    for (const d of miss(s.to, A, B, [40, 480, 920])) expect(d).toBeLessThan(0.25);
  });
  it("still finds it with players crossing it all along", () => {
    const f = grass(W, H); line(f, A, B, 3);
    for (let x = 60; x < 960; x += 110) block(f, x, Math.round(yAt(A, B, x)) - 30, x + 12, Math.round(yAt(A, B, x)) + 10);
    const s = snapLine(markingMap(f), [norm([0, 312]), norm([960, 280])])!;
    for (const d of miss(s.to, A, B, [40, 480, 920])) expect(d).toBeLessThan(0.25);
  });
  it("is not pulled off it by a player in white standing on it, or a keeper in yellow", () => {
    const f = grass(W, H); line(f, A, B, 3);
    block(f, 400, 250, 414, 296); block(f, 600, 230, 640, 300, [235, 220, 40]);
    const s = snapLine(markingMap(f), [norm([0, 310]), norm([960, 278])])!;
    for (const d of miss(s.to, A, B, [40, 480, 920])) expect(d).toBeLessThan(0.25);
  });
  it("finds the middle of a wide line close to the camera too", () => {
    for (const y of [400.2, 400.5, 400.8]) {
      const a: Point = [0, y], b: Point = [960, y - 20.4], f = grass(W, H); line(f, a, b, 6);
      const s = snapLine(markingMap(f), [norm([0, y + 12]), norm([960, y - 8.4])])!;
      for (const d of miss(s.to, a, b, [40, 480, 920])) expect(d, `${y}`).toBeLessThan(0.25);
    }
  });
  it("works on a full-size frame, averaged down to the analysis size", () => {
    const a: Point = [0, 600.6], b: Point = [1920, 537.4], f = grass(1920, 1080); line(f, a, b, 6);
    const s = snapLine(markingMap(f), [norm([0, 630], 1920, 1080), norm([1920, 567], 1920, 1080)])!;
    for (const d of miss(s.to, a, b, [80, 960, 1840], 1920, 1080)) expect(d).toBeLessThan(0.6);
  });
});

describe("snapping onto a row of cones", () => {
  // The Stoke 9v9 near touchline: flat white discs every 70 pixels, the big pitch's paint 25 pixels further up.
  const C0: Point = [0, 440], C1: Point = [960, 412], P0: Point = [0, 415], P1: Point = [960, 387];
  const frame = () => {
    const f = grass(W, H); line(f, P0, P1, 3);
    for (let x = 30; x < 960; x += 70) cone(f, [x, yAt(C0, C1, x)], 6);
    return f;
  };
  it("takes the cones when the line is dragged near them, and says so", () => {
    const s = snapLine(markingMap(frame()), [norm([0, 448]), norm([960, 420])])!;
    expect(s.kind).toBe("cones");
    for (const d of miss(s.to, C0, C1, [40, 480, 920])) expect(d).toBeLessThan(0.5);
  });
  it("takes the paint when the line is dragged near the paint", () => {
    const s = snapLine(markingMap(frame()), [norm([0, 409]), norm([960, 381])])!;
    expect(s.kind).toBe("paint");
    for (const d of miss(s.to, P0, P1, [40, 480, 920])) expect(d).toBeLessThan(0.25);
  });
  it("names the paint beside the cones it took, and how far that lies from them", () => {
    const s = snapLine(markingMap(frame()), [norm([0, 448]), norm([960, 420])])!;
    expect(s.other?.kind).toBe("paint");
    // 25 pixels up, square to lines a degree and a half off level.
    expect(s.other!.apart).toBeCloseTo(25 * Math.cos(Math.atan2(28, 960)), 0);
  });
  it("takes the paint when asked for it, though the cones are nearer", () => {
    const s = snapLine(markingMap(frame()), [norm([0, 448]), norm([960, 420])], "paint")!;
    expect(s.kind).toBe("paint");
    for (const d of miss(s.to, P0, P1, [40, 480, 920])) expect(d).toBeLessThan(0.25);
    expect(s.other?.kind).toBe("cones");
  });
  it("needs three cones in a line: two are not a touchline", () => {
    const f = grass(W, H);
    cone(f, [300, 430], 6); cone(f, [370, 428], 6);
    expect(snapLine(markingMap(f), [norm([0, 440]), norm([960, 412])])).toBeNull();
  });
  it("keeps a line laid along two cones (all of the row in the picture) on them, rather than moving it to paint further off", () => {
    // Stoke at 150 s: the far touchline laid along the far cones, two in view, the big pitch's paint 50 pixels beyond.
    const f = grass(W, H); line(f, [0, 290], [960, 290], 3);
    cone(f, [200, 340], 6); cone(f, [700, 340], 6);
    const s = snapLine(markingMap(f), [norm([0, 343]), norm([960, 343])])!;
    expect(s.kind).toBe("cones");
    for (const d of miss(s.to, [0, 340], [960, 340], [40, 480, 920])) expect(d).toBeLessThan(0.5);
  });
  it("does not pull a line onto two cones it does not already run through", () => {
    const f = grass(W, H);
    cone(f, [200, 362], 6); cone(f, [700, 362], 6);
    expect(snapLine(markingMap(f), [norm([0, 340]), norm([960, 340])])).toBeNull();
  });
});

describe("telling markings from other white things", () => {
  it("does not take a white bar against trees or a fence (a goal's crossbar) for paint: a painted line lies on grass", () => {
    const f = grass(W, H);
    block(f, 0, 0, W, 250, [92, 84, 70]);
    line(f, [0, 236], [960, 236], 3);
    line(f, [0, 290], [960, 290], 3);
    // Drawn nearer the bar than the paint.
    const s = snapLine(markingMap(f), [norm([0, 258]), norm([960, 258])])!;
    expect(s.kind).toBe("paint");
    for (const d of miss(s.to, [0, 290], [960, 290], [40, 480, 920])) expect(d).toBeLessThan(0.25);
  });
  it("does not take a white bar against grey boards, grey both sides of it, for paint either", () => {
    const f = grass(W, H);
    block(f, 0, 0, W, 250, [118, 118, 112]);
    line(f, [0, 236], [960, 236], 3);
    line(f, [0, 290], [960, 290], 3);
    const s = snapLine(markingMap(f), [norm([0, 258]), norm([960, 258])])!;
    for (const d of miss(s.to, [0, 290], [960, 290], [40, 480, 920])) expect(d).toBeLessThan(0.25);
  });
  it("still takes a painted touchline with only a little grass between it and the fence", () => {
    const f = grass(W, H);
    block(f, 0, 0, W, 280, [92, 84, 70]);
    line(f, [0, 290], [960, 290], 3);
    const s = snapLine(markingMap(f), [norm([0, 300]), norm([960, 300])])!;
    for (const d of miss(s.to, [0, 290], [960, 290], [40, 480, 920])) expect(d).toBeLessThan(0.25);
  });
  it("still takes a far touchline whose turf beyond it is hazy grey, before a dark fence (Stoke, 87 s)", () => {
    const f = grass(W, H);
    block(f, 0, 0, W, 270, [70, 72, 78]);
    block(f, 0, 270, W, 289, [118, 118, 112]);
    line(f, [0, 290], [960, 290], 3);
    const s = snapLine(markingMap(f), [norm([0, 300]), norm([960, 300])])!;
    expect(s?.kind).toBe("paint");
    for (const d of miss(s.to, [0, 290], [960, 290], [40, 480, 920])) expect(d).toBeLessThan(0.25);
  });
  it("does not take white boots at players' feet for cones: a cone has turf above it, a boot has a leg", () => {
    const f = grass(W, H);
    for (const x of [200, 450, 700]) { block(f, x, 380, x + 12, 437, [28, 30, 40]); block(f, x - 1, 437, x + 12, 440); }
    expect(snapLine(markingMap(f), [norm([0, 445]), norm([960, 445])])).toBeNull();
  });
  it("finds cones on hazy grey-green turf at the far side", () => {
    const f = grass(W, H);
    block(f, 0, 0, W, 300, [97, 103, 93]);
    for (let x = 40; x < 960; x += 90) cone(f, [x, 200], 4);
    const s = snapLine(markingMap(f), [norm([0, 212]), norm([960, 212])])!;
    expect(s.kind).toBe("cones");
    for (const d of miss(s.to, [0, 200], [960, 200], [40, 480, 920])) expect(d).toBeLessThan(0.5);
  });
  it("takes hand-placed cones a third of their width out of line for a row", () => {
    const f = grass(W, H);
    for (let x = 30, i = 0; x < 960; x += 70, i++) cone(f, [x, 430 + (i % 2 ? 4 : -4)], 6);
    const s = snapLine(markingMap(f), [norm([0, 445]), norm([960, 445])])!;
    expect(s.kind).toBe("cones");
    for (const d of miss(s.to, [0, 430], [960, 430], [40, 480, 920])) expect(d).toBeLessThan(1);
  });
  it("counts two blobs side by side as one cone: they and one more are not a row of three", () => {
    const f = grass(W, H);
    cone(f, [200, 430], 6); cone(f, [222, 430], 6); cone(f, [600, 430], 6);
    // Drawn more than a cone's width off them (a line laid through two cones keeps to them, above).
    expect(snapLine(markingMap(f), [norm([0, 448]), norm([960, 448])])).toBeNull();
  });
  it("does not take a short stretch crossing a long line at a slant (an arc where it meets the line) for a line of its own", () => {
    const f = grass(W, H);
    line(f, [0, 300], [960, 300], 3);
    // Under a third of the picture across, on its way to meet the long line at x 480.
    segment(f, [80, 322], [360, 306.6], 3);
    // Drawn along the short stretch, two pixels off it.
    const s = snapLine(markingMap(f), [norm([0, 328.4]), norm([960, 275.6])])!;
    for (const d of miss(s.to, [0, 300], [960, 300], [40, 480, 920])) expect(d).toBeLessThan(0.25);
  });
  it("does not take faint glints along a seam in the turf, a little brighter than the grass, for cones", () => {
    const f = grass(W, H);
    for (let x = 40; x < 960; x += 60) block(f, x, 339, x + 3, 341, [118, 132, 108]);
    expect(snapLine(markingMap(f), [norm([0, 345]), norm([960, 345])])).toBeNull();
  });
  const scatter = (f: ReturnType<typeof grass>, count: number, seed: number) => {
    let s = seed;
    const rand = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
    for (let i = 0; i < count; i++) cone(f, [20 + rand() * 920, 150 + rand() * 370], 2.5);
  };
  it("does not make a row of cones out of white bits scattered all over the turf, three of which line up by chance", () => {
    const f = grass(W, H); scatter(f, 500, 11);
    expect(snapLine(markingMap(f), [norm([0, 340]), norm([960, 340])])).toBeNull();
  });
  it("still finds a real row of cones among a few scattered marker discs", () => {
    const f = grass(W, H); scatter(f, 30, 5);
    for (let x = 30; x < 960; x += 70) cone(f, [x, 430], 6);
    const s = snapLine(markingMap(f), [norm([0, 445]), norm([960, 445])])!;
    expect(s.kind).toBe("cones");
    for (const d of miss(s.to, [0, 430], [960, 430], [40, 480, 920])) expect(d).toBeLessThan(0.5);
  });
});

describe("leaving a line alone", () => {
  it("where only a sliver of the line is in a corner of the picture", () => {
    const f = grass(W, H); line(f, [880, 0], [1040, 60], 3);
    expect(snapLine(markingMap(f), [norm([880, 8]), norm([1040, 68])])).toBeNull();
  });
  it("where nothing white lies beside it but players", () => {
    const f = grass(W, H);
    block(f, 400, 250, 414, 296); block(f, 480, 260, 492, 300); block(f, 600, 230, 640, 300, [235, 220, 40]);
    expect(snapLine(markingMap(f), [norm([0, 285]), norm([960, 270])])).toBeNull();
  });
  it("where the only white beside a long line is a short board, a fifth of its length", () => {
    const f = grass(W, H); block(f, 380, 296, 580, 299);
    expect(snapLine(markingMap(f), [norm([0, 290]), norm([960, 290])])).toBeNull();
  });
  it("where the marking is further off than the band beside the line", () => {
    const f = grass(W, H); line(f, [0, 300], [960, 300], 3);
    expect(snapLine(markingMap(f), [norm([0, 400]), norm([960, 400])])).toBeNull();
  });
  it("where the line is not in the picture", () => {
    const f = grass(W, H); line(f, [0, 300], [960, 300], 3);
    expect(snapLine(markingMap(f), [norm([0, 700]), norm([960, 700])])).toBeNull();
  });
});
