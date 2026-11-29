import type { AppearanceTrack, Assignment, Review, Role, Team, TrackLabel } from "../labTypes";

/**
 * Spec 890: the Training tab's Set up teams list. Every tracked person of a run, so the owner can say
 * who individuals are instead of whole look-alike groups (which mix kits).
 */
export type PeopleFilter = "needs" | "unlabelled" | "mine" | "all";

// Decided without a guess: your own label, a clear kit, or your label for their look-alike group.
const DECIDED: Assignment["source"][] = ["you", "kit", "group"];
const onScreen = (t: AppearanceTrack) => t.end_s - t.start_s;

/**
 * People to show, longest on screen first (they teach the most and are seen the most), people on the
 * pitch before people off it: spectators stand still, so on RCW v Leamington their tracks were the
 * longest of all, and the video already hides them.
 */
export function peopleToShow(tracks: AppearanceTrack[], labels: TrackLabel[], verdicts: Map<number, Assignment> | undefined, filter: PeopleFilter, group: number | null, offPitch?: Set<number>): AppearanceTrack[] {
  const mine = new Set(labels.map(l => l.track_id));
  const keep = (t: AppearanceTrack) => {
    if (group !== null && t.group !== group) return false;
    if (filter === "mine") return mine.has(t.track_id);
    if (mine.has(t.track_id)) return filter === "all";
    if (filter === "needs") return !DECIDED.includes(verdicts?.get(t.track_id)?.source ?? "none");
    return true;
  };
  const away = (t: AppearanceTrack) => offPitch?.has(t.track_id) ? 1 : 0;
  return tracks.filter(keep).sort((a, b) => away(a) - away(b) || onScreen(b) - onScreen(a) || a.track_id - b.track_id);
}

/** Everyone shown from the last person clicked to this one, inclusive; just this one if the last is gone. */
export function rangeOf(shown: number[], from: number, to: number): number[] {
  const a = shown.indexOf(from), b = shown.indexOf(to);
  if (a < 0 || b < 0) return [to];
  return shown.slice(Math.min(a, b), Math.max(a, b) + 1);
}

/** One change for every selected person: the label, or (role null) no label of yours. */
export function labelPeople(review: Review, ids: number[], team: Team | null, role: Role | null): Review {
  const chosen = new Set(ids);
  const rest = review.track_labels.filter(l => !chosen.has(l.track_id));
  // A label made here has no moment: an older moment for the same track would point it at the wrong piece.
  const moments = review.label_moments ? { label_moments: review.label_moments.filter(m => !chosen.has(m.track_id)) } : {};
  return { ...review, track_labels: role ? [...rest, ...ids.map(track_id => ({ track_id, team, role }))] : rest, ...moments };
}

export function tally(labels: TrackLabel[]) {
  return {
    own: labels.filter(l => l.team === "own" && (l.role === "player" || l.role === "goalkeeper")).length,
    opponent: labels.filter(l => l.team === "opponent" && (l.role === "player" || l.role === "goalkeeper")).length,
    referee: labels.filter(l => l.role === "referee").length,
    other: labels.filter(l => l.role === "other").length,
  };
}
