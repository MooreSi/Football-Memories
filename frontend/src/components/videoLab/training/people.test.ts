import { describe, expect, it } from "vitest";
import type { AppearanceTrack, Assignment, Review } from "../labTypes";
import { labelPeople, peopleToShow, rangeOf, tally } from "./people";

/* Spec 890: the Training tab's Set up teams list. */
const track = (track_id: number, seconds: number, group = 0): AppearanceTrack => ({ track_id, group, start_s: 10, end_s: 10 + seconds, thumb: track_id, v: [1, 0] });
const verdict = (source: Assignment["source"], team: Assignment["team"] = "own", role: Assignment["role"] = "player"): Assignment => ({ team, role, source, confidence: 1 });
const review = (labels: Review["track_labels"]): Review => ({
  revision: 3, source_sha256: "s", events: [], identities: [], reviewed_intervals: [], review_complete: false,
  track_labels: labels, group_labels: [], rejected_suggestions: [],
});

describe("peopleToShow", () => {
  const tracks = [track(1, 5), track(2, 40), track(3, 40), track(4, 12, 1), track(5, 30), track(6, 8), track(7, 20)];
  const labels = [{ track_id: 5, team: "own" as const, role: "player" as const }];
  const verdicts = new Map<number, Assignment>([
    [1, verdict("similar")], [2, verdict("kit", "opponent")], [3, verdict("none", null, null)], [4, verdict("model")],
    [5, verdict("you")], [6, verdict("group", null, "other")],
  ]);
  const ids = (list: AppearanceTrack[]) => list.map(t => t.track_id);

  it("puts the people on screen longest first, ties by person number", () => {
    expect(ids(peopleToShow(tracks, [], undefined, "all", null))).toEqual([2, 3, 5, 7, 4, 6, 1]);
  });

  it("Needs a label leaves out your labels and people decided by kit or by your group label", () => {
    // 7 has no verdict at all (no rows): it still needs a label.
    expect(ids(peopleToShow(tracks, labels, verdicts, "needs", null))).toEqual([3, 7, 4, 1]);
  });

  it("Not labelled by you keeps people the kit decided", () => {
    expect(ids(peopleToShow(tracks, labels, verdicts, "unlabelled", null))).toEqual([2, 3, 7, 4, 6, 1]);
  });

  it("Your labels shows only the people you labelled", () => {
    expect(ids(peopleToShow(tracks, labels, verdicts, "mine", null))).toEqual([5]);
  });

  it("people on the pitch come first; people off it (spectators, other pitches) after, each longest first", () => {
    // Found on RCW v Leamington: spectators stand still, so their tracks are the longest of all.
    const away = new Set([2, 7]);
    expect(ids(peopleToShow(tracks, [], undefined, "all", null, away))).toEqual([3, 5, 4, 6, 1, 2, 7]);
  });

  it("one look-alike group at a time", () => {
    expect(ids(peopleToShow(tracks, labels, verdicts, "all", 1))).toEqual([4]);
    expect(ids(peopleToShow(tracks, labels, verdicts, "all", 0))).not.toContain(4);
  });
});

describe("rangeOf", () => {
  const shown = [9, 4, 7, 2, 8];
  it("selects everyone shown between the last person clicked and this one, either way", () => {
    expect(rangeOf(shown, 4, 2)).toEqual([4, 7, 2]);
    expect(rangeOf(shown, 8, 7)).toEqual([7, 2, 8]);
  });
  it("only the clicked person when the last one is no longer shown", () => {
    expect(rangeOf(shown, 5, 7)).toEqual([7]);
  });
});

describe("labelPeople", () => {
  const before = review([{ track_id: 1, team: "own", role: "player" }, { track_id: 2, team: "opponent", role: "player" }, { track_id: 9, team: null, role: "other" }]);

  it("gives every selected person the label, replacing theirs and keeping everyone else's", () => {
    const after = labelPeople(before, [2, 3], null, "referee");
    expect(after.track_labels).toEqual([
      { track_id: 1, team: "own", role: "player" }, { track_id: 9, team: null, role: "other" },
      { track_id: 2, team: null, role: "referee" }, { track_id: 3, team: null, role: "referee" },
    ]);
    expect(after.revision).toBe(3);
    expect(before.track_labels).toHaveLength(3);
  });

  it("clearing removes only the selected people's labels", () => {
    expect(labelPeople(before, [1, 4], null, null).track_labels).toEqual([
      { track_id: 2, team: "opponent", role: "player" }, { track_id: 9, team: null, role: "other" },
    ]);
  });
});

describe("tally", () => {
  it("counts your labels by what they say", () => {
    expect(tally([
      { track_id: 1, team: "own", role: "player" }, { track_id: 2, team: "own", role: "goalkeeper" },
      { track_id: 3, team: "opponent", role: "player" }, { track_id: 4, team: null, role: "referee" }, { track_id: 5, team: null, role: "other" },
    ])).toEqual({ own: 2, opponent: 1, referee: 1, other: 1 });
  });
});
