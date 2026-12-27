import type { AnalyticsTag, AnalyticsType } from "./analyticsTags";
import type { HudlTag } from "./hudlTags";
import { typeName, type Team, type VeoTags } from "./labTypes";
import { isMoment } from "./possession";

/* Spec 980: what is being called at the playhead. The app's pitch analytics give many tags that
 * overlap (a pass inside a possession, an entry as the pass arrives), so the video shows one: the
 * most telling tag in force. Under it sits the club's own tag for the same moment, Hudl's on a run
 * made from a Hudl match and Veo's otherwise, in the club's words, so the two can be compared.
 * Nothing here changes a tag; it only chooses which one to show. */
export type LiveCall = {
  source: "app" | "hudl" | "veo"; id: string; label: string; team: Team | null;
  /** The analytics kind it compares with; null for a club code the app has no tag for. */
  type: AnalyticsType | null; time_s: number; end_s: number;
  /** How many other tags of the same source are in force at the same moment. */
  also: number;
  /** The app's tag itself, for drawing it. */
  tag?: AnalyticsTag;
};

/** Most telling first. */
const RANK: AnalyticsType[] = [
  "goal", "assist", "penalty", "on_target", "shot", "chance", "chance_made", "cross", "corner", "free_kick", "goal_kick", "throw", "kick_off", "foul",
  "penalty_area_entry", "ball_won", "pass", "attacking_third_entry", "midfield_third_entry", "defensive_third_entry",
  "ball_out_of_play", "contested_possession", "possession",
];
const rank = (type: AnalyticsType | null) => (type ? RANK.length - RANK.indexOf(type) : 1.5); // an unmatched club code: above plain possession

export const CALL_LABEL: Record<AnalyticsType, string> = {
  possession: "Possession", contested_possession: "Contested", ball_out_of_play: "Ball out of play", throw: "Throw-in", goal_kick: "Goal kick",
  corner: "Corner", free_kick: "Free kick", defensive_third_entry: "Defensive third entry", midfield_third_entry: "Midfield third entry",
  attacking_third_entry: "Attacking third entry", penalty_area_entry: "Penalty area entry", pass: "Pass", cross: "Cross", chance: "Chance",
  on_target: "On target", goal: "Goal", kick_off: "Kick-off", shot: "Shot", foul: "Foul", penalty: "Penalty", save: "Save",
  ball_won: "Ball won", chance_made: "Chance made", assist: "Assist",
};

/** Seconds a tag that lasts stays up after it ends (the pass has arrived; let it be read). */
const LINGER_S: Partial<Record<AnalyticsType, number>> = { pass: 1.2, cross: 1.5, chance: 2.5, on_target: 2.5 };
/** Seconds a tag of one moment stays up. */
const MOMENT_S = 3;
const MOMENT_BY_TYPE: Partial<Record<AnalyticsType, number>> = { goal: 6, defensive_third_entry: 2.5, midfield_third_entry: 2.5, attacking_third_entry: 2.5, penalty_area_entry: 2.5, ball_won: 2 };
/** A Veo event marks a moment: shown from a second before to four after. */
const VEO_LEAD_S = 1, VEO_AFTER_S = 4;

const round = (t: number) => Math.round(t * 100) / 100;

/** When an app tag is on the video: [from, until). */
export function callWindow(tag: Pick<AnalyticsTag, "type" | "time_s" | "end_s">): [number, number] {
  if (tag.end_s > tag.time_s) return [tag.time_s, round(tag.end_s + (LINGER_S[tag.type] ?? 0))];
  return [tag.time_s, round(tag.time_s + (MOMENT_BY_TYPE[tag.type] ?? MOMENT_S))];
}

type Candidate = Omit<LiveCall, "also"> & { from: number; until: number };

/** The most telling candidate in force at t; the later start wins a tie. With `like`, a candidate of
 *  that kind is taken first, whatever else is in force. */
