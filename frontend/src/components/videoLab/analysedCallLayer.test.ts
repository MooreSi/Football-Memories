import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { AnalyticsTag, AnalyticsType } from "./analyticsTags";
import type { Scene } from "./analyticsGraphic";
import { callLayerSvg, rasterAhead } from "./analysedCallLayer";
import type { HudlTag } from "./hudlTags";
import { callSceneAt, indexObservations } from "./LabVideo";
import type { Observation, Team } from "./labTypes";
import { AnalyticsGraphic, type Live } from "./LiveAnalytics";
import type { LiveCall } from "./liveCalls";

/* Spec 1070 (owner request 4 December 2026): the analysed video downloaded from Video Lab carries
 * the call pills, the strap and the analytics graphic, as the player shows them. Synthetic: two of
 * our players in the picture, a pass from one to the other; no footage. */

const call = (label: string, team: Team | null, source: LiveCall["source"] = "app"): LiveCall =>
  ({ source, id: `${source}-${label}`, label, team, type: null, time_s: 0, end_s: 5, also: 0 });
const scene = (over: Partial<Scene> = {}): Scene => ({ opacity: 1, rings: [], arrow: null, chip: null, zone: null, halo: null, strap: null, ...over });
const parse = (svg: string) => new DOMParser().parseFromString(svg, "image/svg+xml");

describe("callLayerSvg", () => {
  it("is nothing on a run with nothing to call", () => {
    expect(callLayerSvg({ calls: null, scene: null, w: 1920, h: 1080 })).toBeNull();
  });

  it("draws the app's pill and the club's under it, top right, at the frame's size", () => {
    const svg = callLayerSvg({ calls: { app: call("Pass", "own"), reference: call("throw", "opponent", "hudl") }, scene: null, w: 1920, h: 1080 })!;
    const doc = parse(svg);
    expect(doc.querySelector("parsererror")).toBeNull();
    const root = doc.documentElement;
    expect([root.getAttribute("width"), root.getAttribute("height")]).toEqual(["1920", "1080"]);
    const pills = [...doc.querySelectorAll("[data-pill]")];
    expect(pills.map(p => p.getAttribute("data-pill"))).toEqual(["App", "Hudl"]);
    expect(pills[0].textContent).toMatch(/APP.*OUR TEAM.*PASS/);
    expect(pills[1].textContent).toMatch(/HUDL.*OPPONENT.*THROW/);
    expect(doc.querySelector("[data-strap]")).toBeNull();
  });

  it("says No call when the app has none, as the player does", () => {
    const doc = parse(callLayerSvg({ calls: { app: null, reference: null }, scene: null, w: 1920, h: 1080 })!);
    expect(doc.querySelector('[data-pill="App"]')!.textContent).toMatch(/NO CALL/);
  });

  it("adds the strap low on the left only with a scene that has one", () => {
    const doc = parse(callLayerSvg({ calls: { app: call("Pass", "own"), reference: null }, scene: scene({ strap: { title: "Pass", detail: "15 m" } }), w: 1920, h: 1080 })!);
    const strap = doc.querySelector("[data-strap]")!;
    expect(strap.textContent).toMatch(/OUR TEAM.*PASS.*15 m/);
    const y = Number(strap.querySelector("polygon")!.getAttribute("points")!.split(/[ ,]/)[1]);
    expect(y).toBeGreaterThan(1080 * 0.6);
  });

  it("escapes what it writes, so a club's code cannot break the picture", () => {
    const doc = parse(callLayerSvg({ calls: { app: null, reference: call("A&B <C>", null, "veo") }, scene: null, w: 1920, h: 1080 })!);
    expect(doc.querySelector("parsererror")).toBeNull();
    expect(doc.querySelector('[data-pill="Veo"]')!.textContent).toContain("A&B <C>".toUpperCase());
  });

  it("carries the player's own analytics graphic, drawn over the whole frame", () => {
    const arrowScene = scene({ arrow: { outline: [[100, 500], [400, 480], [400, 460], [500, 500], [400, 540], [400, 520], [100, 500]], tail: [100, 500], tip: [500, 500], mid: [300, 500] } });
    const graphic = renderToStaticMarkup(createElement(AnalyticsGraphic, { scene: arrowScene, call: call("Pass", "own"), w: 1920, h: 1080, now: 1 }));
    const doc = parse(callLayerSvg({ calls: { app: call("Pass", "own"), reference: null }, scene: arrowScene, w: 1920, h: 1080, graphic })!);
    expect(doc.querySelector("parsererror")).toBeNull();
    expect(doc.querySelector('[data-graphic="arrow"]')).not.toBeNull();
  });
});

// The call and its scene at a moment: the player and the export ask the same function.
const tag = (type: AnalyticsType, team: Team | null, time_s: number, end_s: number, extra: Partial<AnalyticsTag> = {}): AnalyticsTag =>
  ({ id: `analytics-${type}-${time_s}`, type, team, time_s, end_s, track_id: null, evidence: "", ...extra });
