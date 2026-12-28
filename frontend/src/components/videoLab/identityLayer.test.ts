import { describe, expect, it } from "vitest";
import { IDENTITY_KEY, exemplarVerdicts, identityIndex, identityLabels, identityTimeline, isPeopleDoc, joinByPitchTracks, rekeyRows, sidelineByPitch, sidelineByStillness, standingByPitch, type PeopleDoc } from "./identityLayer";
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

describe("joinByPitchTracks (whole-pitch runs)", () => {
  // The follow-cam loses our player when it pans away (person 1, then person 5 twenty seconds later);
  // the panorama keeps them as pitch track 40 throughout. Person 3 is someone else on pitch track 41.
  const base = doc([
    person(1, [[7, 0, 10]], RED), person(5, [[12, 30, 40]], RED), person(3, [[4, 0, 40]], BLUE), person(6, [[15, 5, 9]], RED),
  ]);
  const sample = (t: number, follow: number | null) => ({ t, x: 0, y: 0, vx: 0, vy: 0, follow, lab: null });
  const pitch = [
    { id: 40, samples: [...[1, 2, 3, 4, 5, 6].map(t => sample(t, 7)), ...[12, 20].map(t => sample(t, null)), ...[31, 32, 33, 34].map(t => sample(t, 12))] },
    { id: 41, samples: [1, 10, 20, 30].map(t => sample(t, 4)) },
  ];
  it("a person the follow-cam lost and found is one person while the panorama kept them", () => {
    const joined = joinByPitchTracks(base, pitch);
    const index = identityIndex(joined);
    expect(index.key(7, 3)).toBe(index.key(12, 35));
    expect(index.key(4, 3)).not.toBe(index.key(7, 3));
    expect(joined.identities.length).toBe(3);
    const merged = joined.identities.find(p => p.pieces.some(x => x.track_id === 7))!;
    expect(merged.pieces.map(x => x.track_id)).toEqual([7, 12]);
    expect(merged.views.length).toBe(8);
  });
  it("so a label made early in the window is theirs at the end of it", () => {
    const joined = joinByPitchTracks(base, pitch);
    const out = identityLabels(joined, identityIndex(joined), [{ track_id: 7, team: "own", role: "player" }]);
    expect(out.byKey.get(out.index.key(12, 35))).toMatchObject({ team: "own", role: "player" });
  });
  it("two people seen at the same moments are never joined, whatever the links say", () => {
    // Person 6 (track 15, 5-9 s) is on screen while person 1 is; a few stray links to pitch track 40 do not make them one.
    const stray = [{ id: 40, samples: [...[1, 2, 3, 4].map(t => sample(t, 7)), ...[6, 7, 8].map(t => sample(t, 15))] }];
    const index = identityIndex(joinByPitchTracks(base, stray));
    expect(index.key(15, 7)).not.toBe(index.key(7, 3));
  });
  it("a person linked to a pitch track only now and then is left alone", () => {
    const weak = [{ id: 40, samples: [sample(1, 7), sample(31, 12)] }, { id: 42, samples: [31, 32, 33, 34, 35].map(t => sample(t + 1, 12)) }];
    const index = identityIndex(joinByPitchTracks(base, weak));
    expect(index.key(12, 35)).not.toBe(index.key(7, 3));
  });
  it("with no pitch tracks the document is unchanged", () => {
    expect(joinByPitchTracks(base, [])).toBe(base);
  });
});

describe("sidelineByPitch (whole-pitch runs)", () => {
  const size = { length_m: 68, width_m: 46 };
  const at = (t: number, follow: number, x: number, y: number) => ({ t, x, y, follow });
  const base = doc([person(1, [[7, 0, 10]], RED), person(2, [[8, 0, 10]], COAT), person(3, [[9, 0, 10]], BLUE), person(4, [[10, 0, 10]], RED)]);
  const pitch = [
    { id: 40, samples: [1, 2, 3, 4, 5].map(t => at(t, 7, 30, 20)) },                       // a player in midfield
    { id: 41, samples: [1, 2, 3, 4, 5].map(t => at(t, 8, 30, 48.5)) },                     // stands 2.5 m beyond the far touchline
    { id: 42, samples: [at(1, 9, 20, 46.6), at(2, 9, 21, 45), at(3, 9, 22, 44), at(4, 9, 23, 43), at(5, 9, 24, 47.2)] }, // takes a throw-in and plays on
    { id: 43, samples: [1, 2, 3, 4, 5].map(t => at(t, 10, -1.2, 23)) },                    // a keeper on a goal line a metre outside Veo's
  ];
  it("someone who stays beyond a touchline is sideline; players, throw-in takers and keepers are not", () => {
    expect([...sidelineByPitch(base, pitch, size)]).toEqual([IDENTITY_KEY + 2]);
  });
  it("says nothing about a person the panorama barely linked", () => {
    expect(sidelineByPitch(base, [{ id: 41, samples: [at(1, 8, 30, 49), at(2, 8, 30, 49)] }], size).size).toBe(0);
  });
});

