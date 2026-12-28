import { describe, expect, it } from "vitest";
import { cleanAnchors, kitTimeline, learnKits, plainlyOurs, rememberKits, kitColour, type KitObservation } from "./kits";
import type { Assignment, TrackLabel } from "./labTypes";

// OpenCV Lab (0-255, a*/b* centred on 128), as the worker writes colour_lab.
const YELLOW = [105, 153, 173], RED = [80, 177, 160], PINK = [116, 192, 130], BLACK = [9, 128, 125], BEIGE = [150, 132, 140];
const row = (track_id: number, time_s: number, colour_lab: number[] | null): KitObservation =>
  ({ track_id, time_s, team_id: null, role: "unknown", image_box: [0.4, 0.4, 0.42, 0.5], colour_lab });
const run = (track_id: number, from: number, to: number, colour: number[]) => {
  const out: KitObservation[] = [];
  for (let t = from; t <= to + 1e-9; t += 1 / 3) out.push(row(track_id, Math.round(t * 1000) / 1000, colour));
  return out;
};
const none = new Map<number, Assignment>();
const labels: TrackLabel[] = [
  { track_id: 1, team: "own", role: "player" }, { track_id: 2, team: "opponent", role: "player" },
  { track_id: 3, team: "opponent", role: "goalkeeper" }, { track_id: 4, team: null, role: "referee" },
];
const labelled = [...run(1, 0, 4, YELLOW), ...run(2, 0, 4, RED), ...run(3, 0, 4, PINK), ...run(4, 0, 4, BLACK)];

describe("cleanAnchors", () => {
  it("drops views of a labelled person that show a different known kit, so they cannot teach the wrong label", () => {
    const kits = learnKits(labelled, labels);
    const tracks = [{ track_id: 1, group: 0, start_s: 0, end_s: 4, thumb: 0, v: [1, 0], views: [{ v: [1, 0], kit: YELLOW }, { v: [0, 1], kit: BLACK }] },
      { track_id: 9, group: 0, start_s: 0, end_s: 4, thumb: 0, v: [0, 1], views: [{ v: [0, 1], kit: BLACK }] }];
    const cleaned = cleanAnchors(tracks, labels, kits);
    expect(cleaned[0].views).toEqual([{ v: [1, 0], kit: YELLOW }]);
    expect(cleaned[1]).toBe(tracks[1]);
  });
  it("leaves only an unlabelled person's dark views to the appearance model; their coloured views are decided by kit", () => {
    const kits = learnKits(labelled, labels);
    const mixed = { track_id: 9, group: 0, start_s: 0, end_s: 4, thumb: 0, v: [0, 1], views: [{ v: [0, 1], kit: BLACK }, { v: [1, 0], kit: RED }] };
    const allColour = { ...mixed, track_id: 8, views: [{ v: [1, 0], kit: RED }] };
    const [a, b] = cleanAnchors([mixed, allColour], labels, kits);
    expect(a.views).toEqual([{ v: [0, 1], kit: BLACK }]);
    expect(b).toBe(allColour);
  });
});

describe("learnKits", () => {
  it("never learns a colourful shade for a dark kit (261109 low sun: grass behind a thin referee read as his kit)", () => {
    const GRASS = [98, 109, 149];
    const ref = [...run(4, 0, 6, BLACK), ...run(4, 6.33, 9, GRASS)];
    const kits = learnKits([...labelled.filter(r => r.track_id !== 4), ...ref], labels);
    expect(kits.filter(k => k.role === "referee").map(k => k.lab)).toEqual([BLACK]);
    const teams = kitTimeline([...labelled, ...run(70, 20, 23, GRASS)], kits, labels, none);
    expect(teams.at(70, 21)?.role).not.toBe("referee");
  });
  it("learns each labelled kit from the shirt seen most, not from shorts or a tracker switch", () => {
    const noisy = [...labelled, ...run(1, 5, 6, BLACK), ...run(2, 5, 6, YELLOW)];
    const kits = learnKits(noisy, labels);
    const own = kits.find(k => k.team === "own" && k.role === "player")!;
    const opponent = kits.find(k => k.team === "opponent" && k.role === "player")!;
    expect(own.lab[1]).toBeCloseTo(YELLOW[1], 0); expect(own.lab[2]).toBeCloseTo(YELLOW[2], 0);
    expect(opponent.lab[1]).toBeCloseTo(RED[1], 0); expect(opponent.lab[2]).toBeCloseTo(RED[2], 0);
  });
  it("learns a kit seen in sun and in shadow as two shades of the same kit", () => {
    const SUN = [190, 150, 175], SHADE = [70, 160, 150];
    const rows = [...run(1, 0, 4, SUN), ...run(1, 4.33, 8, SHADE), ...run(2, 0, 8, [80, 128, 200])];
    const kits = learnKits(rows, [{ track_id: 1, team: "own", role: "player" }, { track_id: 2, team: "opponent", role: "player" }]);
    expect(kits.filter(k => k.team === "own")).toHaveLength(2);
    const teams = kitTimeline([...rows, ...run(9, 20, 22, [72, 161, 151]), ...run(10, 20, 22, [188, 151, 174])], kits, [{ track_id: 1, team: "own", role: "player" }, { track_id: 2, team: "opponent", role: "player" }], none);
    expect(teams.at(9, 21)).toMatchObject({ team: "own", source: "kit" });
    expect(teams.at(10, 21)).toMatchObject({ team: "own", source: "kit" });
    expect(teams.at(1, 6)).toMatchObject({ team: "own", source: "you" });
  });
  it("a passing minority colour on a labelled player is not learned as a second shade", () => {
    const rows = [...run(1, 0, 8, YELLOW), ...run(1, 8.33, 8.7, BLACK)];
    expect(learnKits(rows, [{ track_id: 1, team: "own", role: "player" }])).toHaveLength(1);
  });
  it("learns nothing without your labels or remembered kits", () => {
    expect(learnKits(labelled, [])).toEqual([]);
  });
});

