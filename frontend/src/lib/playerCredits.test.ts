import { describe, expect, it } from "vitest";
import type { AppTag } from "./appMatch";
import { creditPlayers, type Who } from "./playerCredits";

/* Spec 1540: who did what. Synthetic tags; track 1 is shirt 4, 2 is shirt 8, 3 is one the app is not sure of. */
const tag = (type: AppTag["type"], over: Partial<AppTag> = {}): AppTag => ({ id: `${type}-${over.time_s ?? 0}`, type, team: "own", time_s: 100, end_s: 101, job_id: "a", run_time_s: 40, evidence: "", track_id: 1, ...over });
const asked: [string, number, number][] = [];
const who: Who = (job, follow, t) => { asked.push([job, follow, t]); return follow === 1 ? { player: "4", sure: true } : follow === 2 ? { player: "8", sure: true } : follow === 3 ? { player: "6", sure: false } : null; };
const line = (tags: AppTag[], player: string) => creditPlayers(tags, who).lines.find(l => l.player === player);

describe("creditPlayers", () => {
  it("gives a pass to the passer when it left and to the receiver when it arrived, in the run's own time", () => {
    asked.length = 0;
    const pass = tag("pass", { to_track_id: 2 });
    expect(line([pass], "4")).toMatchObject({ passes: [pass], received: [] });
    expect(line([pass], "8")).toMatchObject({ passes: [], received: [pass] });
    expect(asked).toContainEqual(["a", 1, 40]);
    expect(asked).toContainEqual(["a", 2, 41]);
  });
  it("counts crosses and balls into the final third", () => {
    expect(line([tag("cross"), tag("attacking_third_entry"), tag("midfield_third_entry")], "4")).toMatchObject({ crosses: [{ type: "cross" }], finalThird: [{ type: "attacking_third_entry" }] });
  });
  it("credits nobody it is not sure of, nobody unseen and nobody of the other side, and says how many it left out", () => {
    const got = creditPlayers([tag("pass", { track_id: 3, to_track_id: 2 }), tag("pass", { track_id: null }), tag("pass", { team: "opponent" }), tag("pass", { to_track_id: 2 })], who);
    expect(got.lines.map(l => l.player)).toEqual(["4", "8"]);
    expect(got.passes).toEqual({ credited: 1, all: 3 });
    expect(got.received).toEqual({ credited: 2, all: 3 });
  });
  it("does not count a pass from a player to himself: his track broke", () => {
    const got = creditPlayers([tag("pass", { to_track_id: 1 })], who);
    expect(got.lines).toEqual([]);
    expect(got.passes).toEqual({ credited: 0, all: 0 });
  });
  it("lists the players by shirt, the goalkeeper first and those with no number last", () => {
    const names: Record<number, string> = { 1: "x1", 2: "11", 3: "4", 4: "gk" };
    const got = creditPlayers([1, 2, 3, 4].map(n => tag("cross", { track_id: n, time_s: n })), (_, n) => ({ player: names[n], sure: true }));
    expect(got.lines.map(l => l.player)).toEqual(["gk", "4", "11", "x1"]);
  });
});
