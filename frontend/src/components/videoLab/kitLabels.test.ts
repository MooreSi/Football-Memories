import { describe, expect, it } from "vitest";
import { kitTimeline, type KitObservation, type KitPrototype } from "./kits";
import { identityIndex, identityLabels, IDENTITY_KEY, type PeopleDoc } from "./identityLayer";

/* Owner report, 22 December 2026 (261219 Stratford Town, 1:35): a white-shirted player showed as the
 * referee, the referee showed nothing, and labelling either changed nothing. The labels were saved;
 * the shirt colour overruled them. Kits and readings are that run's own. */
const kit = (team: KitPrototype["team"], role: KitPrototype["role"], lab: number[], spread: number[]): KitPrototype => ({ team, role, lab, examples: 300, spread });
const KITS = [
  kit("own", "player", [181, 156, 161], [20, 6, 6]), kit("opponent", "player", [245, 131, 127], [8, 2, 2]),
  kit("own", "goalkeeper", [128, 171, 76], [13.3, 4.1, 3]), kit("opponent", "goalkeeper", [17, 127, 119], [4.4, 1.5, 1.5]),
  kit(null, "referee", [45, 134, 112], [14.8, 1.5, 1.5]),
];
const WHITE_IN_SHADE = [60, 135, 108], WHITE = [240, 131, 127], REFEREE_DARK = [18, 130, 117], REFEREE = [45, 134, 112], ORANGE = [181, 156, 161];
const run = (track_id: number, from: number, to: number, colour_lab: number[]): KitObservation[] => Array.from({ length: Math.round((to - from) * 3) + 1 }, (_, i) =>
  ({ track_id, time_s: from + i / 3, team_id: null, role: "unknown", image_box: [0.4 + track_id / 1000, 0.4, 0.42 + track_id / 1000, 0.5], colour_lab }));

describe("a label you made at a moment", () => {
  it("shows on a white shirt in shade that reads as the referee's kit", () => {
    const rows = [...run(300, 90, 100, WHITE_IN_SHADE), ...run(300, 100.5, 102, WHITE)];
    expect(kitTimeline(rows, KITS, [], new Map()).at(300, 95.3)?.role).not.toBe("player"); // the colour alone does not know
    const at = kitTimeline(rows, KITS, [{ track_id: 300, team: "opponent", role: "player", moments: [95.272] }], new Map()).at;
    expect(at(300, 95.3)).toMatchObject({ team: "opponent", role: "player", source: "you" });
    expect(at(300, 91)).toMatchObject({ team: "opponent", role: "player" });
  });
  it("shows on the referee, whose dark kit reads as the keeper in black", () => {
    const rows = [...run(341, 15, 25, REFEREE), ...run(341, 90, 100, REFEREE_DARK), ...run(361, 90, 100, REFEREE_DARK)];
    const at = kitTimeline(rows, KITS, [{ track_id: 341, team: null, role: "referee", moments: [95.272] }, { track_id: 361, team: "opponent", role: "goalkeeper", moments: [92] }], new Map()).at;
    expect(at(341, 95.3)).toMatchObject({ team: null, role: "referee", source: "you" });
    expect(at(361, 95.3)).toMatchObject({ team: "opponent", role: "goalkeeper" });
  });
  it("still lets go where the tracker later moves onto someone in a kit you did not see when labelling", () => {
    const rows = [...run(300, 90, 100, WHITE), ...run(300, 100.4, 110, ORANGE)];
    const at = kitTimeline(rows, KITS, [{ track_id: 300, team: "opponent", role: "player", moments: [95] }], new Map()).at;
    expect(at(300, 95)).toMatchObject({ team: "opponent", role: "player" });
    expect(at(300, 106)).toMatchObject({ team: "own", role: "player", source: "kit" });
  });
});

it("a person keeps the moments you labelled them at, from every track of theirs", () => {
  const doc: PeopleDoc = { version: 1, source_sha256: "s", dims: 2, encoding: "int8/127 base64", identities: [{ id: 90, views: [], pieces: [{ track_id: 90, start_s: 11, end_s: 18 }, { track_id: 341, start_s: 90, end_s: 190 }] }] };
  const labels = [{ track_id: 90, team: null, role: "referee" as const }, { track_id: 341, team: null, role: "referee" as const }];
  const layer = identityLabels(doc, identityIndex(doc), labels, [{ track_id: 90, time_s: 15.61 }, { track_id: 341, time_s: 95.272 }]);
  expect(layer.byKey.get(IDENTITY_KEY + 90)).toMatchObject({ role: "referee" });
  expect(layer.momentsOf.get(IDENTITY_KEY + 90)).toEqual([15.61, 95.272]);
});