describe("kitTimeline", () => {
  const kits = learnKits(labelled, labels);
  it("puts an unlabelled player in a learned kit on that team for the whole clip", () => {
    const rows = [...labelled, ...run(10, 20, 30, [100, 151, 170]), ...run(11, 20, 30, [84, 179, 158])];
    const teams = kitTimeline(rows, kits, labels, none);
    expect(teams.at(10, 25)).toMatchObject({ team: "own", role: "player", source: "kit" });
    expect(teams.at(11, 21)).toMatchObject({ team: "opponent", role: "player", source: "kit" });
    expect(teams.tracks.get(10)).toMatchObject({ team: "own", source: "kit" });
  });
  it("follows the kit when the tracker swaps your labelled player for someone in the other kit", () => {
    const rows = [...labelled, ...run(20, 10, 14, RED), ...run(20, 14.33, 20, YELLOW)];
    const teams = kitTimeline(rows, kits, [...labels, { track_id: 20, team: "opponent", role: "player" }], none);
    expect(teams.at(20, 11)).toMatchObject({ team: "opponent", source: "you" });
    expect(teams.at(20, 18)).toMatchObject({ team: "own", source: "kit" });
  });
  it("your label wins on a track that never shows your label's kit: you overruled the colour (owner report, Stoke)", () => {
    const rows = [...labelled, ...run(21, 10, 20, RED)];
    const teams = kitTimeline(rows, kits, [...labels, { track_id: 21, team: "own", role: "player" }], none);
    for (const t of [10, 15, 20]) expect(teams.at(21, t)).toMatchObject({ team: "own", source: "you" });
  });
  it("one odd frame does not flip a player", () => {
    const rows = [...labelled, ...run(21, 10, 12, YELLOW), row(21, 12.333, RED), ...run(21, 12.667, 15, YELLOW)];
    const teams = kitTimeline(rows, kits, labels, none);
    expect(teams.at(21, 12.333)).toMatchObject({ team: "own" });
  });
  it("a tracklet's last sample plainly in the other kit is the tracker moving onto someone else (RCW vs CG 0:58)", () => {
    const rows = [...labelled, ...run(22, 10, 12, YELLOW), row(22, 12.333, RED)];
    const teams = kitTimeline(rows, learnKits(labelled, labels), labels, none);
    expect(teams.at(22, 12.333)).toMatchObject({ team: "opponent", source: "kit" });
    expect(teams.at(22, 11.667)).toMatchObject({ team: "own", source: "kit" });
  });
  it("where a swap splits the window evenly, the sample's own colour decides (RCW vs CG 3:34)", () => {
    const rows = [...labelled, row(23, 9, null), row(23, 10, YELLOW), row(23, 10.333, YELLOW), row(23, 10.667, RED), row(23, 11, RED), row(23, 11.5, RED)];
    const teams = kitTimeline(rows, learnKits(labelled, labels), labels, none);
    expect(teams.at(23, 10.333)).toMatchObject({ team: "own" });
    expect(teams.at(23, 11)).toMatchObject({ team: "opponent" });
  });
  it("where two players overlap in one box, the colour seen in it says who is in front (RCW vs CG 3:21)", () => {
    const at = (track_id: number, time_s: number, colour: number[], box: number[]): KitObservation => ({ ...row(track_id, time_s, colour), image_box: box });
    const odd = [...run(25, 10, 12, RED), at(25, 12.333, YELLOW, [0.5, 0.4, 0.53, 0.5]), at(26, 12.333, RED, [0.505, 0.4, 0.535, 0.5]), ...run(25, 12.667, 15, RED)];
    const teams = kitTimeline([...labelled, ...odd], kits, labels, none);
    expect(teams.at(25, 12.333)).toMatchObject({ team: "own" });
    expect(teams.at(25, 11)).toMatchObject({ team: "opponent" });
  });
  it("in an overlap, a colour only a little nearer the other kit still decides (RCW vs CG 3:21, red player and pink keeper)", () => {
    const at = (track_id: number, time_s: number, colour: number[], box: number[]): KitObservation => ({ ...row(track_id, time_s, colour), image_box: box });
    const near = [...run(27, 10, 12, YELLOW), at(27, 12.333, [90, 166, 164], [0.5, 0.4, 0.53, 0.5]), at(28, 12.333, PINK, [0.505, 0.4, 0.535, 0.5]), ...run(27, 12.667, 15, YELLOW)];
    const teams = kitTimeline([...labelled, ...near], kits, labels, none);
    expect(teams.at(27, 12.333)).toMatchObject({ team: "opponent" });
  });
  it("recognises the opposition keeper's pink kit", () => {
    const teams = kitTimeline([...labelled, ...run(22, 10, 12, [118, 190, 131])], kits, labels, none);
    expect(teams.at(22, 11)).toMatchObject({ team: "opponent", role: "goalkeeper", source: "kit" });
  });
  it("dark kits alone never decide a team: an unlabelled person in black keeps the other evidence", () => {
    const fallback = new Map<number, Assignment>([[30, { team: null, role: null, source: "none", confidence: 0 }]]);
    const withKeeper = [...labels, { track_id: 5, team: "own", role: "goalkeeper" } as TrackLabel];
    const keeperKits = learnKits([...labelled, ...run(5, 0, 4, [12, 126, 127])], withKeeper);
    const teams = kitTimeline([...labelled, ...run(30, 10, 12, BLACK)], keeperKits, withKeeper, fallback);
    expect(teams.at(30, 11)).toMatchObject({ team: null, source: "none" });
  });
  it("your label on a referee holds; colours matching no kit leave a person to the other evidence", () => {
    const teams = kitTimeline([...labelled, ...run(31, 10, 12, BEIGE)], kits, labels, none);
    expect(teams.at(4, 2)).toMatchObject({ role: "referee", source: "you" });
    expect(teams.at(31, 11)).toBeUndefined();
  });
  it("your referee label holds through a moment of team colour (a player passing in front)", () => {
    const rows = [...labelled, ...run(60, 10, 14, BLACK), ...run(60, 14.333, 15, YELLOW), ...run(60, 15.333, 25, BLACK)];
    const teams = kitTimeline(rows, kits, [...labels, { track_id: 60, team: null, role: "referee" }], none);
    expect(teams.at(60, 14.667)).toMatchObject({ role: "referee", source: "you" });
  });
  it("your referee label does not follow the tracker onto a player for seconds on end (RCW vs CG 0:31-0:34)", () => {
    const rows = [...labelled, ...run(61, 20, 30.333, BLACK), ...run(61, 31, 33.667, YELLOW)];
    const teams = kitTimeline(rows, kits, [...labels, { track_id: 61, team: null, role: "referee" }], none);
    expect(teams.at(61, 25)).toMatchObject({ role: "referee", source: "you" });
    expect(teams.at(61, 32)).toMatchObject({ team: "own", role: "player", source: "kit" });
  });
  it("a substitute in team kit you marked as not a player stays not a player (RCW vs CG 0:19, by the bags)", () => {
    const withOther = [...labels, { track_id: 70, team: null, role: "other" } as TrackLabel, { track_id: 71, team: null, role: "other" } as TrackLabel];
    const rows = [...labelled, ...run(71, 0, 30, [34, 126, 123]), ...run(70, 40, 50, YELLOW)];
    const teams = kitTimeline(rows, learnKits(rows, withOther), withOther, none);
    expect(teams.at(70, 45)).toMatchObject({ role: "other", source: "you" });
  });
  it("your team label does not follow the tracker onto the referee in black", () => {
    const fallback = new Map<number, Assignment>([[50, { team: null, role: "referee", source: "similar", confidence: 0.7 }]]);
    const rows = [...labelled, ...run(50, 10, 13, RED), ...run(50, 13.33, 20, BLACK)];
    const teams = kitTimeline(rows, kits, [...labels, { track_id: 50, team: "opponent", role: "player" }], fallback);
    expect(teams.at(50, 11)).toMatchObject({ team: "opponent", source: "you" });
    expect(teams.at(50, 18)).toMatchObject({ role: "referee", source: "similar" });
  });
  it("where your label is contradicted and the other evidence is only your label again, the person stays unassigned", () => {
    const fallback = new Map<number, Assignment>([[51, { team: "opponent", role: "player", source: "you", confidence: 1 }]]);
    const rows = [...labelled, ...run(51, 10, 13, RED), ...run(51, 13.33, 20, BLACK)];
    const teams = kitTimeline(rows, kits, [...labels, { track_id: 51, team: "opponent", role: "player" }], fallback);
    expect(teams.at(51, 18)).toBeUndefined();
  });
  it("the stretch after a tracker swap gets the appearance model's own judgement, kept apart from your label", () => {
    const kitsHere = learnKits(labelled, labels);
    const swapped = { track_id: 52, group: 0, start_s: 10, end_s: 20, thumb: 0, v: [1, 0], views: [{ v: [1, 0], kit: RED }, { v: [0, 1], kit: BLACK }] };
    const withSwap = [...labels, { track_id: 52, team: "opponent", role: "player" } as TrackLabel];
    const prepared = cleanAnchors([swapped], withSwap, kitsHere);
    expect(prepared.find(t => t.track_id === -52)?.views).toEqual([{ v: [0, 1], kit: BLACK }]);
    const fallback = new Map<number, Assignment>([[52, { team: "opponent", role: "player", source: "you", confidence: 1 }], [-52, { team: null, role: "referee", source: "similar", confidence: 0.8 }]]);
    const teams = kitTimeline([...labelled, ...run(52, 10, 13, RED), ...run(52, 13.33, 20, BLACK)], kitsHere, withSwap, fallback);
    expect(teams.at(52, 18)).toMatchObject({ role: "referee", source: "similar" });
    expect(teams.tracks.has(-52)).toBe(false);
  });
  it("only one referee and one keeper per team at a moment: your label wins, then the strongest suggestion", () => {
    const ref = (confidence: number): Assignment => ({ team: null, role: "referee", source: "similar", confidence });
    const fallback = new Map<number, Assignment>([[60, ref(0.7)], [61, ref(0.9)], [62, ref(0.8)]]);
    const rows = [...labelled, ...run(60, 10, 11, BLACK), ...run(61, 10, 11, BLACK), ...run(62, 20, 21, BLACK), ...run(4, 20, 21, BLACK)];
    const teams = kitTimeline(rows, kits, labels, fallback);
    expect(teams.at(61, 10.5)).toMatchObject({ role: "referee" });
    expect(teams.at(60, 10.5)).toBeUndefined();
    expect(teams.at(4, 20.5)).toMatchObject({ role: "referee", source: "you" });
    expect(teams.at(62, 20.5)).toBeUndefined();
  });
  it("kits remembered from earlier matches recognise your team before you label anyone here", () => {
    const remembered = learnKits(labelled, labels).filter(k => k.team === "own");
    const kitsNow = learnKits([], [], remembered);
    const teams = kitTimeline(run(40, 0, 3, YELLOW), kitsNow, [], none);
    expect(teams.at(40, 1)).toMatchObject({ team: "own", source: "kit" });
  });
  it("this match's labels replace a remembered kit for the same team (an away kit)", () => {
    const remembered = learnKits(labelled, labels).filter(k => k.team === "own");
    const away = [...run(1, 0, 4, [60, 120, 90]), ...run(2, 0, 4, RED)];
    const kitsNow = learnKits(away, labels.slice(0, 2), remembered);
    const teams = kitTimeline([...away, ...run(41, 5, 7, YELLOW), ...run(42, 5, 7, [62, 121, 92])], kitsNow, labels.slice(0, 2), none);
    expect(teams.at(41, 6)).toBeUndefined();
    expect(teams.at(42, 6)).toMatchObject({ team: "own", source: "kit" });
  });
  it("a remembered kit that sits on a kit your labels teach here gives way, so that kit's shirts still decide (Leamington navy, 15 Dec 2026)", () => {
    // Our keeper's dark kit remembered from Cropredy lay 5.9 from Leamington's navy: with an opponent
    // labelled in navy, other navy shirts were never clearly nearer one of the two and decided nothing.
    const keeper = { team: "own" as const, role: "goalkeeper" as const, lab: [68, 135, 103.5], examples: 8 };
    const referee = { team: null, role: "referee" as const, lab: [9, 128, 125], examples: 40 };
    const navy = run(2, 0, 4, [45, 135, 102]);
    const kitsNow = learnKits(navy, [labels[1]], [keeper, referee]);
    const teams = kitTimeline([...navy, ...run(43, 5, 7, [47, 135, 101])], kitsNow, [labels[1]], none);
    expect(teams.at(43, 6)).toMatchObject({ team: "opponent", source: "kit" });
    expect(kitsNow.map(k => `${k.team}|${k.role}`)).toEqual(["opponent|player", "null|referee"]);
  });
  it("a remembered kit clear of every kit your labels teach here is kept (Easington referee, 18.9 from a team kit)", () => {
    const referee = { team: null, role: "referee" as const, lab: [150, 145, 140], examples: 40 };
    const kitsNow = learnKits(run(2, 0, 4, [161, 152, 164]), [labels[1]], [referee]);
    expect(kitsNow.map(k => k.role)).toEqual(["player", "referee"]);
  });
  // 261108 U11 v Stoke (job 5b0125cf): our kit is dark navy, Stoke red and white stripes. Kits and
  // readings below are the run's own numbers. Track 3 was labelled "Our player" but showed as
  // "Not a player": its dark shirt sat inside the colourful "not a player" kit's range, because a
  // colourful kit weighed lightness down even for a dark, colourless reading.
  const NAVY = [68, 132, 121], OTHER = [78, 140, 109], STOKE = [137, 150, 101];
  const stokeKits = [
    { team: "own" as const, role: "player" as const, lab: NAVY, examples: 111 },
    { team: "opponent" as const, role: "player" as const, lab: STOKE, examples: 47 },
    { team: null, role: "other" as const, lab: OTHER, examples: 54 },
  ];
  it("a dark shirt is never claimed by a colourful kit: your 'Our player' label on a navy player shows (Stoke track 3)", () => {
    const shades = [[62, 132, 119], [36, 134, 116], [43, 135, 116], [18, 133, 118], [21, 134, 116], [17, 133, 118], [26, 134, 116], [50, 132, 116]];
    const rows = shades.flatMap((c, i) => run(3, i * 2, i * 2 + 1.67, c));
    const stokeLabels: TrackLabel[] = [{ track_id: 3, team: "own", role: "player" }];
    const teams = kitTimeline(rows, stokeKits, stokeLabels, none);
    for (const t of [1, 5, 9, 13]) expect(teams.at(3, t)).toMatchObject({ team: "own", role: "player", source: "you" });
  });
  it("a sunlit shirt washed out to almost no colour still matches its colourful kit (modelled on NL sunny)", () => {
    const nlKits = [
      { team: "opponent" as const, role: "player" as const, lab: [105, 134, 109], examples: 147 },
      { team: null, role: "referee" as const, lab: [21, 128, 122], examples: 160 },
      { team: "own" as const, role: "player" as const, lab: [119, 127, 175], examples: 342 },
    ];
    const teams = kitTimeline(run(60, 0, 4, [150, 133, 120]), nlKits, [], none);
    expect(teams.at(60, 2)).toMatchObject({ team: "opponent", source: "kit" });
  });
  it("'Not a player' is said of one person: it never claims others by shirt colour (Stoke track 16 claimed 2221 people)", () => {
    const teams = kitTimeline(run(41, 0, 4, [80, 141, 108]), stokeKits, [], none);
    expect(teams.at(41, 2)?.role).not.toBe("other");
  });
  it("with one team in a dark kit and the other colourful, a dark shirt on the pitch is the dark team (Stoke navy)", () => {
    const kits = [...stokeKits, { team: null, role: "referee" as const, lab: [71, 133, 122], examples: 40 }];
    const onPitch = (r: KitObservation) => r.track_id !== 43;
    const teams = kitTimeline([...run(42, 0, 4, [40, 133, 118]), ...run(43, 0, 4, [40, 133, 118])], kits, [], none, onPitch);
    expect(teams.at(42, 2)).toMatchObject({ team: "own", role: "player", source: "kit" });
    // Off the pitch: a coach or parent in a dark coat stays unassigned.
    expect(teams.at(43, 2)?.team ?? null).toBeNull();
  });
  it("the dark-team rule uses every shade of the dark kit (Stoke track 377 at 2:00: navy in shadow, L 15)", () => {
    const kits = [{ team: "own" as const, role: "player" as const, lab: [66, 130, 123], examples: 300 }, { team: "own" as const, role: "player" as const, lab: [19, 130, 122], examples: 120 },
      ...stokeKits.slice(1), { team: null, role: "referee" as const, lab: [70, 133, 123], examples: 50 }];
    expect(kitTimeline(run(47, 0, 4, [15, 126, 132.5]), kits, [], none, () => true).at(47, 2)).toMatchObject({ team: "own", source: "kit" });
  });
  it("the dark-team rule never overrides the look-alike model's referee, and needs a known pitch", () => {
    const kits = [...stokeKits, { team: null, role: "referee" as const, lab: [71, 133, 122], examples: 40 }];
    const ref = new Map<number, Assignment>([[44, { team: null, role: "referee", source: "similar", confidence: 0.7 }]]);
    const teams = kitTimeline(run(44, 0, 4, [40, 133, 118]), kits, [], ref, () => true);
    expect(teams.at(44, 2)).toMatchObject({ role: "referee", source: "similar" });
    expect(kitTimeline(run(45, 0, 4, [40, 133, 118]), kits, [], none).at(45, 2)?.team ?? null).toBeNull();
  });
  it("the dark-team rule is off when both teams wear colourful kits (a dark shirt is then a referee or a coat)", () => {
    const kits = [{ team: "own" as const, role: "player" as const, lab: [105, 153, 173], examples: 50 }, ...stokeKits.slice(1)];
    expect(kitTimeline(run(46, 0, 4, [40, 133, 118]), kits, [], none, () => true).at(46, 2)?.team ?? null).toBeNull();
  });
  it("an unlabelled navy player is not suggested as 'not a player' by a colourful kit (Stoke)", () => {
    const teams = kitTimeline(run(40, 0, 4, [20, 133, 117]), stokeKits, [], none);
    expect(teams.at(40, 2)?.role).not.toBe("other");
  });
});

