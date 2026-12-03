import type { HudlMoment } from "../api/hudl";

/** "Play Tagged": every chosen moment in match order, one after another. */
export function taggedPlaylist<T extends { id: string; time_s: number }>(moments: T[]): T[] {
  return [...moments].sort((a, b) => a.time_s - b.time_s || a.id.localeCompare(b.id));
}

/** Owner request 2026-12-03: a clicked moment plays at once and playback carries on through
 *  the moments after it. The ticked moments if the clicked one is ticked, else those shown. */
export function playFrom<T extends { id: string; time_s: number }>(clicked: T, ticked: T[], shown: T[]): T[] {
  const pool = ticked.some((m) => m.id === clicked.id) ? ticked : shown;
  const list = taggedPlaylist(pool.some((m) => m.id === clicked.id) ? pool : [...pool, clicked]);
  return list.slice(list.findIndex((m) => m.id === clicked.id));
}

/** Index to play after `current` once playback reaches `time`; null when the queue is finished,
 *  `current` while the moment is still playing. */
export function advanceTagged(list: HudlMoment[], current: number, time: number): number | null {
  const moment = list[current];
  if (!moment) return null;
  if (time < moment.time_s + Math.max(0.5, moment.duration_s)) return current;
  return current + 1 < list.length ? current + 1 : null;
}

/** Whether the video has reached `moment` after being sent there: its time is inside the
 *  moment (a little early counts, since a seek can land just before the tag). */
export function arrived(moment: HudlMoment, time: number): boolean {
  return time >= moment.time_s - 3 && time < moment.time_s + Math.max(0.5, moment.duration_s);
}

/** Adjacent or overlapping moments play straight on: no seek, no buffering pause. */
export function needsSeek(next: HudlMoment, time: number): boolean {
  const end = next.time_s + Math.max(0.5, next.duration_s);
  if (next.time_s <= time + 1.5 && next.time_s >= time - 1.5) return false;
  return !(next.time_s < time && end > time);
}

/** Owner request 2026-11-13: the next (dir 1) or previous (dir -1) tagged moment, in
 *  match order (moments at the same second keep the list's order). From the highlighted
 *  moment (`fromId`) it is simply the one after or before it, however far the video has
 *  played on; with nothing highlighted it is the first after (or before) `time`, where
 *  half a second either side counts as "here". */
export function nextMoment(moments: HudlMoment[], time: number, dir: 1 | -1, fromId?: string): HudlMoment | undefined {
  const sorted = moments.map((m, i) => ({ m, i })).sort((a, b) => a.m.time_s - b.m.time_s || a.i - b.i).map((x) => x.m);
  const at = fromId === undefined ? -1 : sorted.findIndex((m) => m.id === fromId);
  if (at >= 0) return sorted[at + dir];
  return dir === 1 ? sorted.find((m) => m.time_s > time + 0.5) : [...sorted].reverse().find((m) => m.time_s < time - 0.5);
}

export function timeLeft(seconds: number | null | undefined): string {
  if (seconds == null) return "estimating time left";
  if (seconds < 60) return `about ${Math.max(1, Math.round(seconds))} sec left`;
  return `about ${Math.round(seconds / 60)} min left`;
}
