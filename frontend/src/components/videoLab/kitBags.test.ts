import { expect, it } from "vitest";
import { indexObservations, overlayAt } from "./LabVideo";
import type { Assignment, Observation } from "./labTypes";

/* App spec 2160: a pile of kit bags at Studley wore the other side's ring, five times wider than it was tall. */
const row = (track_id: number, wide: number, tall: number): Observation => ({ time_s: 1, track_id, image_box: [0.4, 0.5, 0.4 + wide / 1920, 0.5 + tall / 1080] }) as Observation;
const drawn = (rows: Observation[]) => overlayAt({ w: 1920, h: 1080, index: indexObservations(rows), teams: new Map(rows.map(r => [r.track_id, { team: "opponent", role: "player", source: "kit", confidence: 0.6 } as Assignment])),
  selected: null, showBoxes: true, everyone: true, ball: [], showBall: false }, 1).people.map(p => p.row.track_id);

it("puts no ring on kit bags", () => {
  expect(drawn([row(1, 40, 90), row(2, 200, 40)])).toEqual([1]);
});
it("keeps somebody lying down or diving", () => {
  expect(drawn([row(3, 140, 45)])).toEqual([3]);
});