describe("rememberKits", () => {
  const views = (kit: number[], n = 4) => Array.from({ length: n }, () => ({ v: [1, 0], kit }));
  const model = (title: string) => ({ title, examples: [
    { track_id: 1, team: "own" as const, role: "player" as const, views: views(YELLOW) },
    { track_id: 2, team: "opponent" as const, role: "player" as const, views: views(RED) },
  ] });
  it("another window of the same match remembers every kit you taught", () => {
    const kits = rememberKits([model("261107 RCW vs Kidderminster CG")], "261107 RCW vs Kidderminster CG");
    expect(kits.map(k => k.team).sort()).toEqual(["opponent", "own"]);
  });
  it("another match of a club in the title remembers only your team's kit", () => {
    const kits = rememberKits([model("261031 Redditch vs RCW")], "261107 RCW vs Kidderminster CG");
    expect(kits).toHaveLength(1);
    expect(kits[0]).toMatchObject({ team: "own", role: "player" });
    expect(kits[0].lab[1]).toBeCloseTo(YELLOW[1], 0);
  });
  it("a club written as its initials in one title and in full in another is the same club", () => {
    const kits = rememberKits([model("261107 RCW vs Kidderminster CG")], "Racing Club Warwick vs Kidderminster RMC · 16 Nov 2026 · 18:00–28:00");
    expect(kits).toHaveLength(1);
    expect(kits[0]).toMatchObject({ team: "own" });
  });
  it("a shared place name alone does not make two different clubs the same", () => {
    expect(rememberKits([model("Kidderminster CG vs Redditch")], "Racing Club Warwick vs Kidderminster RMC")).toEqual([]);
  });
  it("unrelated or untitled runs teach nothing", () => {
    expect(rememberKits([model("Villa vs Stoke"), model("")], "261107 RCW vs Kidderminster CG")).toEqual([]);
    expect(rememberKits([model("RCW vs X")], "")).toEqual([]);
  });
});

