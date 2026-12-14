import { describe, expect, it } from "vitest";
import { carryInto, changedSettings, settingsOf, viewKey } from "./matchSettings";
import type { Review } from "../videoLab/labTypes";
import type { PanoramaReview } from "../videoLab/panorama";

/* Spec 1290: settings that mean the same in every part of a match (the pitch's size, the squad names
 * for our shirt numbers, the whole-pitch outline when Veo's view is the same) carry from the part
 * where you change them to every other part's own review. */

const review = (over: Partial<Review> = {}): Review => ({ revision: 4, source_sha256: "s".repeat(64), events: [], identities: [], reviewed_intervals: [], review_complete: false,
  track_labels: [{ track_id: 7, team: "own", role: "player" }], group_labels: [], rejected_suggestions: [], pitch_keyframes: [], ...over });
// The Easington view (veo_geometry.json `view`), the same in all six parts.
const VIEW = { width: 4096, height: 1072, projection: "equirectangular", camera_m: [2.36, -4.6398, -26.2941], theta0: -1.56380633, phi0: 0.03267419, focal: 1310.024022, pitch_lines: [] };
const outline = (id: string): PanoramaReview => ({ panorama_id: id, points: [[0.1, 0.6], [0.9, 0.6], [0.8, 0.3], [0.2, 0.3]], halfway: [[0.5, 0.6], [0.5, 0.3]], accepted: true });
const A = "a".repeat(64), B = "b".repeat(64);

describe("what changed in a part (changedSettings)", () => {
  it("names the pitch size, names and outline when they change, and nothing else", () => {
    const before = settingsOf(review(), viewKey(VIEW));
    expect(changedSettings(before, settingsOf(review({ track_labels: [] }), viewKey(VIEW)))).toEqual([]);
    expect(changedSettings(before, settingsOf(review({ pitch_size: { length_m: 60, width_m: 40 } }), viewKey(VIEW)))).toEqual(["pitch_size"]);
    expect(changedSettings(before, settingsOf(review({ match_names: [{ number: 9, player_id: 9 }], pitch_panorama: outline(A) }), viewKey(VIEW)))).toEqual(["match_names", "outline"]);
  });
});

describe("carrying settings into another part's review (carryInto)", () => {
  const from = settingsOf(review({ pitch_size: { length_m: 60, width_m: 40 }, match_names: [{ number: 9, player_id: 9 }], pitch_panorama: outline(A) }), viewKey(VIEW));

  it("copies the pitch size and names and keeps that part's own labels", () => {
    const out = carryInto(review({ revision: 2 }), from, ["pitch_size", "match_names"], null, null);
    expect(out).toMatchObject({ revision: 2, pitch_size: { length_m: 60, width_m: 40 }, match_names: [{ number: 9, player_id: 9 }], track_labels: [{ track_id: 7 }] });
  });

  it("gives the outline the other part's own whole-pitch id when its view is the same", () => {
    expect(carryInto(review(), from, ["outline"], viewKey(VIEW), B)?.pitch_panorama).toEqual({ ...outline(A), panorama_id: B });
  });

  it("leaves the outline alone where Veo's view differs or the part has no whole-pitch view", () => {
    expect(carryInto(review(), from, ["outline"], viewKey({ ...VIEW, theta0: -1.2 }), B)).toBeNull();
    expect(carryInto(review(), from, ["outline"], null, null)).toBeNull();
  });

  it("carries a cleared outline, and returns null when nothing would change", () => {
    const cleared = settingsOf(review({ pitch_panorama: null }), viewKey(VIEW));
    expect(carryInto(review({ pitch_panorama: outline(B) }), cleared, ["outline"], viewKey(VIEW), B)?.pitch_panorama).toBeNull();
    expect(carryInto(review({ pitch_size: { length_m: 60, width_m: 40 } }), from, ["pitch_size"], null, null)).toBeNull();
  });
});
