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
/** A shot or chance this soon after the club's out-of-play is the effort that put the ball out (Veo tags
 *  the ball going out a moment early: Cropredy 42:28.1 out, the app's shot at 42:28.3). */
const OUT_GRACE_S = 2;
/** The same after the app's own, which came over 2 s before Veo's for 35 of 494 and over 3 s for 14 (spec 2540). */
const APP_OUT_GRACE_S = 3;
/** A cross of the side taking it this soon before the app's own corner is the corner being taken: the app's came up to a
 *  second after Veo's for 33 of 102 (spec 2540). */
const TAKEN_S = 1;
const PUT_OUT = new Set<AnalyticsType>(["shot", "chance", "on_target", "goal", "cross"]);
/** An app restart this close to the club's is the same restart. */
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
type Hold = { from: number; to: number; team: Team | null; called: boolean };
/** The club's out-of-plays, its restarts of one kind (`takes`) and every other restart (stops). */
export type ClubHold = { outs: number[]; takes: { time_s: number; team: Team | null }[]; restarts: number[] };
/** Restarts the app calls: a dead ball never runs across one. */
const APP_RESTARTS = new Set<AnalyticsType>(["throw", "kick_off", "goal_kick", "corner", "free_kick", "goal"]);

/** The tags with the dead ball before each throw-in taken out: nothing but the out-of-play called from
 *  the ball going out to the throw, possession cut out of it, and the throw called for the club's side
 *  where the app had none. `place` turns a throw this step adds into the caller's kind of tag. */
export function afterThrowIns<T extends Called>(tags: T[], club: ClubThrowIns | null, place: (t: AnalyticsTag) => T = t => t as unknown as T): T[] {
  return holdBefore("throw", tags, club && { outs: club.outs, takes: club.throws, restarts: club.restarts }, place, "The club's throw-in after the ball went out");
}

/** From the ball going out to each restart of `kind`, nothing but the out-of-play and the restart. */
export function holdBefore<T extends Called>(kind: AnalyticsType, tags: T[], club: ClubHold | null, place: (t: AnalyticsTag) => T, evidence: string): T[] {
  const appOuts = tags.filter(t => t.type === "ball_out_of_play").map(t => t.time_s);
  const appTakes = tags.filter(t => t.type === kind);
  const appRestarts = tags.filter(t => APP_RESTARTS.has(t.type)).map(t => t.time_s);
  const lastBefore = (times: number[], t: number, gap: number, stops: number[]) => {
    const from = times.filter(o => o < t && t - o <= gap).pop();
    return from !== undefined && !stops.some(s => s > from && s < t) ? from : undefined;
  };

  const holds: Hold[] = [];
  const lateIds = new Set<string>();
  if (club) {
    for (const th of club.takes) {
      const near = appTakes.filter(a => Math.abs(a.time_s - th.time_s) <= SAME_THROW_S).sort((a, b) => Math.abs(a.time_s - th.time_s) - Math.abs(b.time_s - th.time_s))[0];
      // The app's call a moment before the club's ends the hold; one a moment after is late (the restart
      // was taken at the club's time): it is moved there, so play after the restart is kept. Only on Veo's
      // tags (they come with out-of-plays): a Hudl clip's moment is an estimate from its lead-in.
      const late = club.outs.length && near && near.time_s > th.time_s ? near : undefined;
      const to = late ? th.time_s : near?.time_s ?? th.time_s;
      const stops = [...club.restarts, ...club.takes.map(x => x.time_s).filter(x => x !== th.time_s)];
      const from = club.outs.length ? lastBefore(club.outs, th.time_s, CLUB_GAP_S, stops) : lastBefore(appOuts, to, APP_GAP_S, [...stops, ...appRestarts.filter(r => r !== to)]);
      if (from === undefined || from >= to) continue;
      if (late) lateIds.add(late.id);
      holds.push({ from, to, team: th.team, called: !!near && !late });
    }
    // The app's restarts the club did not tag (Veo tagged 60 out-of-plays on Cropredy but 6 throw-ins):
    // from the club's out-of-play before it, else the app's, close by with no restart between.
    for (const th of appTakes) {
      if (club.takes.some(c => Math.abs(c.time_s - th.time_s) <= SAME_THROW_S)) continue;
      const stops = [...club.restarts, ...club.takes.map(c => c.time_s), ...appRestarts.filter(r => r !== th.time_s)];
      const from = lastBefore(club.outs, th.time_s, APP_GAP_S, stops) ?? lastBefore(appOuts, th.time_s, APP_GAP_S, stops);
      if (from !== undefined && from < th.time_s) holds.push({ from, to: th.time_s, team: th.team, called: true });
    }
  } else {
    for (const th of appTakes) {
      const from = lastBefore(appOuts, th.time_s, APP_GAP_S, appRestarts.filter(r => r !== th.time_s));
      if (from !== undefined && from < th.time_s) holds.push({ from, to: th.time_s, team: th.team, called: true });
    }
  }
  if (!holds.length) return tags;

  let out = lateIds.size ? tags.filter(t => !lateIds.has(t.id)) : tags;
  for (const h of holds) {
    const kept: T[] = [];
    for (const t of out) {
      if (t.type === "possession" || t.type === "contested_possession") {
        if (t.end_s <= h.from || t.time_s >= h.to) { kept.push(t); continue; }
        if (t.time_s < h.from) kept.push({ ...t, end_s: h.from });
        if (t.end_s > h.to) kept.push({ ...t, id: `${t.id}-after`, time_s: h.to });
        continue;
      }
      if (!club && kind === "corner" && t.type === "cross" && t.team === h.team && t.time_s < h.to && h.to - t.time_s <= TAKEN_S) { kept.push(t); continue; }
      if (t.time_s > h.from && t.time_s < h.to && t.type !== "ball_out_of_play" && !(t.time_s - h.from <= (club?.outs.includes(h.from) ? OUT_GRACE_S : APP_OUT_GRACE_S) && PUT_OUT.has(t.type))) continue;
      kept.push(t);
    }
    if (!h.called) kept.push(place({ id: `${kind}-club-${Math.round(h.to * 100)}`, type: kind, team: h.team, time_s: h.to, end_s: h.to, track_id: null, evidence }));
    out = kept;
  }
  // The restart is the first call at its instant (a pass then is the restart itself).
  const first = (t: T) => t.type === kind ? 0 : 1;
  return out.sort((a, b) => a.time_s - b.time_s || first(a) - first(b) || a.type.localeCompare(b.type));
}