describe("kitColour", () => {
  it("turns the worker's Lab colour into a swatch colour", () => {
    expect(kitColour([255, 128, 128])).toBe("#ffffff");
    expect(kitColour([0, 128, 128])).toBe("#000000");
    const [r, g, b] = [1, 3, 5].map(i => parseInt(kitColour(RED).slice(i, i + 2), 16));
    expect(r).toBeGreaterThan(2 * g); expect(r).toBeGreaterThan(2 * b);
  });
});

// 261122 U11 v Wolves (Game 4), job ef10dd16, indoors: our claret kit reads almost colourless in the
// worker's torso colour (L 17, chroma 12) and Wolves' white has no colour at all (L 165). Neither
// could decide by colour, so a team label stayed only on the tracklet you labelled and was lost as
// soon as the camera panned (owner report, 28 Nov 2026). Numbers below are the run's own medians.
describe("colourless kits that your labels show apart (261122 Wolves indoor: claret against white)", () => {
  const CLARET = [17, 139, 124.5], WHITE = [165, 135, 132], OFFICIAL = [6, 128, 126], PURPLE = [73, 142, 113];
  // Readings of one kit vary from frame to frame; a fixed pattern keeps the test repeatable.
  const wobble = (c: number[], i: number, l: number, ab: number) => [c[0] + l * Math.sin(i * 1.7), c[1] + ab * Math.sin(i * 2.3), c[2] + ab * Math.cos(i * 1.1)];
  const varied = (track_id: number, from: number, to: number, c: number[], l: number, ab: number) => run(track_id, from, to, c).map((r, i) => ({ ...r, colour_lab: wobble(c, i, l, ab) }));
  const wolvesLabels: TrackLabel[] = [
    { track_id: 1, team: "own", role: "player" }, { track_id: 2, team: "opponent", role: "player" },
    { track_id: 3, team: null, role: "referee" }, { track_id: 4, team: "opponent", role: "goalkeeper" },
  ];
  const taught = [...varied(1, 0, 8, CLARET, 6, 3), ...varied(2, 0, 8, WHITE, 12, 3), ...varied(3, 0, 8, OFFICIAL, 3, 1), ...varied(4, 0, 8, PURPLE, 8, 4)];
  it("learns how much each kit's colour varies across your labelled players", () => {
    const kits = learnKits(taught, wolvesLabels);
    const own = kits.find(k => k.team === "own")!, white = kits.find(k => k.team === "opponent" && k.role === "player")!;
    expect(own.spread).toHaveLength(3);
    expect(white.spread![0]).toBeGreaterThan(own.spread![0]);
  });
  it("an unlabelled player in either kit takes that team by colour, so a pan that ends the tracklet keeps the team", () => {
    const kits = learnKits(taught, wolvesLabels);
    const later = [...varied(80, 60, 63, [20, 138, 125], 5, 2), ...varied(81, 60, 63, [158, 134, 131], 10, 2)];
    const teams = kitTimeline([...taught, ...later], kits, wolvesLabels, none);
    expect(teams.at(80, 61)).toMatchObject({ team: "own", role: "player", source: "kit" });
    expect(teams.at(81, 61)).toMatchObject({ team: "opponent", role: "player", source: "kit" });
  });
  it("an official in black is never given a team by colour, though our claret is dark too", () => {
    const kits = learnKits(taught, wolvesLabels);
    const teams = kitTimeline([...taught, ...varied(82, 60, 63, [8, 128, 127], 2, 1)], kits, wolvesLabels, none);
    expect(teams.at(82, 61)?.team ?? null).toBeNull();
  });
  it("a colourless kit does not decide where another kit's range reaches the reading (navy team, black referee)", () => {
    const navyLabels: TrackLabel[] = [{ track_id: 1, team: "own", role: "player" }, { track_id: 2, team: "opponent", role: "player" }, { track_id: 3, team: null, role: "referee" }];
    const rows = [...varied(1, 0, 8, [22, 130, 121], 6, 2), ...varied(2, 0, 8, WHITE, 12, 3), ...varied(3, 0, 8, [10, 128, 126], 4, 1)];
    const teams = kitTimeline([...rows, ...run(83, 60, 63, [15, 129, 124])], learnKits(rows, navyLabels), navyLabels, none);
    expect(teams.at(83, 61)?.team ?? null).toBeNull();
  });
  it("a washed-out shade of a colourful kit never decides by colour (261116 RCW v RMC low sun: sunlit yellow and orange both read near white)", () => {
    const sunLabels: TrackLabel[] = [{ track_id: 1, team: "own", role: "player" }, { track_id: 2, team: "opponent", role: "player" }];
    const rows = [...varied(1, 0, 8, [100, 148, 143], 10, 3), ...varied(2, 0, 5, [115, 171, 143], 12, 4), ...varied(2, 5.33, 8, [189, 133, 135], 12, 3)];
    const kits = learnKits(rows, sunLabels);
    expect(kits.filter(k => k.team === "opponent")).toHaveLength(2);
    const teams = kitTimeline([...rows, ...varied(85, 60, 63, [200, 129, 130], 8, 1)], kits, sunLabels, none);
    expect(teams.at(85, 61)?.team ?? null).toBeNull();
  });
  it("someone off the known pitch is not given a colourless kit by colour (261108 Stoke: dark coats along the fence took our navy)", () => {
    const navyLabels: TrackLabel[] = [{ track_id: 1, team: "own", role: "player" }, { track_id: 2, team: "opponent", role: "player" }];
    const rows = [...varied(1, 0, 8, [40, 130, 121], 6, 2), ...varied(2, 0, 8, [200, 150, 128], 12, 3)];
    const later = [...varied(86, 60, 63, [42, 130, 122], 4, 1), ...varied(87, 60, 63, [42, 130, 122], 4, 1)];
    const onPitch = (r: KitObservation) => r.track_id !== 86;
    const teams = kitTimeline([...rows, ...later], learnKits(rows, navyLabels), navyLabels, none, onPitch);
    expect(teams.at(86, 61)?.team ?? null).toBeNull();
    expect(teams.at(87, 61)).toMatchObject({ team: "own", source: "kit" });
  });
  it("a colourless kit decides by colour only once the other team's kit is known as well", () => {
    const ownOnly = wolvesLabels.filter(l => l.team !== "opponent");
    const rows = taught.filter(r => r.track_id !== 2 && r.track_id !== 4);
    const teams = kitTimeline([...rows, ...varied(84, 60, 63, [20, 138, 125], 5, 2)], learnKits(rows, ownOnly), ownOnly, none);
    expect(teams.at(84, 61)?.team ?? null).toBeNull();
  });
});

