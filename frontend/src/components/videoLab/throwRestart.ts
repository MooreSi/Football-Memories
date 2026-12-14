import type { AnalyticsTag, AnalyticsType } from "./analyticsTags";
import type { HudlTag } from "./hudlTags";
import type { Team, VeoTags } from "./labTypes";
import { hudlMomentAt } from "../../lib/broadcast";

/* Owner, 14 December 2026, after the goal rule: the same at throw-ins. While the ball is out the
 * thrower walks or carries it to the line and the pitch reader called entries and passes there
 * (Cropredy 4 of Veo's 6 throw-ins, Easington 11 of 21; e.g. Cropredy 33:26 out, an entry and a pass at
 * 33:32, Veo's throw at 33:33.7). From the ball going out to the throw-in the app calls only the throw.
 * Same on Hudl and Veo runs (rule 80). Rule: docs/system/rules/90-kick-off.md.
 *
 * Where the club tagged the window its throw-ins decide: Veo's out-of-play before each throw-in (Hudl
 * has none: the app's own out-of-play), held to the app's throw beside it, else the club's. On a run
 * with no club tags, the app's own out-of-play and throw, close together with no other restart
 * between (the app misses some out-of-plays; a long or broken pair would swallow real play). */

export type ClubThrowIns = { outs: number[]; throws: { time_s: number; team: Team | null }[]; restarts: number[] };

/** Longest out-of-play to throw-in gap paired from the club's tags (Easington: up to 23 s). */
const CLUB_GAP_S = 45;
/** Longest gap paired from the app's own tags. */
const APP_GAP_S = 30;
/** An app throw this close to the club's is the same throw. */
const SAME_THROW_S = 4;

const sideOf = (side: string | null | undefined): Team | null => side === "own" || side === "opponent" ? side : null;
const OTHER_RESTARTS = new Set<AnalyticsType>(["kick_off", "goal_kick", "corner", "free_kick", "goal"]);
const VEO_RESTARTS = new Set(["kick_off", "goal_kick", "corner", "free_kick", "goal", "penalty_kick"]);
const MATCH_RESTARTS = new Set(["KICK OFF", "GOAL KICK", "CORNER KICK", "FREE KICK", "GOAL", "PENALTY KICK"]);
const sorted = (n: number[]) => n.sort((a, b) => a - b);

/** The club's out-of-plays, throw-ins and other restarts in the run's time: Hudl's on a run made from a
 *  Hudl match (throw clips moved to the ball coming back in), else Veo's; null when the club tagged nothing. */
export function clubThrowIns(hudl: HudlTag[] | null | undefined, veo: VeoTags | undefined): ClubThrowIns | null {
  if (hudl?.length) return {
    outs: [],
    throws: hudl.filter(t => t.type === "throw").map(t => ({ time_s: hudlMomentAt(t), team: t.team })).sort((a, b) => a.time_s - b.time_s),
    restarts: sorted(hudl.filter(t => t.type && OTHER_RESTARTS.has(t.type)).map(t => hudlMomentAt(t))),
  };
  const events = (veo?.events ?? []).filter(e => Number.isFinite(e.time_s));
  if (!events.length) return null;
  return {
    outs: sorted(events.filter(e => e.type === "out_of_play").map(e => e.time_s)),
    throws: events.filter(e => e.type === "throw_in").map(e => ({ time_s: e.time_s, team: sideOf(e.side) })).sort((a, b) => a.time_s - b.time_s),
    restarts: sorted(events.filter(e => VEO_RESTARTS.has(e.type)).map(e => e.time_s)),
  };
}

/** The same from a published match's copy of Veo's team events (match time). */
export function matchThrowIns(events: { type: string; side?: string | null; time_s: number }[] | null | undefined): ClubThrowIns | null {
  const ev = (events ?? []).filter(e => Number.isFinite(e.time_s));
  if (!ev.length) return null;
  return {
    outs: sorted(ev.filter(e => e.type === "OUT OF PLAY").map(e => e.time_s)),
    throws: ev.filter(e => e.type === "THROW IN").map(e => ({ time_s: e.time_s, team: sideOf(e.side) })).sort((a, b) => a.time_s - b.time_s),
    restarts: sorted(ev.filter(e => MATCH_RESTARTS.has(e.type)).map(e => e.time_s)),
  };
}

