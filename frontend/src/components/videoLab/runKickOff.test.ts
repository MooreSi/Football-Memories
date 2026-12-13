import { describe, expect, it } from "vitest";
import { runKickOff } from "./runKickOff";

/* Owner rule 13 December 2026: a Lab run's analytics start at the match's kick-off. A run is a
 * window of the match starting `offset` seconds in, so kick-off in the run's own time is the
 * match's kick-off less the offset. Synthetic matches; no footage. */
describe("runKickOff", () => {
  const hudl = { moments: [
    { category: "KICK OFF", time_s: 95, duration_s: 10 },
    { category: "OPPOSITION CHANCE", time_s: 40, duration_s: 25 },
  ] };
  const veo = { halves: [[300, 1500], [1800, 3000]], team_data: { events: [{ type: "KICK OFF", time_s: 301 }] } };

  it("places a Hudl match's kick-off in the run, from its kick-off tag", () => {
    expect(runKickOff({ hudl }, 0)).toBe(95);
    expect(runKickOff({ hudl }, 60)).toBe(35);
  });

  it("places a Veo match's kick-off in the run, from Veo's first half", () => {
    expect(runKickOff({ veo }, 240)).toBe(61);
  });

  it("is in the past for a run that starts after kick-off", () => {
    expect(runKickOff({ veo }, 1200)).toBe(-899);
  });

  it("is unknown without the match or its periods", () => {
    expect(runKickOff({}, 0)).toBeNull();
    expect(runKickOff({ hudl: { moments: [] } }, 0)).toBeNull();
    expect(runKickOff({ veo: { halves: [] } }, 0)).toBeNull();
  });
});
