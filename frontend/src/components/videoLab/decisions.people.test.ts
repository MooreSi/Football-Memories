import { describe, expect, it } from "vitest";
import { labKits, labTimeline, type TeamInputs } from "./decisions";
import type { PeopleDoc } from "./identityLayer";
import type { KitObservation } from "./kits";
import type { Review } from "./labTypes";

/* Spec 930, on the lab's own decision functions: track 7 follows our yellow player for ten seconds
 * and then jumps to the referee in black. You labelled it "our player" while it was on the player. */
const YELLOW = [200, 110, 190], BLUE = [90, 125, 90], BLACK = [20, 128, 128];
const row = (track_id: number, time_s: number, colour_lab: number[], x: number): KitObservation =>
  ({ track_id, time_s, colour_lab, image_box: [x, 0.4, x + 0.03, 0.6], team_id: null, role: "unknown" }) as KitObservation;
const seconds = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const rows: KitObservation[] = [
  ...seconds(0, 9).map(t => row(7, t, YELLOW, 0.1)), ...seconds(10, 19).map(t => row(7, t, BLACK, 0.1)),
  ...seconds(0, 19).map(t => row(4, t, BLUE, 0.4)), ...seconds(0, 19).map(t => row(8, t, BLACK, 0.7)),
];
const q = (v: number[]) => btoa(String.fromCharCode(...v.map(x => (Math.round(x * 127) + 256) % 256)));
const views = (track_id: number, look: number[]) => [0, 1, 2].map(i => ({ time_s: i, track_id, q: q(look) }));
const people: PeopleDoc = {
  version: 1, source_sha256: "s", dims: 3, encoding: "int8/127 base64", identities: [
    { id: 1, pieces: [{ track_id: 7, start_s: 0, end_s: 9 }], views: views(7, [1, 0, 0]) },
    { id: 2, pieces: [{ track_id: 7, start_s: 10, end_s: 19 }], views: views(7, [0, 0, 1]) },
    { id: 3, pieces: [{ track_id: 4, start_s: 0, end_s: 19 }], views: views(4, [0, 1, 0]) },
    { id: 4, pieces: [{ track_id: 8, start_s: 0, end_s: 19 }], views: views(8, [0, 0, 1]) },
  ],
};
const review = {
  revision: 1, source_sha256: "s", events: [], identities: [], reviewed_intervals: [], review_complete: false, group_labels: [], rejected_suggestions: [], pitch_keyframes: [],
  label_moments: [{ track_id: 7, time_s: 3 }],
  track_labels: [{ track_id: 7, team: "own", role: "player" }, { track_id: 4, team: "opponent", role: "player" }, { track_id: 8, team: null, role: "referee" }],
} as Review;
const spectator = { ...review, track_labels: review.track_labels.filter(l => l.track_id !== 4) } as Review;
const beyond = [{ id: 40, samples: [1, 2, 3, 4, 5].map(t => ({ t, follow: 4, x: 30, y: 49 })) }];
const inputs = (doc?: PeopleDoc): TeamInputs => ({ assignments: undefined, dense: undefined, appearance: undefined, review, camera: undefined, automaticBoundaries: [], remembered: [], people: doc });
const timeline = (doc?: PeopleDoc) => labTimeline(inputs(doc), rows, labKits(rows, review, [], "raw", doc), new Set(), "raw");

describe("teams decided on people (spec 930)", () => {
  it("the player keeps your label and the referee the track jumped to is the referee, not our player", () => {
    const t = timeline(people);
    expect(t.at(7, 3)).toMatchObject({ team: "own", role: "player", source: "you" });
    expect(t.at(7, 15)).toMatchObject({ team: null, role: "referee" });
    expect(t.at(4, 5)).toMatchObject({ team: "opponent", role: "player" });
    expect(t.at(8, 5)).toMatchObject({ team: null, role: "referee", source: "you" });
  });
  it("without the people file the referee the track jumped to has no tag at all (what it fixes)", () => {
    expect(timeline(undefined).at(7, 15)).toBeUndefined();
  });
  it("on a whole-pitch run, someone who stays beyond the touchline is sideline with no label at all", () => {
    const run = (pitch?: typeof beyond) => labTimeline({ ...inputs(people), review: spectator, pitch, pitchSize: { length_m: 68, width_m: 46 } }, rows, labKits(rows, spectator, [], "raw", people), new Set(), "raw");
    expect(run(beyond).at(4, 5)).toMatchObject({ team: null, role: "other", source: "model" });
    expect(run(undefined).at(4, 5)?.role).not.toBe("other");
  });
  it("our kit is learned from the player only, not from the black the track went on to follow", () => {
    const own = labKits(rows, review, [], "raw", people).filter(k => k.team === "own" && k.role === "player");
    expect(own.length).toBeGreaterThan(0);
    expect(own.every(k => Math.abs(k.lab[0] - YELLOW[0]) < 30)).toBe(true);
    const before = labKits(rows, review, [], "raw", undefined).filter(k => k.team === "own" && k.role === "player");
    expect(before.some(k => Math.abs(k.lab[0] - BLACK[0]) < 30) || before.every(k => Math.abs(k.lab[0] - YELLOW[0]) < 30)).toBe(true);
  });
});
