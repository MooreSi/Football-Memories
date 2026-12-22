import { describe, expect, it } from "vitest";
import { estimatedSaves, savedChances, type PlayEvent } from "./shotOutcomes";

/* Spec 1450 (owner, 22 December 2026): shots saved, faced and save % for a Veo match, both teams.
 * Veo and the app have no save, so each shot that was not a goal gets the chance it was saved, from
 * how soon the ball went out and what restarted play. Synthetic events. */

const e = (kind: PlayEvent["kind"], side: PlayEvent["side"], time_s: number): PlayEvent => ({ kind, side, time_s });
const chance = (events: PlayEvent[]) => savedChances(events).map(s => s.chance);
/** The match logs the ball going out at all, so a shot with no ball out stayed in play. */
const elsewhere = e("out", "own", 9000);

describe("the chance each shot was saved", () => {
  it("a goal kick straight after is a miss; one long after says less", () => {
    const [quick] = chance([e("shot", "own", 100), e("out", "own", 100.9), e("goal_kick", "opponent", 120)]);
    const [slow] = chance([e("shot", "own", 100), e("out", "own", 107), e("goal_kick", "opponent", 120)]);
    expect(quick).toBeLessThan(0.15);
    expect(slow).toBeGreaterThan(quick * 3);
  });

  it("a ball that stayed in play was mostly saved, more often than one out at once for a corner", () => {
    const [stayed] = chance([e("shot", "own", 100), elsewhere]);
    const [atOnce] = chance([e("shot", "own", 100), e("out", "opponent", 100.5), e("corner", "own", 120)]);
    const [tipped] = chance([e("shot", "own", 100), e("out", "opponent", 101.6), e("corner", "own", 120)]);
    expect(stayed).toBeGreaterThan(0.7);
    expect(atOnce).toBeLessThan(0.35);
    expect(tipped).toBeGreaterThan(atOnce);
    expect(tipped).toBeLessThan(stayed);
  });

  it("only the shooter's corner and the other side's goal kick count as such", () => {
    const [theirCorner] = chance([e("shot", "own", 100), e("out", "own", 100.9), e("corner", "opponent", 120)]);
    expect(theirCorner).toBeGreaterThan(0.15);
  });

  it("leaves out each goal's own shot, and only that one: a save before a rebound goal stands", () => {
    const shots = savedChances([e("shot", "own", 100), e("shot", "own", 104), e("goal", "own", 104.6), elsewhere]);
    expect(shots.map(s => s.time_s)).toEqual([100]);
    expect(savedChances([e("goal", "own", 104.6)])).toEqual([]);
  });

  it("does not take the other side's shot for a goal's own", () => {
    expect(savedChances([e("shot", "opponent", 104), e("goal", "own", 104.6), elsewhere]).map(s => s.side)).toEqual(["opponent"]);
  });
});

describe("each keeper's saves", () => {
  it("are the other side's saved shots, the likeliest up to the number expected", () => {
    const open = Array.from({ length: 10 }, (_, i) => e("shot", "opponent", 100 + i * 100));
    const wide = Array.from({ length: 10 }, (_, i) => [e("shot", "opponent", 2050 + i * 100), e("out", "opponent", 2050.8 + i * 100), e("goal_kick", "own", 2070 + i * 100)]).flat();
    const saves = estimatedSaves([...open, ...wide, elsewhere])!;
    expect(saves.ours.length).toBeGreaterThanOrEqual(8);
    expect(saves.ours.length).toBeLessThanOrEqual(9);
    expect(saves.ours.every(t => t < 1100)).toBe(true);
    expect(saves.ours).toEqual([...saves.ours].sort((a, b) => a - b));
    expect(saves.theirs).toEqual([]);
  });

  it("are not known where no shot was logged", () => {
    expect(estimatedSaves([e("goal", "own", 50), e("corner", "own", 90)])).toBeNull();
    expect(estimatedSaves([])).toBeNull();
  });
});
