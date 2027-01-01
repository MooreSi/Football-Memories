import { expect, it } from "vitest";
import { ownFrom } from "../lib/namedPlayer";
import { savedNumbers, type Wanted } from "./playerNumbers";

// Spec 1890: what the server keeps must be what the page counts (the same match as NamedInMatches.test.tsx). Synthetic data only.
const JOB = "a".repeat(32), RUN = "d".repeat(32);
const record = { id: "e".repeat(32), title: "261108 RJ vs Northgate CB", label: "Trial", veo_match_id: "veo-a", created_at: "2026-12-13T22:00:00Z",
  windows: [{ job_id: JOB, offset_s: 600, duration_s: 200, own_kit_index: 0 as const }], kit_runs: [], mine: false, match: { halves: [[0, 1500]], duration_s: 1500, team: "RJ", team_data: { stats: {}, events: [] } } };
const pass = (id: string, t: number, from: number, to: number) => ({ id, type: "pass", team: "own", time_s: t, end_s: t + 1, track_id: from, to_track_id: to, evidence: "" });
const version = { source_sha256: "f".repeat(64), review_revision: 1, tags: [pass("p1", 20, 12, 13), pass("p2", 50, 12, 13), pass("p3", 80, 12, 19), { ...pass("p4", 90, 19, 12), team: "opponent" }] };
const person = (id: number, x: number, follow: number) => ({ id, kind: "person", samples: Array.from({ length: 601 }, (_, i) => [i / 3, x, 20, 1, 1, 1, 0, 117, 148, 169, follow]) });
const piece = (id: number, track: number, shirt: number, x: number) => ({ id, w: 0, track, from_s: 0, to_s: 200, a: [x, 20], b: [x, 20], keeper: false, votes: { [shirt]: 18 }, reads: Array.from({ length: 20 }, (_, i) => [i * 10 + 5, shirt, 1]) });
const FILES: Record<string, unknown> = {
  "/squad": { version: 1, pitch: { length_m: 60, width_m: 40 }, outfield: 2, links: [], windows: [{ job_id: JOB, offset_s: 600, duration_s: 200, read: true }], pieces: [piece(0, 2, 8, 20), piece(1, 3, 4, 40)] },
  "/tracks": { version: 1, sample_fps: 3, fields: ["t", "x_m", "y_m", "view_x", "view_y", "score", "lens", "L", "a", "b", "follow_track"], tracks: [person(2, 20, 12), person(3, 40, 13)] },
  "/analytics": version };
const read = async (path: string) => { if (!(path in FILES)) throw new Error(`no ${path}`); return FILES[path]; };
const wanted = { record, run: RUN, squad: null, squad_tracks: "/squad", parts: [{ job_id: JOB, moments: null, analytics: "/analytics", tracks: "/tracks" }] } as unknown as Wanted;

it("keeps each number's minutes and counts, and no name", async () => {
  const saved = await savedNumbers(wanted, read);
  expect(saved.run).toBe(RUN);
  expect(saved.share).toBeGreaterThan(0.2);
  expect(saved.players["8"].counts).toMatchObject({ passes: 3, received: 0, goals: 0 });
  expect(saved.players["4"].counts).toMatchObject({ passes: 0, received: 2 });
  expect(ownFrom(saved, { "8": "Sam Example" }, "sam example")).toMatchObject({ players: ["8"], counts: { passes: 3 } });
  // Spec 1920: the moments themselves, so that My Player can open them. The third pass went to nobody the app knows.
  expect(saved.players["8"].moments).toEqual([{ k: "passes", t: 620, to: "4" }, { k: "passes", t: 650, to: "4" }, { k: "passes", t: 680 }]);
  expect(JSON.parse(JSON.stringify(saved))).toEqual(saved);
});
it("keeps every number's rating working, from the positions chosen in Player Tags (spec 2580)", async () => {
  const positions = { positions: { "8": [{ from_s: 0, position: "striker" as const }] }, settled: {}, format: 7 };
  const saved = await savedNumbers({ ...wanted, positions }, read);
  expect(saved.ratings.format).toBe(7);
  expect(saved.ratings.players["8"]).toMatchObject({ stretches: [{ from_s: 0, position: "striker" }], chosen: true });
  expect(saved.ratings.players["8"].games[0].game.counts).toMatchObject({ passes: 3 });
  expect(saved.ratings.players["4"].chosen).toBe(false);
  // No positions sent (an older gateway): still rated, from the app's guesses.
  expect((await savedNumbers(wanted, read)).ratings.players["8"].chosen).toBe(false);
  expect(JSON.parse(JSON.stringify(saved))).toEqual(saved);
});
it("fails rather than count a part it cannot read as one where nothing happened", async () => {
  const part = wanted.parts[0];
  await expect(savedNumbers({ ...wanted, parts: [{ ...part, analytics: "/gone" }] }, read)).rejects.toThrow("/gone");
  await expect(savedNumbers({ ...wanted, parts: [{ ...part, tracks: "/gone" }] }, read)).rejects.toThrow("/gone");
  await expect(savedNumbers({ ...wanted, parts: [] }, read)).rejects.toThrow("no files");
});
