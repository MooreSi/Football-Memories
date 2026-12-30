import { describe, expect, it } from "vitest";
import { withoutDoubles } from "./oneRing";

type Box = [number, number, number, number];
const look = (track_id: number, time_s: number, image_box: Box) => ({ track_id, time_s, team_id: null, role: "unknown", image_box });
/** One person for ten seconds, and what else the tracker saw, as [label, time, box]. */
const WHOLE: Box = [0.4, 0.3, 0.44, 0.5], CUT: Box = [0.4, 0.3, 0.44, 0.43], AWAY: Box = [0.6, 0.3, 0.64, 0.5];
const long = Array.from({ length: 31 }, (_, i) => look(1, i / 3, WHOLE));
const ours = { team: "own", role: "player" }, theirs = { team: "opponent", role: "player" }, keeper = { team: "own", role: "goalkeeper" };
const kept = (extra: ReturnType<typeof look>[], rings: Record<number, { team: string; role: string } | undefined> = {}, numbers: number[] = [1]) => {
  const rows = [...long, ...extra].sort((a, b) => a.time_s - b.time_s);
  const out = withoutDoubles(rows, id => id in rings ? rings[id] : ours, () => new Set(numbers));
  return out.filter(r => r.track_id === 2).length;
};

describe("withoutDoubles (spec 2330)", () => {
  it("drops a second outline of the same player as the tracker starts it", () => {
    expect(kept([look(2, 5, CUT)])).toBe(0);
  });
  it("keeps the new label's looks once it has him alone", () => {
    expect(kept([look(2, 5, CUT), look(2, 16 / 3, AWAY), look(2, 17 / 3, AWAY)])).toBe(2);
  });
  it("never drops the one with the number", () => {
    const rows = [...long, look(2, 5, CUT)];
    expect(withoutDoubles(rows, () => ours, () => new Set([2])).filter(r => r.time_s === 5).map(r => r.track_id)).toEqual([1, 2]);
  });
  it("keeps both when they are two numbers, two sides, or a keeper and a player", () => {
    expect(kept([look(2, 5, CUT)], {}, [1, 2])).toBe(1);
    expect(kept([look(2, 5, CUT)], { 2: theirs })).toBe(1);
    expect(kept([look(2, 5, CUT)], { 2: keeper })).toBe(1);
  });
  it("keeps somebody with no ring as he was", () => {
    expect(kept([look(2, 5, CUT)], { 2: undefined })).toBe(1);
  });
  it("keeps two players standing close: heads apart, or little of one inside the other", () => {
    expect(kept([look(2, 5, [0.4, 0.36, 0.44, 0.5])])).toBe(1);
    expect(kept([look(2, 5, [0.42, 0.3, 0.46, 0.5])])).toBe(1);
    expect(kept([look(2, 5, [0.4, 0.3, 0.42, 0.39])])).toBe(1);
  });
  it("keeps somebody the tracker has followed for longer on both sides", () => {
    const run = Array.from({ length: 10 }, (_, i) => look(2, 3.5 + i / 3, i === 5 ? CUT : AWAY)).map(r => r.image_box === CUT ? { ...r, time_s: 5 } : r);
    expect(kept(run)).toBe(10);
  });
  it("hands back the same list when there is nothing to drop", () => {
    expect(withoutDoubles(long, () => ours, () => new Set())).toBe(long);
  });
});
