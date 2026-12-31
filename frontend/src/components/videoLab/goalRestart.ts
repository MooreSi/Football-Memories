import type { AnalyticsTag } from "./analyticsTags";
import type { HudlTag } from "./hudlTags";
import type { Team, VeoTags } from "./labTypes";
import { hudlMomentAt } from "../../lib/broadcast";
import { shotOf } from "../../lib/leadUp";

/* Owner, 14 December 2026: after a goal the next call is the kick-off. Between the ball going in and
 * the kick-off the players celebrate and walk the ball back to the centre spot; the pitch reader saw
 * passes and entries there (Cropredy window 22:09, run 012b0233: a pass at 1:56, Veo's goal at 1:44
 * and its kick-off at 2:12). Same on Hudl and Veo runs (rule 80). Rule: docs/system/rules/90-kick-off.md.
 *
 * The goal comes from the club's tags (Veo's goal event, Hudl's goal clip moved to the ball going in)
 * or, on a run with no club tags, the app's own; the kick-off from the club's next kick-off, else the app's, else the end of
 * the app's own centre-spot stoppage. No kick-off known within three minutes: nothing is held back. */

export type Restart = { time_s: number; team: Team | null };
export type ClubRestarts = { goals: Restart[]; kickOffs: Restart[] };

/** Longest goal-to-kick-off gap paired (U11 Cropredy: 24 to 28 s). */
const MAX_GAP_S = 180;
/** An app goal this close to the club's is the same goal. */
const SAME_GOAL_S = 30;
/** A kick-off this close to another is the same kick-off. */
const SAME_KICK_S = 4;

const other = (team: Team | null): Team | null => team === "own" ? "opponent" : team === "opponent" ? "own" : null;
const sideOf = (side: string | undefined): Team | null => side === "own" || side === "opponent" ? side : null;
const byTime = (a: { time_s: number }, b: { time_s: number }) => a.time_s - b.time_s;

/** The club's goals and kick-offs in the run's time: Hudl's on a run made from a Hudl match, else Veo's;
 *  null when the club tagged nothing here. */
export function clubRestarts(hudl: HudlTag[] | null | undefined, veo: VeoTags | undefined): ClubRestarts | null {
  if (hudl?.length) {
    const of = (type: "goal" | "kick_off") => hudl.filter(t => t.type === type).map(t => ({ time_s: hudlMomentAt(t), team: t.team })).sort(byTime);
    return { goals: of("goal"), kickOffs: of("kick_off") };
  }
  if (!veo?.events.length) return null;
  const of = (type: string) => veo.events.filter(e => e.type === type && Number.isFinite(e.time_s)).map(e => ({ time_s: e.time_s, team: sideOf(e.side) })).sort(byTime);
  return { goals: of("goal"), kickOffs: of("kick_off") };
}

/** The club's goals and kick-offs from a published match's copy of Veo's team events ("GOAL",
 *  "KICK OFF", match time, sides ours-relative); null when the record has none. The library applies
 *  the after-goal rule with these over the whole match, so a part's library version saved before the
 *  rule (or by a stale tab) still lists nothing from a goal to its kick-off (Cropredy, 14 Dec 2026). */
export function matchRestarts(events: { type: string; side?: string | null; time_s: number }[] | null | undefined): ClubRestarts | null {
  if (!events?.length) return null;
  const of = (type: string) => events.filter(e => e.type === type && Number.isFinite(e.time_s)).map(e => ({ time_s: e.time_s, team: sideOf(e.side ?? undefined) })).sort(byTime);
  return { goals: of("GOAL"), kickOffs: of("KICK OFF") };
}

/** What afterGoals needs of a tag: the Lab's analytics, or the library's in match time. */
type Called = Pick<AnalyticsTag, "id" | "type" | "team" | "time_s" | "end_s" | "evidence">;

/** The tags with the dead ball after each goal taken out: nothing called from the goal to the
 *  kick-off, possession cut out of it, and the restart called a kick-off for the side that conceded.
 *  Spec 2510: the shot that was the goal stays, though the club may time the goal before it; without it the
 *  goal had no scorer.
 *  `place` turns a kick-off this step adds into the caller's kind of tag (the library adds its part). */
