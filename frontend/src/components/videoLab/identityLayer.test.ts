import { describe, expect, it } from "vitest";
import { IDENTITY_KEY, exemplarVerdicts, identityIndex, identityLabels, identityTimeline, isPeopleDoc, rekeyRows, type PeopleDoc } from "./identityLayer";
import type { Assignment, TrackLabel } from "./labTypes";
import type { TeamTimeline } from "./kits";

/** A look as the worker stores it: a unit vector, int8/127, base64. */
const q = (v: number[]) => {
  const n = Math.hypot(...v);
  return btoa(String.fromCharCode(...v.map(x => (Math.round((x / n) * 127) + 256) % 256)));
};
const RED = [1, 0, 0, 0], BLUE = [0, 1, 0, 0], BLACK = [0, 0, 1, 0], COAT = [0, 0, 0, 1];
const person = (id: number, pieces: [number, number, number][], look: number[], views = 4) => ({
  id, pieces: pieces.map(([track_id, start_s, end_s]) => ({ track_id, start_s, end_s })),
  views: Array.from({ length: views }, (_, i) => ({ time_s: pieces[0][1] + i, track_id: pieces[0][0], q: q(look.map((x, k) => x + (k === i % 4 ? 0.05 : 0))) })),
});
const doc = (identities: PeopleDoc["identities"]): PeopleDoc => ({ version: 1, source_sha256: "s", dims: 4, encoding: "int8/127 base64", identities });

// Track 7 follows a red player for 10 s, then jumps to the referee; track 9 picks the red player up again.
const jump = doc([
  person(1, [[7, 0, 10], [9, 11, 20]], RED),
  person(2, [[7, 10.3, 18]], BLACK),
  person(3, [[4, 0, 20]], BLUE),
  person(4, [[5, 0, 20]], COAT),
  person(5, [[6, 0, 20]], COAT),
  person(6, [[8, 0, 20]], BLACK),
]);

describe("people document", () => {
  it("is recognised, and anything else is not", () => {
    expect(isPeopleDoc(jump)).toBe(true);
    expect(isPeopleDoc({ ...jump, encoding: "float" })).toBe(false);
    expect(isPeopleDoc({ identities: [] })).toBe(false);
    expect(isPeopleDoc(null)).toBe(false);
  });
});

describe("identityIndex", () => {
  const index = identityIndex(jump);
  it("finds the person a track is at a moment, either side of a jump", () => {
    expect(index.key(7, 3)).toBe(IDENTITY_KEY + 1);
    expect(index.key(7, 15)).toBe(IDENTITY_KEY + 2);
    expect(index.key(9, 12)).toBe(IDENTITY_KEY + 1);
  });
  it("between two pieces of a track takes the nearer piece, and leaves unknown tracks as they are", () => {
    expect(index.key(7, 10.1)).toBe(IDENTITY_KEY + 1);
    expect(index.key(7, 10.25)).toBe(IDENTITY_KEY + 2);
    expect(index.key(99, 3)).toBe(99);
  });
  it("names a track by the person it follows longest", () => {
    expect(index.main(7)).toBe(IDENTITY_KEY + 1);
    expect(index.main(99)).toBe(99);
  });
});

describe("identityLabels", () => {
  it("a label made at a moment belongs to the person the track was then", () => {
    const labels: TrackLabel[] = [{ track_id: 7, team: null, role: "referee" }];
    const out = identityLabels(jump, identityIndex(jump), labels, [{ track_id: 7, time_s: 15 }]);
    expect(out.labels).toEqual([{ track_id: IDENTITY_KEY + 2, team: null, role: "referee" }]);
  });
  it("carries a label to every piece of the same person", () => {
    const index = identityIndex(jump);
    const out = identityLabels(jump, index, [{ track_id: 9, team: "own", role: "player" }], [{ track_id: 9, time_s: 12 }]);
    expect(out.labels).toEqual([{ track_id: IDENTITY_KEY + 1, team: "own", role: "player" }]);
    expect(out.index.key(7, 3)).toBe(IDENTITY_KEY + 1);
  });
  it("an older label with no moment on a track that jumps goes to the piece that looks like the others so labelled", () => {
    // Track 7 is mostly the red player; the label says referee, and track 8 (black) is a referee too.
    const labels: TrackLabel[] = [{ track_id: 8, team: null, role: "referee" }, { track_id: 7, team: null, role: "referee" }];
    const out = identityLabels(jump, identityIndex(jump), labels);
    expect(out.labels).toContainEqual({ track_id: IDENTITY_KEY + 2, team: null, role: "referee" });
    expect(out.labels.some(l => l.track_id === IDENTITY_KEY + 1)).toBe(false);
  });
  it("with nothing to compare, an older label on a track that jumps goes to its longest piece", () => {
    const out = identityLabels(jump, identityIndex(jump), [{ track_id: 7, team: "own", role: "player" }]);
    expect(out.labels).toEqual([{ track_id: IDENTITY_KEY + 1, team: "own", role: "player" }]);
  });
  it("two labels that disagree about one person keep to their own tracks", () => {
    const labels: TrackLabel[] = [{ track_id: 7, team: "own", role: "player" }, { track_id: 9, team: "opponent", role: "player" }];
    const out = identityLabels(jump, identityIndex(jump), labels, [{ track_id: 7, time_s: 3 }, { track_id: 9, time_s: 12 }]);
    expect(out.index.key(7, 3)).not.toBe(out.index.key(9, 12));
    expect(out.labels.find(l => l.track_id === out.index.key(7, 3))).toMatchObject({ team: "own" });
    expect(out.labels.find(l => l.track_id === out.index.key(9, 12))).toMatchObject({ team: "opponent" });
    // The referee piece of track 7 is still its own person.
    expect(out.index.key(7, 15)).toBe(IDENTITY_KEY + 2);
  });
});

