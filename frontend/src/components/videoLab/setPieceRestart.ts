import type { AnalyticsTag, AnalyticsType } from "./analyticsTags";
import type { HudlTag } from "./hudlTags";
import type { Team, VeoTags } from "./labTypes";
import { hudlMomentAt } from "../../lib/broadcast";
import { holdBefore, type ClubHold } from "./throwRestart";

/* Owner, 15 December 2026, after the throw-in rule: the same at goal kicks and corners. While the ball
 * is out the keeper fetches it or a player walks it to the flag, and the pitch reader called entries,
 * chances and passes there (Veo's goal kicks: Cropredy 8 of 12, Easington 9 of 11; corners: 5 of 10 and
 * 13 of 21; e.g. Easington 54:08.7 out, 7 calls, Veo's corner at 54:21.7). From the ball going out to
 * the goal kick or corner the app calls only the restart, held the same way as a throw-in
 * (throwRestart.ts). Free kicks are left: Veo tags the foul when it happens, and with advantage played
 * what follows is real play. Same on Hudl and Veo runs (rule 80). Rule: docs/system/rules/90-kick-off.md. */

export type { ClubHold };
export type ClubSetPieces = Record<"goal_kick" | "corner", ClubHold>;
type Event = { type: string; time_s: number; team: Team | null };

const KINDS = ["goal_kick", "corner"] as const;
const sideOf = (side: string | null | undefined): Team | null => side === "own" || side === "opponent" ? side : null;
const RESTART_KINDS = new Set<string>(["throw", "kick_off", "goal_kick", "corner", "free_kick", "goal", "penalty_kick"]);
const VEO_KIND: Record<string, string> = { throw_in: "throw", corner_kick: "corner" };
const MATCH_KIND: Record<string, string> = {
  "THROW IN": "throw", "KICK OFF": "kick_off", "GOAL KICK": "goal_kick", "CORNER KICK": "corner", "CORNER": "corner",
  "FREE KICK": "free_kick", "GOAL": "goal", "PENALTY KICK": "penalty_kick",
};

function split(outs: number[], restarts: Event[]): ClubSetPieces {
  const byTime = (a: number, b: number) => a - b;
  const hold = (kind: AnalyticsType): ClubHold => ({
    outs: [...outs].sort(byTime),
    takes: restarts.filter(r => r.type === kind).map(r => ({ time_s: r.time_s, team: r.team })).sort((a, b) => a.time_s - b.time_s),
    restarts: restarts.filter(r => r.type !== kind).map(r => r.time_s).sort(byTime),
  });
  return { goal_kick: hold("goal_kick"), corner: hold("corner") };
}

/** The club's out-of-plays, goal kicks, corners and other restarts in the run's time: Hudl's on a run
 *  made from a Hudl match (clips moved to the ball coming back in), else Veo's; null with no club tags. */
export function clubSetPieces(hudl: HudlTag[] | null | undefined, veo: VeoTags | undefined): ClubSetPieces | null {
  if (hudl?.length) return split([], hudl.filter(t => t.type && RESTART_KINDS.has(t.type)).map(t => ({ type: t.type as string, time_s: hudlMomentAt(t), team: t.team })));
  const events = (veo?.events ?? []).filter(e => Number.isFinite(e.time_s));
  if (!events.length) return null;
  return split(events.filter(e => e.type === "out_of_play").map(e => e.time_s),
    events.map(e => ({ type: VEO_KIND[e.type] ?? e.type, time_s: e.time_s, team: sideOf(e.side) })).filter(e => RESTART_KINDS.has(e.type)));
}

/** The same from a published match's copy of Veo's team events (match time). */
export function matchSetPieces(events: { type: string; side?: string | null; time_s: number }[] | null | undefined): ClubSetPieces | null {
  const ev = (events ?? []).filter(e => Number.isFinite(e.time_s));
  if (!ev.length) return null;
  return split(ev.filter(e => e.type === "OUT OF PLAY").map(e => e.time_s),
    ev.filter(e => MATCH_KIND[e.type]).map(e => ({ type: MATCH_KIND[e.type], time_s: e.time_s, team: sideOf(e.side) })));
}

const EVIDENCE: Record<(typeof KINDS)[number], string> = {
  goal_kick: "The club's goal kick after the ball went out", corner: "The club's corner after the ball went out",
};

/** The tags with the dead ball before each goal kick and corner taken out, as afterThrowIns does for throws. */
export function afterSetPieces<T extends Pick<AnalyticsTag, "id" | "type" | "team" | "time_s" | "end_s" | "evidence">>(
  tags: T[], club: ClubSetPieces | null, place: (t: AnalyticsTag) => T = t => t as unknown as T): T[] {
  return KINDS.reduce((out, kind) => holdBefore(kind, out, club?.[kind] ?? null, place, EVIDENCE[kind]), tags);
}