export function afterGoals<T extends Called>(tags: T[], club: ClubRestarts | null, place: (kick: AnalyticsTag) => T = kick => kick as unknown as T): T[] {
  const clubGoals = club?.goals ?? [], clubKicks = club?.kickOffs ?? [];
  // A centre-spot restart the club tagged as a kick-off with no goal before it (a half starting):
  // the app's own goal there is a kick-off.
  let out = tags.map(t => {
    if (t.type !== "goal" || !(t.end_s > t.time_s)) return t;
    const kick = clubKicks.find(k => Math.abs(k.time_s - t.end_s) <= SAME_KICK_S);
    if (!kick || clubGoals.some(g => g.time_s <= t.end_s && t.end_s - g.time_s <= MAX_GAP_S)) return t;
    return { ...t, id: `${t.id}-kick_off`, type: "kick_off" as const, team: kick.team ?? other(t.team), time_s: t.end_s, evidence: `${t.evidence}; the club tagged a kick-off here with no goal before it` };
  });

  // Where the club tagged the window its goals decide (the moments model has called goals Veo does
  // not have); on a run with no club tags, the app's own.
  const appGoals = out.filter(t => t.type === "goal");
  const goals = (club ? clubGoals : appGoals).map(g => ({ time_s: g.time_s, team: g.team, restart: null as number | null })).sort(byTime);
  for (const g of goals) g.restart = appGoals.find(t => t.end_s > t.time_s && Math.abs(t.time_s - g.time_s) <= SAME_GOAL_S)?.end_s ?? null;

  goals.forEach((g, i) => {
    const until = Math.min(g.time_s + MAX_GAP_S, goals[i + 1]?.time_s ?? Infinity);
    const after = (k: { time_s: number }) => k.time_s > g.time_s && k.time_s <= until;
    const clubKick = clubKicks.find(after);
    const appKick = out.find(t => t.type === "kick_off" && after(t));
    const kickAt = clubKick?.time_s ?? appKick?.time_s ?? (g.restart !== null && g.restart > g.time_s && g.restart <= until ? g.restart : null);
    if (kickAt === null) return;
    // The app's own kick-off a moment after the club's: hold to it, so the kick-off is the first call
    // (the reader's pass at the restart is the kick-off itself).
    const appAt = out.find(t => t.type === "kick_off" && t.time_s > kickAt && t.time_s - kickAt <= SAME_KICK_S)?.time_s;
    const holdTo = appAt ?? kickAt;
    const dead = (t: number) => t > g.time_s && t < holdTo;
    const scored = out.filter(t => t.type === "goal" && t.team && t.team === g.team && Math.abs(t.time_s - g.time_s) <= SAME_GOAL_S)
      .sort((a, b) => Math.abs(a.time_s - g.time_s) - Math.abs(b.time_s - g.time_s))[0];
    const itsShot = scored && shotOf(scored, out.filter(t => t.type === "shot" && t.team === scored.team));
    const kept: T[] = [];
    for (const t of out) {
      if (t.type === "goal") { kept.push(t); continue; }
      if (t.type === "possession" || t.type === "contested_possession") {
        // A span: keep what lies outside the dead ball.
        if (t.end_s <= g.time_s || t.time_s >= holdTo) { kept.push(t); continue; }
        if (t.time_s < g.time_s) kept.push({ ...t, end_s: g.time_s });
        if (t.end_s > holdTo) kept.push({ ...t, id: `${t.id}-after`, time_s: holdTo });
        continue;
      }
      if (t === itsShot || !dead(t.time_s)) kept.push(t);
    }
    if (!kept.some(t => t.type === "kick_off" && Math.abs(t.time_s - kickAt) <= SAME_KICK_S)) {
      kept.push(place({ id: `kick_off-after-goal-${Math.round(kickAt * 100)}`, type: "kick_off", team: clubKick?.team ?? other(g.team), time_s: kickAt, end_s: kickAt, track_id: null,
        evidence: clubKick ? "The club's kick-off after the goal" : "Play restarts from the centre spot after the goal" }));
    }
    out = kept;
  });
  return out === tags ? tags : out.sort((a, b) => a.time_s - b.time_s || a.type.localeCompare(b.type));
}