describe("one referee, on the pitch (f2ab96a2: sideline people in the referee's colour were suggested as referees)", () => {
  // A colourful referee kit, so shirt colour alone matches people on the sideline too.
  const GREEN = [120, 90, 170];
  const refLabels: TrackLabel[] = [labels[0], labels[1], { track_id: 4, team: null, role: "referee" }];
  const refRows = [...run(1, 0, 4, YELLOW), ...run(2, 0, 4, RED), ...run(4, 0, 4, GREEN)];
  const refKits = learnKits(refRows, refLabels);
  const sideline = new Set([20]);
  const onPitch = (o: KitObservation) => !sideline.has(o.track_id);
  it("someone in the referee's colour standing off the pitch is not suggested as the referee; the one on the pitch is", () => {
    const rows = [...refRows, ...run(20, 10, 14, GREEN), ...run(21, 10, 14, GREEN)];
    const teams = kitTimeline(rows, refKits, refLabels, none, onPitch);
    expect(teams.at(21, 12)).toMatchObject({ role: "referee", source: "kit" });
    expect(teams.at(20, 12)?.role).not.toBe("referee");
    expect(teams.tracks.get(20)?.role).not.toBe("referee");
    expect(teams.tracks.get(21)).toMatchObject({ role: "referee", source: "kit" });
  });
  it("an off-pitch referee look-alike stays unassigned even when nobody else is the referee at that moment", () => {
    const rows = [...refRows, ...run(20, 10, 14, GREEN)];
    const teams = kitTimeline(rows, refKits, refLabels, none, onPitch);
    expect(teams.at(20, 12)).toBeUndefined();
    expect(teams.tracks.get(20)).toMatchObject({ role: null, source: "none" });
  });
  it("an appearance-model referee suggestion off the pitch is dropped as well", () => {
    const fallback = new Map<number, Assignment>([[20, { team: null, role: "referee", source: "similar", confidence: 0.8 }]]);
    const teams = kitTimeline([...refRows, ...run(20, 10, 14, BLACK)], refKits, refLabels, fallback, onPitch);
    expect(teams.at(20, 12)).toBeUndefined();
    expect(teams.tracks.get(20)?.role).not.toBe("referee");
  });
  it("your own referee label holds wherever the person stands", () => {
    const teams = kitTimeline(refRows, refKits, refLabels, none, () => false);
    expect(teams.at(4, 2)).toMatchObject({ role: "referee", source: "you" });
    expect(teams.tracks.get(4)).toMatchObject({ role: "referee", source: "you" });
  });
  it("without a known pitch outline nobody is ruled out", () => {
    const rows = [...refRows, ...run(20, 10, 14, GREEN)];
    const teams = kitTimeline(rows, refKits, refLabels, none, () => null);
    expect(teams.at(20, 12)).toMatchObject({ role: "referee", source: "kit" });
  });
  it("team players off the pitch keep their kit match (substitutes warming up are still a team)", () => {
    const rows = [...refRows, ...run(20, 10, 14, YELLOW)];
    const teams = kitTimeline(rows, refKits, refLabels, none, onPitch);
    expect(teams.at(20, 12)).toMatchObject({ team: "own", source: "kit" });
  });
});