type Called = Pick<AnalyticsTag, "id" | "type" | "team" | "time_s" | "end_s" | "evidence">;
type Hold = { from: number; to: number; team: Team | null; called: boolean; club: boolean };

/** The tags with the dead ball before each throw-in taken out: nothing but the out-of-play called from
 *  the ball going out to the throw, possession cut out of it, and the throw called for the club's side
 *  where the app had none. `place` turns a throw this step adds into the caller's kind of tag. */
export function afterThrowIns<T extends Called>(tags: T[], club: ClubThrowIns | null, place: (t: AnalyticsTag) => T = t => t as unknown as T): T[] {
  const appOuts = tags.filter(t => t.type === "ball_out_of_play").map(t => t.time_s);
  const appThrows = tags.filter(t => t.type === "throw");
  const appRestarts = tags.filter(t => t.type === "throw" || OTHER_RESTARTS.has(t.type)).map(t => t.time_s);
  const lastBefore = (times: number[], t: number, gap: number, stops: number[]) => {
    const from = times.filter(o => o < t && t - o <= gap).pop();
    return from !== undefined && !stops.some(s => s > from && s < t) ? from : undefined;
  };

  const holds: Hold[] = [];
  if (club) {
    for (const th of club.throws) {
      const near = appThrows.filter(a => Math.abs(a.time_s - th.time_s) <= SAME_THROW_S).sort((a, b) => Math.abs(a.time_s - th.time_s) - Math.abs(b.time_s - th.time_s))[0];
      const to = near?.time_s ?? th.time_s;
      const stops = [...club.restarts, ...club.throws.map(x => x.time_s).filter(x => x !== th.time_s)];
      const from = club.outs.length ? lastBefore(club.outs, th.time_s, CLUB_GAP_S, stops) : lastBefore(appOuts, to, APP_GAP_S, [...stops, ...appRestarts.filter(r => r !== to)]);
      if (from !== undefined && from < to) holds.push({ from, to, team: th.team, called: !!near, club: true });
    }
    // The app's throws the club did not tag (Veo tagged 60 out-of-plays on Cropredy but 6 throw-ins):
    // from the club's out-of-play before it, else the app's, close by with no restart between.
    for (const th of appThrows) {
      if (club.throws.some(c => Math.abs(c.time_s - th.time_s) <= SAME_THROW_S)) continue;
      const stops = [...club.restarts, ...club.throws.map(c => c.time_s), ...appRestarts.filter(r => r !== th.time_s)];
      const from = lastBefore(club.outs, th.time_s, APP_GAP_S, stops) ?? lastBefore(appOuts, th.time_s, APP_GAP_S, stops);
      if (from !== undefined && from < th.time_s) holds.push({ from, to: th.time_s, team: th.team, called: true, club: false });
    }
  } else {
    for (const th of appThrows) {
      const from = lastBefore(appOuts, th.time_s, APP_GAP_S, appRestarts.filter(r => r !== th.time_s));
      if (from !== undefined && from < th.time_s) holds.push({ from, to: th.time_s, team: th.team, called: true, club: false });
    }
  }
  if (!holds.length) return tags;

  let out = tags;
  for (const h of holds) {
    const kept: T[] = [];
    for (const t of out) {
      if (t.type === "possession" || t.type === "contested_possession") {
        if (t.end_s <= h.from || t.time_s >= h.to) { kept.push(t); continue; }
        if (t.time_s < h.from) kept.push({ ...t, end_s: h.from });
        if (t.end_s > h.to) kept.push({ ...t, id: `${t.id}-after`, time_s: h.to });
        continue;
      }
      if (t.time_s > h.from && t.time_s < h.to && t.type !== "ball_out_of_play") continue;
      kept.push(t);
    }
    if (!h.called) kept.push(place({ id: `throw-club-${Math.round(h.to * 100)}`, type: "throw", team: h.team, time_s: h.to, end_s: h.to, track_id: null, evidence: "The club's throw-in after the ball went out" }));
    out = kept;
  }
  // The throw is the first call at its instant (a pass then is the throw itself).
  const throwFirst = (t: T) => t.type === "throw" ? 0 : 1;
  return out.sort((a, b) => a.time_s - b.time_s || throwFirst(a) - throwFirst(b) || a.type.localeCompare(b.type));
}
