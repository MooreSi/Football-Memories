import { describe, expect, it } from "vitest";
import { coloursOf, plainBackground } from "./reelStinger";

/* Spec 2100: the broadcast stinger's artwork. Synthetic pixels only. */
type Rgba = [number, number, number, number];
const YELLOW: Rgba = [245, 220, 20, 255], NAVY: Rgba = [20, 30, 110, 255], RED: Rgba = [200, 20, 30, 255], WHITE: Rgba = [255, 255, 255, 255], CLEAR: Rgba = [200, 20, 30, 0];
const pixels = (...parts: [Rgba, number][]) => parts.flatMap(([c, n]) => Array.from({ length: n }, () => c).flat());
const hue = (hsl: string) => Number(/hsl\((\d+)/.exec(hsl)![1]);
const light = (hsl: string) => Number(/(\d+)%\)/.exec(hsl)![1]);

describe("the plate's colours", () => {
  it("takes the crest's strongest colour, and another as the accent", () => {
    const c = coloursOf(pixels([RED, 80], [NAVY, 30]));
    expect(hue(c.main) > 340 || hue(c.main) < 20).toBe(true);
    expect(hue(c.accent)).toBeGreaterThan(210); expect(hue(c.accent)).toBeLessThan(250);
  });
  it("puts the white words on the darker colour of a yellow and navy crest", () => {
    const c = coloursOf(pixels([YELLOW, 80], [NAVY, 30]));
    expect(hue(c.main)).toBeGreaterThan(210);
    expect(hue(c.accent)).toBeLessThan(70);
  });
  it("darkens a crest that is only yellow", () => { expect(light(coloursOf(pixels([YELLOW, 80])).main)).toBeLessThan(40); });
  it("is the app's navy for black and white, for nothing, and for what cannot be seen", () => {
    const none = coloursOf([]);
    expect(none.main).toBe("#1d4ed8");
    expect(coloursOf(pixels([WHITE, 50], [[0, 0, 0, 255], 50]))).toEqual(none);
    expect(coloursOf(pixels([CLEAR, 100]))).toEqual(none);
  });
});

describe("a crest saved on a plain square", () => {
  const square = (corner: Rgba, mark?: Rgba) => { const px: number[] = [];
    for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) px.push(...(x >= 10 && x < 30 && y >= 5 && y < 35 ? RED : mark && x > 37 && y > 37 ? mark : corner));
    return px; };
  it("finds the crest within it", () => { expect(plainBackground(square(WHITE), 40, 40)).toEqual({ x: 10, y: 5, w: 20, h: 30, colour: "rgb(255,255,255)" }); });
  it("looks past a watermark in one corner", () => { expect(plainBackground(square(WHITE, NAVY), 40, 40)).toMatchObject({ x: 10, y: 5, w: 20, h: 30 }); });
  it("leaves a crest that is cut out already", () => { expect(plainBackground(square(CLEAR), 40, 40)).toBeNull(); });
});