describe("plainlyOurs (spec 2080)", () => {
  const kit = (team: "own" | "opponent", lab: number[]) => ({ team, role: "player" as const, lab, examples: 50 });
  const at = (colour: number[], ...kits: ReturnType<typeof kit>[]) => plainlyOurs([row(7, 3, colour)], kits)(7, 3);
  // Readings from the film: our orange, a team-mate of his in the shade, a coach in black, their grey shirt.
  const orange = kit("own", [116, 148, 169]), blue = kit("opponent", [43, 139, 99]);

  it("knows our orange shirt, in the shade too, from a coach's black and the other side's", () => {
    expect([at([102, 142, 160], orange, blue), at([97, 141, 157], orange, blue)]).toEqual([true, true]);
    expect([at([33, 129, 119], orange, blue), at([83, 144, 139], orange, blue), at([43, 139, 99], orange, blue)]).toEqual([false, false, false]);
  });
  it("never says so of a kit of weak colour, which coats and grass come near", () => {
    expect(at([59, 136, 110], kit("own", [59, 136, 110]), kit("own", [246, 130, 127]))).toBe(false); // Stratford's white, in the shade
    expect(at([98, 118, 148], kit("own", [92, 123, 156]))).toBe(false); // grass, against yellow in low sun
  });
  it("speaks only of the moments it saw", () => {
    const plain = plainlyOurs([row(7, 3, orange.lab), row(7, 1, [33, 129, 119])], [orange]);
    expect([plain(7, 3.1), plain(7, 1), plain(7, 6), plain(8, 3)]).toEqual([true, false, false, false]);
  });
});
