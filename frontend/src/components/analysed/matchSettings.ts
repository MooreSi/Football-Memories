import type { Review } from "../videoLab/labTypes";
import type { MatchName } from "../videoLab/matchIdentities";
import type { PitchSize } from "../videoLab/metres";
import type { PanoramaReview } from "../videoLab/panorama";

/* Spec 1290: settings that mean the same in every part of a published match. The pitch's size and
 * the squad names for our shirt numbers are the match's, whichever part you set them in. The
 * whole-pitch outline is drawn on Veo's fixed whole-pitch view, the same picture in every part when
 * Veo's view is the same (Easington: all six parts), so it carries there with each part's own
 * whole-pitch id. Labels, shirt-number corrections and follow-cam marks name a part's own tracks or
 * frames and stay in their part. */

export type SettingKey = "pitch_size" | "match_names" | "outline";
export type MatchSettings = { pitch_size: PitchSize | null; match_names: MatchName[]; outline: PanoramaReview | null; view: string | null };

type View = { width?: unknown; height?: unknown; projection?: unknown; camera_m?: unknown; theta0?: unknown; phi0?: unknown; focal?: unknown };
/** What makes two parts' whole-pitch views the same picture (veo_geometry.json `view`). */
export const viewKey = (view: View | null | undefined): string | null =>
  view ? JSON.stringify([view.width, view.height, view.projection, view.camera_m, view.theta0, view.phi0, view.focal]) : null;

export function settingsOf(review: Review, view: string | null): MatchSettings {
  return { pitch_size: review.pitch_size ?? null, match_names: review.match_names ?? [], outline: review.pitch_panorama ?? null, view };
}

const outlineKey = (o: PanoramaReview | null) => o ? JSON.stringify({ ...o, panorama_id: "" }) : "null";
const value = (s: MatchSettings, key: SettingKey) => key === "outline" ? outlineKey(s.outline) : JSON.stringify(s[key]);

export function changedSettings(before: MatchSettings, after: MatchSettings): SettingKey[] {
  return (["pitch_size", "match_names", "outline"] as const).filter(k => value(before, k) !== value(after, k));
}

/** Another part's review with the settings carried in, or null when nothing would change. The
 *  outline carries only to a part whose whole-pitch view is the same, with that part's own id. */
export function carryInto(target: Review, from: MatchSettings, keys: SettingKey[], targetView: string | null, targetPanoramaId: string | null): Review | null {
  let out = target;
  if (keys.includes("pitch_size")) out = { ...out, pitch_size: from.pitch_size };
  if (keys.includes("match_names")) out = { ...out, match_names: from.match_names };
  if (keys.includes("outline") && from.view && targetView === from.view && targetPanoramaId)
    out = { ...out, pitch_panorama: from.outline ? { ...from.outline, panorama_id: targetPanoramaId } : null };
  const here = settingsOf(target, targetView), there = settingsOf(out, targetView);
  return changedSettings(here, there).length ? out : null;
}