function pick(candidates: Candidate[], t: number, like?: AnalyticsType | null): LiveCall | null {
  let best: Candidate | null = null, count = 0;
  const weight = (c: Candidate) => (like && c.type === like ? RANK.length + 1 : rank(c.type));
  for (const c of candidates) {
    if (t < c.from || t >= c.until) continue;
    count++;
    if (!best || weight(c) > weight(best) || (weight(c) === weight(best) && c.time_s > best.time_s)) best = c;
  }
  if (!best) return null;
  const { from: _from, until: _until, ...call } = best;
  return { ...call, also: count - 1 };
}

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The app's call at the playhead, or null when no tag is in force. */
export function appCallAt(tags: AnalyticsTag[], t: number): LiveCall | null {
  // Spec 1270: possession is a statistic beside the pitch, never a call on the video.
  return pick(tags.filter(isMoment).map(tag => { const [from, until] = callWindow(tag); return { source: "app" as const, id: tag.id, label: CALL_LABEL[tag.type], team: tag.team, type: tag.type, time_s: tag.time_s, end_s: tag.end_s, tag, from, until }; }), t);
}

/** Hudl's tag at the playhead: each lasts as long as Hudl recorded it (its event tags are clips with
 *  a lead-in, its possessions and entries true spans); one with no length is shown as a moment. */
export function hudlCallAt(tags: HudlTag[], t: number, like?: AnalyticsType | null): LiveCall | null {
  // Owner, 13 Dec 2026: Hudl's possession is a statistic too, never shown on the video.
  return pick(tags.filter(isMoment).map(tag => ({ source: "hudl" as const, id: tag.id, label: sentence(tag.label), team: tag.team, type: tag.type, time_s: tag.time_s, end_s: tag.end_s,
    from: tag.time_s, until: tag.end_s > tag.time_s ? tag.end_s : tag.time_s + MOMENT_S })), t, like);
}

/** Veo event types onto the analytics kind they compare with (for ranking only; the wording is Veo's). */
const VEO_KIND: Record<string, AnalyticsType> = {
  goal: "goal", shot: "shot", pass: "pass", cross: "cross", corner: "corner", free_kick: "free_kick", goal_kick: "goal_kick",
  throw_in: "throw", kick_off: "kick_off", foul: "foul", out_of_play: "ball_out_of_play",
};

/** Veo's tag at the playhead: its events, then its highlights. */
export function veoCallAt(veo: VeoTags | undefined, t: number, like?: AnalyticsType | null): LiveCall | null {
  if (!veo) return null;
  const window = (time: number) => ({ time_s: time, end_s: time, from: time - VEO_LEAD_S, until: time + VEO_AFTER_S });
  return pick([
    ...veo.events.filter(e => Number.isFinite(e.time_s)).map(e => ({ source: "veo" as const, id: `veo-${e.id}`, label: sentence(typeName(e.type)),
      team: e.side === "own" || e.side === "opponent" ? e.side as Team : null, type: VEO_KIND[e.type] ?? null, ...window(e.time_s) })),
    ...veo.highlights.filter(h => Number.isFinite(h.time_s)).map((h, i) => ({ source: "veo" as const, id: `veo-h-${h.source_id ?? i}`, label: sentence(h.source_label ?? "highlight"), team: null, type: null, ...window(h.time_s) })),
  ], t, like);
}

/** The club's tag to compare with: Hudl's on a run made from a Hudl match, else Veo's. `like` is the
 *  kind the app is calling: the club's tag of that kind is shown when one is in force (Hudl's event
 *  clips run 15 to 30 s and would otherwise hide whose possession Hudl has it as), else its most telling. */
export function referenceCallAt(hudl: HudlTag[] | null | undefined, veo: VeoTags | undefined, t: number, like?: AnalyticsType | null): LiveCall | null {
  return hudl ? hudlCallAt(hudl, t, like) : veoCallAt(veo, t, like);
}