const TAGS = [tag("pass", "own", 2, 3, { track_id: 3, to_track_id: 5, metres: 15 })];
const HUDL: HudlTag[] = [{ id: "hudl-1", code: "OUR PASS", label: "pass", type: "pass", team: "own", time_s: 1, end_s: 6, source_time_s: 100 }];
const rows: Observation[] = Array.from({ length: 21 }, (_, i) => i / 2).flatMap(t => [
  { track_id: 3, time_s: t, team_id: null, role: "unknown", image_box: [0.2, 0.5, 0.25, 0.7] },
  { track_id: 5, time_s: t, team_id: null, role: "unknown", image_box: [0.68, 0.42, 0.71, 0.55] },
]);
const index = indexObservations(rows);

describe("callSceneAt", () => {
  const live = (over: Partial<Live> = {}): Live => ({ analytics: TAGS, hudl: HUDL, graphics: true, ...over });

  it("gives the call, the club's tag and, with the graphics on, the scene of the pass", () => {
    const { calls, scene: s } = callSceneAt(live(), { index, w: 1920, h: 1080 }, 2.6);
    expect(calls?.app?.label).toBe("Pass");
    expect(calls?.reference?.source).toBe("hudl");
    expect(s?.arrow).not.toBeNull();
  });

  it("gives the call but no scene with the graphics switched off", () => {
    const { calls, scene: s } = callSceneAt(live({ graphics: false }), { index, w: 1920, h: 1080 }, 2.6);
    expect(calls?.app?.label).toBe("Pass");
    expect(s).toBeNull();
  });
});

describe("rasterAhead", () => {
  /** A raster that finishes only when told to, and counts what it was asked for. */
  function slow() {
    const asked: string[] = [], waiting = new Map<string, () => void>();
    const raster = vi.fn((svg: string) => new Promise<string>(resolve => { asked.push(svg); waiting.set(svg, () => resolve(`img:${svg}`)); }));
    const finish = async () => { for (const [k, done] of [...waiting]) { waiting.delete(k); done(); } await new Promise(r => setTimeout(r, 0)); };
    return { asked, raster, finish };
  }

  it("draws a few frames ahead, so the picture for the next frame is ready when it comes", async () => {
    const s = slow();
    const layer = rasterAhead({ svgAt: t => `t${t.toFixed(2)}`, raster: s.raster, ahead: 2 });
    expect(layer.at(0)).toBeNull(); // nothing drawn yet
    expect(layer.at(0.04)).toBeNull(); // learns the frame step
    await s.finish();
    expect(s.asked).toEqual(expect.arrayContaining(["t0.08", "t0.12"]));
    expect(layer.at(0.08)).toBe("img:t0.08");
  });

  it("draws each distinct picture once (the pills alone look the same for seconds)", async () => {
    const s = slow();
    const layer = rasterAhead({ svgAt: () => "same", raster: s.raster });
    layer.at(0); await s.finish();
    for (const t of [0.04, 0.08, 0.12]) expect(layer.at(t)).toBe("img:same");
    expect(s.raster).toHaveBeenCalledTimes(1);
  });

  it("uses the last picture when the one for this frame is not ready", async () => {
    const s = slow();
    const layer = rasterAhead({ svgAt: t => `t${t.toFixed(2)}`, raster: s.raster, ahead: 1 });
    layer.at(0); await s.finish();
    expect(layer.at(5)).toBe("img:t0.00");
  });

  it("when every frame misses (a busy page), uses the picture nearest the frame, never an old one", async () => {
    // Seen on a real run: a goal kick's strap stayed on for seconds after it ended.
    const s = slow();
    const layer = rasterAhead({ svgAt: t => `t${t.toFixed(2)}`, raster: s.raster, ahead: 0 });
    layer.at(0); await s.finish();
    expect(layer.at(0.04)).toBe("img:t0.00");
    await s.finish();
    expect(layer.at(0.08)).toBe("img:t0.04");
    await s.finish();
    expect(layer.at(3)).toBe("img:t0.08");
  });

  it("draws nothing when there is nothing to call", async () => {
    const s = slow();
    const layer = rasterAhead({ svgAt: () => null, raster: s.raster });
    expect(layer.at(0)).toBeNull();
    await s.finish();
    expect(layer.at(0.04)).toBeNull();
    expect(s.raster).not.toHaveBeenCalled();
  });

  it("keeps only a few pictures (each is a whole frame) and lets go of the rest", async () => {
    const s = slow(); const closed: string[] = [];
    const layer = rasterAhead({ svgAt: t => `t${t.toFixed(2)}`, raster: s.raster, ahead: 1, keep: 3, close: img => closed.push(img) });
    for (let i = 0; i < 8; i++) { layer.at(i * 0.04); await s.finish(); }
    expect(layer.size()).toBeLessThanOrEqual(3);
    expect(closed.length).toBeGreaterThanOrEqual(5);
  });
});