describe("rekeyRows", () => {
  it("gives each row its person, so one track that jumps becomes two", () => {
    const rows = [{ track_id: 7, time_s: 3 }, { track_id: 7, time_s: 15 }, { track_id: 9, time_s: 12 }, { track_id: 99, time_s: 1 }];
    expect(rekeyRows(rows, identityIndex(jump)).map(r => r.track_id)).toEqual([IDENTITY_KEY + 1, IDENTITY_KEY + 2, IDENTITY_KEY + 1, 99]);
    expect(rows[0].track_id).toBe(7);
  });
});

describe("exemplarVerdicts", () => {
  const labelled = new Map<number, TrackLabel>([
    [IDENTITY_KEY + 4, { track_id: IDENTITY_KEY + 4, team: null, role: "other" }],
    [IDENTITY_KEY + 2, { track_id: IDENTITY_KEY + 2, team: null, role: "referee" }],
    [IDENTITY_KEY + 1, { track_id: IDENTITY_KEY + 1, team: "own", role: "player" }],
  ]);
  it("someone who looks like a labelled sideline person is sideline, and like the referee is the referee", () => {
    const verdicts = exemplarVerdicts(jump, labelled);
    expect(verdicts.get(IDENTITY_KEY + 5)).toMatchObject({ team: null, role: "other", source: "similar" });
    expect(verdicts.get(IDENTITY_KEY + 6)).toMatchObject({ team: null, role: "referee", source: "similar" });
  });
  it("says nothing about someone who looks like nobody labelled, or about the labelled themselves", () => {
    const verdicts = exemplarVerdicts(jump, labelled);
    expect(verdicts.has(IDENTITY_KEY + 3)).toBe(false);
    expect(verdicts.has(IDENTITY_KEY + 4)).toBe(false);
  });
  it("says nothing when two labelled kinds look equally like the person", () => {
    const twin = new Map(labelled).set(IDENTITY_KEY + 5, { track_id: IDENTITY_KEY + 5, team: "opponent", role: "player" });
    const more = doc([...jump.identities, person(7, [[10, 0, 20]], COAT)]);
    expect(exemplarVerdicts(more, twin).has(IDENTITY_KEY + 7)).toBe(false);
  });
});

describe("identityTimeline", () => {
  const blue: Assignment = { team: "opponent", role: "player", source: "kit", confidence: 0.9 };
  const inner: TeamTimeline = { at: (track) => (track === IDENTITY_KEY + 5 || track === IDENTITY_KEY + 1 ? blue : undefined), tracks: new Map([[IDENTITY_KEY + 5, blue], [IDENTITY_KEY + 1, blue]]) };
  const sideline: Assignment = { team: null, role: "other", source: "similar", confidence: 0.8 };
  const index = identityIndex(jump);
  it("a look-alike of the sideline people is not given a team by shirt colour", () => {
    const timeline = identityTimeline(inner, index, new Map([[IDENTITY_KEY + 5, sideline]]), new Set(), jump);
    expect(timeline.at(6, 5)).toEqual(sideline);
    expect(timeline.tracks.get(6)).toEqual(sideline);
  });
  it("a look-alike verdict about a team never overrules the shirt colour", () => {
    const own: Assignment = { team: "own", role: "player", source: "similar", confidence: 0.8 };
    const timeline = identityTimeline(inner, index, new Map([[IDENTITY_KEY + 5, own]]), new Set(), jump);
    expect(timeline.at(6, 5)).toEqual(blue);
  });
  it("answers for a track by the person it is at that moment", () => {
    const timeline = identityTimeline(inner, index, new Map(), new Set(), jump);
    expect(timeline.at(7, 3)).toEqual(blue);
    expect(timeline.at(7, 15)).toBeUndefined();
    expect(timeline.tracks.get(7)).toEqual(blue);
    expect(timeline.tracks.get(9)).toEqual(blue);
  });
  it("never overrules a person you labelled", () => {
    const timeline = identityTimeline(inner, index, new Map([[IDENTITY_KEY + 5, sideline]]), new Set([IDENTITY_KEY + 5]), jump);
    expect(timeline.at(6, 5)).toEqual(blue);
  });
});
