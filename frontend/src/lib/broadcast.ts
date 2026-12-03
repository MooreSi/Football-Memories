import type { HudlMoment } from "../api/hudl";
import type { VeoMatch } from "../api/veo";
import { hudlWindowTags, type HudlTag } from "../components/videoLab/hudlTags";
import type { VeoTags } from "../components/videoLab/labTypes";
import { hudlCallAt, veoCallAt, type LiveCall } from "../components/videoLab/liveCalls";
import { formatClock } from "./format";
import type { Goal } from "./goals";

/* Owner request 3 December 2026: broadcast graphics over a Hudl or Veo match. Two things: the
 * moment at the playhead (a strap, switched on and off) and the score at that point (always).
 * Both come from the club's own tags: Hudl's codes or Veo's team events and highlights, the same
 * ones the match page lists. Nothing here reads the picture. */

export type ScoreNow = { ours: number; theirs: number; untimed: number };

/** The score at time t: goals with a time at or before t. A Hudl goal counts from when the ball
 *  went in, not from the start of its clip. Goals the owner added without a time cannot be
 *  placed, so they are counted apart. */
export function scoreAt(goals: Pick<Goal, "side" | "time_s" | "ball_in_s">[], t: number): ScoreNow {
  const now: ScoreNow = { ours: 0, theirs: 0, untimed: 0 };
  for (const g of goals) {
    const at = g.ball_in_s ?? g.time_s;
    if (at === null) now.untimed++;
    else if (at <= t) now[g.side]++;
  }
  return now;
}

/** Hudl's codes that run through most of a match: on the strap they would hide the moments. */
const NOT_MOMENTS = new Set(["possession", "contested_possession", "ball_out_of_play"]);
/** A Hudl goal tag is a 25 s clip whose ball goes in 5 s before its end (goals.ts). */
const GOAL_LAG_S = 5;
/** Seconds a goal stays on the strap from the ball going in. */
const GOAL_UP_S = 8;

/** The whole match's Hudl tags for the strap: player codes and running spans left out, a goal
 *  moved to when the ball goes in so the strap never gives it away during the build-up. */
export function hudlBroadcastTags(moments: HudlMoment[], club: string | null): HudlTag[] {
  return hudlWindowTags(moments, club, 0, Number.POSITIVE_INFINITY)
    .filter(t => !(t.type && NOT_MOMENTS.has(t.type)))
    .map(t => {
      if (t.type !== "goal") return t;
      const at = t.time_s + Math.max(0, t.end_s - t.time_s - GOAL_LAG_S);
      return { ...t, time_s: at, end_s: at + GOAL_UP_S };
    });
}

/** Veo's team events (they carry a side) and its highlights, in the shape the call picker reads. */
export function veoBroadcastTags(match: Pick<VeoMatch, "team_data" | "moments">): VeoTags {
  return {
    events: (match.team_data?.events ?? []).filter(e => Number.isFinite(e.time_s)).map((e, i) => ({
      id: `${e.type}-${i}`, type: e.type.toLowerCase(), time_s: e.time_s, side: e.side ?? undefined })),
    highlights: (match.moments ?? []).map(h => ({ source_id: h.id, source_label: h.category.toLowerCase(), time_s: h.time_s })),
  };
}

/** The moment to show at t, from Hudl's tags or Veo's. */
export function broadcastCallAt(tags: { hudl?: HudlTag[]; veo?: VeoTags }, t: number): LiveCall | null {
  return tags.hudl ? hudlCallAt(tags.hudl, t) : veoCallAt(tags.veo, t);
}

/** The clock on the score bug: time into the half when the halves are known (Veo gives them),
 *  else the video's own time. */
export function matchClock(t: number, halves?: number[][] | null): string {
  if (!halves?.length) return formatClock(t);
  if (t < halves[0][0]) return "Pre-match";
  for (let i = 0; i < halves.length; i++) {
    const [from, to] = halves[i];
    if (t >= from && t <= to) return `${i + 1}H ${formatClock(t - from)}`;
    if (t > to && i + 1 < halves.length && t < halves[i + 1][0]) return i === 0 ? "HT" : "Break";
  }
  return "FT";
}