describe("standingByPitch (whole-pitch runs, spec 2080)", () => {
  const size = { length_m: 68, width_m: 46 }, one = doc([person(1, [[7, 0, 60]], RED)]);
  /** One whole-pitch track, three samples a second, linked to follow-cam track 7. */
  const track = (seconds: number, place: (t: number) => [number, number], follow: number | null = 7) =>
    ({ id: 40, samples: Array.from({ length: seconds * 3 + 1 }, (_, i) => { const [x, y] = place(i / 3); return { t: i / 3, x, y, follow }; }) });
  const stands = (...pitch: ReturnType<typeof track>[]) => [...standingByPitch(one, pitch, size)];
  const sways = (t: number) => (Math.round(t * 3) % 2) * 0.4;

  it("somebody who stands still by the line is no player, on it or just inside as well as beyond", () => {
    expect(stands(track(20, t => [30 + sways(t), 46.8]))).toEqual([IDENTITY_KEY + 1]);
    expect(stands(track(20, t => [30 + sways(t), 45.8]))).toEqual([IDENTITY_KEY + 1]);
    expect(stands(track(20, t => [30 + sways(t), -0.6]))).toEqual([IDENTITY_KEY + 1]);
  });
  it("a player is: one who stands in midfield, runs down the line, or waits there for a throw-in", () => {
    expect(stands(track(20, t => [30 + sways(t), 40]))).toEqual([]);
    expect(stands(track(20, t => [10 + t * 2, 46.2]))).toEqual([]);
    expect(stands(track(8, t => [30 + sways(t), 46.5]))).toEqual([]);
  });
  it("a substitute who comes on is judged by most of what was seen of him", () => {
    expect(stands(track(60, t => t < 20 ? [30 + sways(t), 46.8] : [30 + (t - 20), 30]))).toEqual([]);
  });
  it("a look or two astray does not end a spell, and time unseen does", () => {
    expect(stands(track(20, t => Math.round(t * 3) === 30 ? [36, 44] : [30 + sways(t), 46.8]))).toEqual([IDENTITY_KEY + 1]);
    const broken = track(20, t => [30 + sways(t), 46.8]); broken.samples = broken.samples.filter(s => s.t < 8 || s.t > 12);
    expect(stands(broken)).toEqual([]);
  });
  it("two people the follow-cam's number passes between are judged apart", () => {
    const two = doc([person(1, [[7, 0, 20]], COAT), person(2, [[7, 20.1, 30]], RED)]);
    expect([...standingByPitch(two, [track(20, t => [30 + sways(t), 46.8]), { ...track(0, () => [0, 0]), samples: Array.from({ length: 27 }, (_, i) => ({ t: 20.5 + i / 3, x: 30 + i, y: 40, follow: 7 })) }], size)]).toEqual([IDENTITY_KEY + 1]);
  });
});

describe("sidelineByStillness (follow-cam runs)", () => {
  const size = { length_m: 73, width_m: 46 };
  const stand = (x: number, y: number, seconds: number) => Array.from({ length: seconds * 3 }, (_, i) => ({ time_s: i / 3, x: x + (i % 2) * 0.4, y }));
  const run = (y: number, seconds: number) => Array.from({ length: seconds * 3 }, (_, i) => ({ time_s: i / 3, x: 10 + i * 1.5, y }));
  it("someone who stands by the far touchline for many seconds is sideline; players are not", () => {
    const paths = new Map([
      [IDENTITY_KEY + 1, stand(30, 47, 20)],   // a parent beyond the far touchline
      [IDENTITY_KEY + 2, stand(30, 23, 20)],   // a keeper-like figure standing in midfield
      [IDENTITY_KEY + 3, run(44, 10)],         // a winger running down the line
      [IDENTITY_KEY + 4, stand(50, 45, 4)],    // a full-back who pauses by the line for four seconds
      [IDENTITY_KEY + 5, stand(12, 1, 30)],    // our player waiting by the near touchline, beside the camera
    ]);
    expect([...sidelineByStillness(paths, size)]).toEqual([IDENTITY_KEY + 1]);
  });
});
