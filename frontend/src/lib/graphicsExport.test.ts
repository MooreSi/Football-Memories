import { describe, expect, it } from "vitest";
import type { HudlMoment } from "../api/hudl";
import { matchGoals } from "./goals";
import { hudlBroadcastTags } from "./broadcast";
import { graphicsPayload, graphicsPlan, spansOf } from "./graphicsExport";

// Spec 1050 (owner request 4 December 2026): the match downloaded with its graphics burned in.
// The browser draws each distinct graphic once and says when each shows; the helper overlays them.

const hudl: HudlMoment[] = [
  { id: "g1", category: "ASTON VILLA GOAL", time_s: 100, duration_s: 25 }, // ball in at 120
  { id: "c2", category: "OPPOSITION CHANCE", time_s: 600, duration_s: 25 }, // strap from 620
];
const input = (over: Partial<Parameters<typeof graphicsPlan>[0]> = {}) => ({
  duration: 900, ours: "Norton Lindsey", theirs: "Stoke City",
  goals: matchGoals({ source: "hudl", moments: hudl }, "Aston Villa").goals,
  tags: { hudl: hudlBroadcastTags(hudl, "Aston Villa") }, ...over,
});

describe("spansOf", () => {
  it("joins equal neighbours and covers the whole match from 0 without gaps", () => {
    const s = spansOf(10, (t) => (t < 4 ? "a" : "b"), (v) => v);
    expect(s).toEqual([{ from: 0, to: 4, value: "a" }, { from: 4, to: 10, value: "b" }]);
  });
});

describe("graphicsPlan", () => {
  const plan = graphicsPlan(input());
  const [bug, clock, strap] = plan.layers;

  it("has the score bug, its clock and the strap as layers, each covering the match from 0", () => {
    expect(plan.layers).toHaveLength(3);
    for (const layer of plan.layers) {
      expect(layer.spans[0][0]).toBe(0);
      expect(layer.spans.at(-1)![1]).toBe(900);
      layer.spans.slice(1).forEach((s, i) => expect(s[0]).toBe(layer.spans[i][1]));
    }
  });

  it("changes the score when the ball goes in, drawing each score once", () => {
    expect(bug.spans).toHaveLength(2);
    expect(bug.spans[0][1]).toBeCloseTo(120, 0);
    const [before, after] = bug.spans.map((s) => plan.images[s[2]].svg);
    expect(before).toMatch(/>0<.*>0</);
    expect(after).toMatch(/>1<.*>0</);
  });

  it("runs the clock every second, one image per label, all the same size", () => {
    expect(clock.spans.length).toBe(900);
    const sizes = new Set(clock.spans.map((s) => `${plan.images[s[2]].w}x${plan.images[s[2]].h}`));
    expect(sizes.size).toBe(1);
    expect(plan.images[clock.spans[75][2]].svg).toContain(">1:15<");
  });

  it("draws no strap before kick-off but keeps the score bug and its Pre-match clock (owner rule, 13 December 2026)", () => {
    const early: HudlMoment[] = [{ id: "c0", category: "OPPOSITION CHANCE", time_s: 10, duration_s: 25 }, ...hudl];
    const p = graphicsPlan(input({ tags: { hudl: hudlBroadcastTags(early, "Aston Villa") }, halves: [[200, 900]] }));
    const [, clocks, straps] = p.layers;
    expect(clocks.spans[0].slice(0, 2)).toEqual([0, 200]);
    expect(p.images[clocks.spans[0][2]].svg).toContain(">Pre-match<");
    expect(straps.spans.filter((s) => s[0] < 200).every((s) => !p.images[s[2]].svg.includes("<polygon"))).toBe(true);
    expect(straps.spans.some((s) => p.images[s[2]].svg.includes(">CHANCE<") && s[0] >= 600)).toBe(true);
  });

  it("shows a moment's strap only while it is up, and a blank strap otherwise", () => {
    const up = strap.spans.find((s) => plan.images[s[2]].svg.includes(">CHANCE<"))!;
    expect(up[0]).toBeCloseTo(620, 0);
    expect(plan.images[strap.spans[0][2]].svg).not.toContain("<polygon");
  });

  it("adds a drawings layer when there are saved drawings, shown as long as the player shows them", () => {
    const notes = [{ moment_id: "n1", match_id: "a", time_s: 300, text: "Press here", shapes: [] }];
    const withNotes = graphicsPlan(input({ notes }));
    expect(withNotes.layers).toHaveLength(4);
    const shown = withNotes.layers[3].spans.find((s) => withNotes.images[s[2]].svg.includes("Press here"))!;
    expect(shown[0]).toBeCloseTo(299.5, 0);
    expect(shown[1]).toBeCloseTo(308, 0);
    expect(withNotes.images[shown[2]]).toMatchObject({ w: 1920, h: 1080 });
  });
});

describe("graphicsPayload", () => {
  it("draws each image once and passes the spans through", async () => {
    const plan = graphicsPlan(input({ duration: 30 }));
    const drawn: string[] = [];
    const payload = await graphicsPayload(plan, async (svg) => { drawn.push(svg); return `png${drawn.length}`; });
    expect(drawn).toHaveLength(plan.images.length);
    expect(payload.images).toEqual(drawn.map((_, i) => `png${i + 1}`));
    expect(payload.layers).toEqual(plan.layers);
  });
});
