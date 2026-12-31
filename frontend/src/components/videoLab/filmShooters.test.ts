import { describe, expect, it } from "vitest";
import { filmOf } from "./filmReads";
import type { SquadTracks } from "./squadNumbers";

/** Spec 2560: who had each shot, as the worker's trained weights wrote it on the match's document. */
const doc = (shooters?: unknown): SquadTracks => ({ version: 1, pitch: { length_m: 40, width_m: 28 }, outfield: 8, windows: [{ job_id: "a", offset_s: 0, duration_s: 600 }], pieces: [], links: [],
  film: [{ w: 0, fields: ["track", "follow", "t", "number"], reads: [], ...(shooters ? { shooters } : {}) }] }) as SquadTracks;
const of = (shooters?: unknown) => filmOf(doc(shooters), "a", new Map([["8", 1]]))?.shooters;

describe("the shooters on a match's document", () => {
  it("are read by the names of their columns, with the bar they were written with", () => {
    expect(of({ fields: ["t", "follow", "number", "chance"], sure: 0.85, rows: [[60, 4, 8, 0.9]] })).toEqual({ sure: 0.85, rows: [{ t: 60, follow: 4, number: "8", chance: 0.9 }] });
    expect(of({ fields: ["chance", "number", "t", "follow"], sure: 0.85, rows: [[0.9, 8, 60, 4]] })?.rows).toEqual([{ t: 60, follow: 4, number: "8", chance: 0.9 }]);
  });
  it("are absent on a run made before them, or written some other way", () => {
    expect(of()).toBeUndefined();
    expect(of({ fields: ["t", "follow", "number"], sure: 0.85, rows: [[60, 4, 8]] })).toBeUndefined();
    expect(of({ fields: ["t", "follow", "number", "chance"], rows: [[60, 4, 8, 0.9]] })).toBeUndefined();
  });
});
