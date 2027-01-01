import { describe, expect, it } from "vitest";
import { libraryVersion, matchKits, type LibraryVersion } from "./libraryVersion";
import { kitTimeline, learnKits, publishedSeed, rememberKits, windowKits, type KitPrototype, type SavedModel } from "../videoLab/kits";
import type { AnalyticsTag } from "../videoLab/analyticsTags";

/* App spec 1280 (revision 2): what a published window keeps for the library, and the kits a
 * published window starts from. */

const tag = (over: Partial<AnalyticsTag>): AnalyticsTag => ({ id: "x", type: "pass", team: "own", time_s: 1, end_s: 2, track_id: 4, evidence: "near the ball", ...over });

describe("a window's library version (libraryVersion)", () => {
  it("keeps the moments and turns possession spells into each team's seconds on the ball", () => {
    const v = libraryVersion([
      tag({ id: "p1", type: "possession", team: "own", time_s: 0, end_s: 30 }),
      tag({ id: "p2", type: "possession", team: "opponent", time_s: 30, end_s: 40 }),
      tag({ id: "c1", type: "corner", team: "opponent", time_s: 12.34567, end_s: 12.34567 }),
    ], "a".repeat(64), 7);
    expect(v.tags.map(t => [t.id, t.type, t.team, t.time_s])).toEqual([["c1", "corner", "opponent", 12.346]]);
    expect(v.possession).toEqual({ own: 30, opponent: 10 });
    expect(v).toMatchObject({ source_sha256: "a".repeat(64), review_revision: 7 });
  });

  it("fits what the server accepts: ids of safe characters, short evidence, distances in range", () => {
    const v = libraryVersion([tag({ id: "pass/7 at 3s", evidence: "e".repeat(400), metres: 900, end_s: 0.5, time_s: 1 })], "b".repeat(64), 0);
    const t = v.tags[0];
    expect(t.id).toMatch(/^[A-Za-z0-9_.:-]{1,96}$/);
    expect(t.evidence.length).toBe(300);
    expect(t.metres).toBe(500);
    expect(t.end_s).toBe(1);
    expect(v.possession).toBeUndefined();
  });

  it("spec 2610: keeps how a ball was won and whose touch it came from", () => {
    const v = libraryVersion([tag({ id: "w", type: "ball_won", how: "interception", from_track_id: 9 })], "d".repeat(64), 0);
    expect(v.tags[0]).toMatchObject({ how: "interception", from_track_id: 9 });
  });

  it("leaves out a moment placed before the run starts (a rule that looks back from the first seconds)", () => {
    const v = libraryVersion([tag({ id: "early", type: "shot", time_s: -0.367, end_s: -0.367 }), tag({ id: "ok", time_s: 0, end_s: 0 })], "c".repeat(64), 0);
    expect(v.tags.map(t => t.id)).toEqual(["ok"]);
  });
});

describe("the kits a published window starts from (windowKits)", () => {
  const reading = (a: number, b: number, l = 150) => ({ track_id: 1, time_s: 0, team_id: null, role: "unknown", colour_lab: [l, a, b] });
  const yellow = [139.7, 177.1], red = [188.7, 149.2];
  const rows = [...Array(6)].flatMap(() => [reading(140, 177), reading(189, 149), reading(128, 128)]);

  it("makes our kit the one the record says, from the players' own readings", () => {
    const kits = windowKits(rows, [yellow, red], 1);
    expect(kits.map(k => [k.team, k.role, k.lab.slice(1)])).toEqual([["opponent", "player", [140, 177]], ["own", "player", [189, 149]]]);
    expect(windowKits(rows, [yellow, red], 0).map(k => k.team)).toEqual(["own", "opponent"]);
  });

  it("gives nothing when the record does not know our kit or the run has no kit colours", () => {
    expect(windowKits(rows, [yellow, red], null)).toEqual([]);
    expect(windowKits(rows, null, 0)).toEqual([]);
    expect(windowKits([reading(189, 149)], [yellow, red], 0)).toEqual([]);
  });
});

describe("kits taught in another part of the same match (publishedSeed)", () => {
  // Easington, 14 Dec 2026: the owner labelled both keepers and the referee in part 6; parts 1 to 5
  // (and the library playing them) must know those kits too, while each part keeps its own team kits.
  const title = "261207 Racing Club Warwick vs. Easington sports";
  const view = (kit: number[]) => ({ kit });
  const part6: SavedModel = { title, examples: [
    { team: "own", role: "goalkeeper", views: [view([90, 126, 120]), view([84, 127, 119]), view([88, 126, 121])] },
    { team: null, role: "referee", views: [view([70, 130, 118]), view([75, 130, 117]), view([72, 131, 118])] },
    { team: "opponent", role: "goalkeeper", views: [view([160, 115, 92]), view([158, 116, 90]), view([161, 114, 93])] },
    { team: "own", role: "player", views: [view([150, 140, 177]), view([151, 139, 176]), view([149, 141, 178])] },
  ] };
  const reading = (a: number, b: number, l = 150) => ({ track_id: 1, time_s: 0, team_id: null, role: "unknown", colour_lab: [l, a, b] });
  const rows = [...Array(6)].flatMap(() => [reading(140, 177), reading(189, 149)]);
  const ownWindow = windowKits(rows, [[139.7, 177.1], [188.7, 149.2]], 1);

  it("brings the referee and both keepers taught in another part into this part", () => {
    const seed = publishedSeed(ownWindow, rememberKits([part6], title));
    const kits = learnKits([], [], seed).map(k => `${k.team}|${k.role}`).sort();
    expect(kits).toEqual(["null|referee", "opponent|goalkeeper", "opponent|player", "own|goalkeeper", "own|player"]);
  });

  it("keeps this part's own team kits over a team kit remembered from another part", () => {
    const seed = publishedSeed(ownWindow, rememberKits([part6], title));
    const own = seed.filter(k => k.team === "own" && k.role === "player");
    expect(own).toHaveLength(1);
    expect(own[0].lab.slice(1)).toEqual([189, 149]);
  });

  it("drops a kit from elsewhere that sits on a team kit this part reads, so that team's shirts still decide (Leamington, 15 Dec 2026)", () => {
    // Our keeper's dark kit remembered from Cropredy (Lab 68,135,103.5) lay 5.9 from Leamington's navy
    // in part 5 (45,135,102): navy readings were never clearly nearer one of them, so they decided
    // nothing and almost every person fell to our team (possession 98/2).
    const navy = [...Array(6)].flatMap(() => [reading(148, 169, 116), reading(135, 102, 45)]);
    const window5 = windowKits(navy, [[147.7, 168.3], [133.1, 102.5]], 0);
    const keeper: KitPrototype = { team: "own", role: "goalkeeper", lab: [68, 135, 103.5], examples: 8 };
    const referee: KitPrototype = { team: null, role: "referee", lab: [40, 128, 129], examples: 40 };
    const seed = publishedSeed(window5, [], [keeper, referee]);
    const timeline = kitTimeline([{ track_id: 9, time_s: 0, team_id: null, role: "unknown", colour_lab: [47, 135, 101] }], learnKits([], [], seed), [], new Map());
    expect(timeline.at(9, 0)?.team).toBe("opponent");
    expect(seed.map(k => `${k.team}|${k.role}`)).toEqual(["own|player", "opponent|player", "null|referee"]);
  });

  it("keeps a kit from elsewhere that this part's team kits leave room for (Easington referee, 18.9 from a team kit)", () => {
    const window2 = windowKits([...Array(6)].flatMap(() => [reading(161, 152, 164), reading(123, 157, 162)]), [[161, 152], [123, 157]], 1);
    const referee: KitPrototype = { team: null, role: "referee", lab: [150, 145, 140], examples: 40 };
    expect(publishedSeed(window2, [referee]).map(k => k.role)).toContain("referee");
  });

  // Stratford, 22 Dec 2026: Warwick's white shirts, labelled in the sun and in the shade in part 1, read
  // dark blue in the shade; part 2 knew only that shade and gave everyone in the sun no team.
  const sun: KitPrototype = { team: "own", role: "player", lab: [246, 130, 127], examples: 417, spread: [4.4, 1.5, 1.5] };
  const shade: KitPrototype = { team: "own", role: "player", lab: [92, 139, 101], examples: 466, spread: [25, 3, 5] };
  const inShade = windowKits([...Array(6)].flatMap(() => [reading(144, 97, 100), reading(148, 154, 179)]), [[144, 97], [148, 154]], 0);
  const at = (lab: number[], kits: KitPrototype[]) => kitTimeline([{ track_id: 9, time_s: 0, team_id: null, role: "unknown", colour_lab: lab }], kits, [], new Map()).at(9, 0)?.team;

  it("brings a team's other shade, labelled in another part, so white shirts in the sun are known", () => {
    const seed = publishedSeed(inShade, [shade, sun]);
    expect(seed.filter(k => k.team === "own").map(k => k.lab[0])).toEqual([100, 246]); // the shade it has already is not added twice
    expect([at([246, 130, 127], seed), at([100, 144, 97], seed), at([180, 148, 154], seed)]).toEqual(["own", "own", "opponent"]);
    expect(at([246, 130, 127], publishedSeed(inShade, []))).toBeUndefined();
  });

  it("does not bring a shade that lies near the other team's kit, nor one remembered from another match", () => {
    const near: KitPrototype = { ...sun, lab: [150, 146, 146] };
    expect(publishedSeed(inShade, [near])).toHaveLength(2);
    expect(publishedSeed(inShade, [], [sun])).toHaveLength(2);
  });

  it("still never decides by a pale shade of a coloured kit: the sun washes every colour out the same way", () => {
    const yellow: KitPrototype = { team: "own", role: "player", lab: [180, 128, 180], examples: 300, spread: [20, 3, 5] };
    const orange: KitPrototype = { team: "opponent", role: "player", lab: [179, 148, 154], examples: 300, spread: [26, 4, 6] };
    expect(at([246, 130, 127], [yellow, sun, orange])).toBeUndefined();
  });

  it("uses the remembered kits when the part has no kits of its own", () => {
    expect(publishedSeed([], rememberKits([part6], title)).map(k => k.role).sort()).toEqual(["goalkeeper", "goalkeeper", "player", "referee"]);
  });
});

describe("kits a part of the match taught, shared with its other parts (libraryVersion kits, matchKits)", () => {
  const referee: KitPrototype = { team: null, role: "referee", lab: [53.2, 132, 113], examples: 76 };
  const keeper: KitPrototype = { team: "own", role: "goalkeeper", lab: [136, 126, 123], examples: 145, spread: [9, 2, 3] };
  const version = (job: string, kits?: KitPrototype[]): LibraryVersion => ({ source_sha256: "a".repeat(64), review_revision: 1, tags: [], job_id: job, ...(kits ? { kits } : {}) });

  it("saves the kits this part's labels taught, with a referee's empty team kept", () => {
    const v = libraryVersion([], "a".repeat(64), 3, [referee, keeper]);
    expect(v.kits).toEqual([{ team: null, role: "referee", lab: [53.2, 132, 113], examples: 76 }, { team: "own", role: "goalkeeper", lab: [136, 126, 123], examples: 145, spread: [9, 2, 3] }]);
    expect(libraryVersion([], "a".repeat(64), 3).kits).toBeUndefined();
  });

  it("gives a part the kits taught in the other parts, not its own", () => {
    const kits = matchKits([version("p1"), version("p6", [referee, keeper]), null], "p1");
    expect(kits.map(k => `${k.team}|${k.role}`)).toEqual(["null|referee", "own|goalkeeper"]);
    expect(matchKits([version("p6", [referee])], "p6")).toEqual([]);
  });

  it("takes each kit from the part that saw it most, with both of its shades", () => {
    const shade: KitPrototype = { team: null, role: "referee", lab: [119, 112, 146], examples: 70 };
    const few: KitPrototype = { team: null, role: "referee", lab: [80, 128, 128], examples: 10 };
    const kits = matchKits([version("p2", [few]), version("p6", [referee, shade])], "p1");
    expect(kits.map(k => k.lab)).toEqual([referee.lab, shade.lab]);
  });

  it("puts kits taught in the match before kits remembered from a run's learned model", () => {
    const remembered: KitPrototype = { team: null, role: "referee", lab: [72, 130, 118], examples: 4 };
    const opp: KitPrototype = { team: "opponent", role: "goalkeeper", lab: [161, 116, 104], examples: 6 };
    const seed = publishedSeed([], [referee], [remembered, opp]);
    expect(seed.map(k => [k.role, k.lab[0]])).toEqual([["referee", 53.2], ["goalkeeper", 161]]);
  });
});
