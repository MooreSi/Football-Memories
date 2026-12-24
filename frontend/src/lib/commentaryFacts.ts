import { codeKey } from "./codes";
import { fromKickOff, kickOffOf, matchClock, scoreAt } from "./broadcast";
import { estimatePlayerMinutes } from "./estimatedMinutes";
import type { Goal, GoalsSource, MatchGoals } from "./goals";
import type { Score } from "./matchScore";
import { periodSplit, type Side, type StatEvent } from "./matchStats";
import type { Minutes } from "./playerMinutes";
import { PLAYER_METRICS, type PlayerMetric, playerStats, type PlayerStat } from "./playerStats";
import { GOAL_AFTER_S, GOAL_BEFORE_S } from "./shotOutcomes";
import type { TeamRow } from "./veoTeamSplit";

/** Spec 1560: what an AI commentary is written from. Everything comes from the functions the
 *  other tabs use, so the commentary and the tabs tell the same match. The backend refuses
 *  anything that is not in this shape (backend/app/services/commentary_facts.py). */
type Pair = { ours: number; theirs: number };
type Role = "scorer" | "likely scorer" | "assist" | "key pass" | "shot on target" | "chance";
type Person = { name: string; role: Role };
export type CommentarySource = "hudl" | "veo" | "app";
export type CommentaryMoment = {
  id: string; kind: "goal" | "attempt" | "penalty" | "corner" | "save"; side: Side;
  /** Where a click plays from; the clock is the event's own. */
  time_s: number | null; clock: string | null; score: Pair | null; people: Person[];
};
export type CommentaryFacts = {
  source: CommentarySource; ours: string; theirs: string; age_group: string | null; score: Pair | null;
  moments: CommentaryMoment[]; stats: (Pair & { label: string })[];
  periods: { label: string; goals: Pair; attempts: Pair; corners: Pair }[];
  players: { name: string; moments: number; minutes: number | null; counts: { label: string; count: number; direct: boolean }[] }[];
  keepers: { name: string | null; saves: number | null; conceded: number; confirmed: boolean }[];
};
export type FactsInput = {
  source: CommentarySource; match: GoalsSource; club: string | null; goals: MatchGoals; rows: TeamRow[]; events: StatEvent[];
  /** The periods the Match Stats tab splits by, and those the clock runs from. */
  halves: number[][] | undefined; periods: number[][];
  ours: string; theirs: string; score: Score | null; ageGroup: string | null | undefined; minutes: Minutes;
};

/** Veo's and the app's events are the instant itself, so a click opens a little before it. Hudl's are clips. */
const LEAD_S = 5;
/** A keeper's save and the shot it stopped: the nearest of the other side's this close. */
const SAVED_SHOT_S = 15;
/** A player's own label belongs to an event when his clip meets this much of the match from its start. */
const EVENT_S = 10;
const MAX_MOMENTS = 200;
const ROLES: { key: PlayerMetric; role: Role; on: "goal" | "attempt" }[] = [
  { key: "assists", role: "assist", on: "goal" }, { key: "keyPasses", role: "key pass", on: "goal" }, { key: "keyPasses", role: "key pass", on: "attempt" },
  { key: "shots", role: "shot on target", on: "attempt" }, { key: "chances", role: "chance", on: "attempt" },
];

const instantOf = (g: Goal) => g.ball_in_s ?? g.time_s;
const isPerson = (name: string | null): name is string => Boolean(name) && codeKey(name!) !== "OWN GOAL";

/** Players whose own clip label says they had a part in it; a team tag over a clip does not. */
function involved(players: PlayerStat[], kind: "goal" | "attempt", from: number, to: number): Person[] {
  return players.flatMap(p => ROLES.filter(r => r.on === kind && p.sources[r.key] === "actions"
    && (p.events[r.key] ?? []).some(c => c.time_s !== null && c.time_s < to && c.time_s + c.duration_s > from)).slice(0, 1).map(r => ({ name: p.name, role: r.role })));
}

type Draft = Omit<CommentaryMoment, "id"> & { at: number };

function highlights(input: FactsInput, events: StatEvent[], players: PlayerStat[]): CommentaryMoment[] {
  const { goals, periods, source, score } = input;
  const kickOff = kickOffOf(periods);
  const opens = (t: number) => source === "hudl" ? t : Math.max(0, t - LEAD_S);
  const clock = clockOf(events.map(e => e.time_s), periods, input.halves);
  const total = scoreAt(goals.goals, Number.POSITIVE_INFINITY);
  const complete = !total.untimed && (!score || (score.ours === total.ours && score.theirs === total.theirs));
  const scored = goals.goals.filter(g => g.time_s === null || kickOff === null || instantOf(g)! >= kickOff);
  const drafts: Draft[] = scored.map(g => {
    const at = instantOf(g);
    const others = g.side === "ours" && g.time_s !== null ? involved(players, "goal", g.time_s, Math.max(at!, g.time_s + EVENT_S)) : [];
    // The app's guess gives way to a coach's label that says they made the goal instead.
    const madeIt = others.some(o => g.scorer && codeKey(o.name) === codeKey(g.scorer));
    const scorer: Person[] = g.side === "ours" && isPerson(g.scorer) && (g.confirmed || !madeIt) ? [{ name: g.scorer, role: g.confirmed ? "scorer" : "likely scorer" }] : [];
    const now = at === null ? null : scoreAt(goals.goals, at);
    return { kind: "goal", side: g.side, at: at ?? Number.POSITIVE_INFINITY, time_s: g.time_s === null ? null : opens(g.time_s), clock: at === null ? null : clock(at),
      score: now && complete ? { ours: now.ours, theirs: now.theirs } : null,
      people: [...scorer, ...others.filter(o => !scorer.some(s => codeKey(s.name) === codeKey(o.name)))] };
  });
  // A goal is told as the goal, not also as the shot it came from.
  const goalAt = scored.flatMap(g => g.time_s === null ? [] : [{ side: g.side, from: g.time_s - GOAL_BEFORE_S, to: instantOf(g)! + GOAL_AFTER_S }]);
  let shots = events.filter(e => e.kind === "attempt" && !goalAt.some(g => g.side === e.side && e.time_s >= g.from && e.time_s <= g.to));
  const saves = goals.saves && !goals.saves.estimated ? goals.saves : null;
  for (const side of ["ours", "theirs"] as const) for (const at of fromKickOff((saves?.[side] ?? []).map(time_s => ({ time_s })), kickOff).map(s => s.time_s)) {
    const shot = shots.filter(s => s.side !== side && Math.abs(s.time_s - at) <= SAVED_SHOT_S).sort((a, b) => Math.abs(a.time_s - at) - Math.abs(b.time_s - at))[0];
    if (shot) shots = shots.filter(s => s !== shot);
    drafts.push({ kind: "save", side, at, time_s: shot ? opens(shot.time_s) : Math.max(0, at - LEAD_S), clock: clock(at), score: null, people: [] });
  }
  for (const e of [...shots, ...events.filter(e => e.kind === "penalty" || e.kind === "corner")]) drafts.push({
    kind: e.kind as "attempt" | "penalty" | "corner", side: e.side, at: e.time_s, time_s: opens(e.time_s), clock: clock(e.time_s), score: null,
    people: e.kind === "attempt" && e.side === "ours" ? involved(players, "attempt", e.time_s, e.time_s + EVENT_S) : [],
  });
  // Past the limit the corners go first, then the attempts; never a goal.
  const keep = (d: Draft) => ["goal", "penalty", "save", "attempt", "corner"].indexOf(d.kind);
  return drafts.sort((a, b) => keep(a) - keep(b)).slice(0, MAX_MOMENTS).sort((a, b) => a.at === b.at ? 0 : a.at - b.at)
    .map(({ at: _at, ...m }, i) => ({ id: `m${i + 1}`, ...m, people: m.people.slice(0, 8) }));
}

/** Hudl's coaches don't always tag a kick-off for every period, and the clock then reads "FT" (or "HT")
 *  through the rest of the match. When the periods the Match Stats tab splits by leave fewer
 *  events outside, they are used instead, from the first kick-off. An event still outside has no clock. */
function clockOf(times: number[], periods: number[][], halves: number[][] | undefined): (t: number) => string | null {
  const outside = (t: number, all: number[][]) => all.length > 0 && !all.some(([from, to]) => t >= from && t <= to);
  const lost = (all: number[][]) => times.filter(t => outside(t, all)).length;
  let use = periods;
  if (periods.length && halves && halves.length > periods.length && (halves.length === 2 || halves.length === 4)) {
    const split = halves.map(([from, to], i) => [i ? from : Math.max(from, periods[0][0]), to]);
    if (lost(split) < lost(periods)) use = split;
  }
  return t => outside(t, use) ? null : matchClock(t, use);
}

export function commentaryFacts(input: FactsInput): CommentaryFacts {
  const { match, club, goals, rows, minutes, ageGroup } = input;
  const events = fromKickOff(input.events, kickOffOf(input.periods));
  const players = playerStats(match, club, goals);
  const pair = (p: { ours: Record<"goals" | "attempts" | "corners", number>; theirs: Record<"goals" | "attempts" | "corners", number> }, key: "goals" | "attempts" | "corners"): Pair =>
    ({ ours: p.ours[key], theirs: p.theirs[key] });
  return {
    source: input.source, ours: input.ours, theirs: input.theirs,
    age_group: ageGroup && /^U\d{1,2}$/.test(ageGroup) ? ageGroup : null,
    score: input.score ? { ours: input.score.ours, theirs: input.score.theirs } : null,
    moments: highlights(input, events, players),
    stats: rows.map(r => ({ label: r.label, ours: Math.round(r.own), theirs: Math.round(r.opponent) })),
    periods: periodSplit(events, input.halves).map(p => ({ label: p.label, goals: pair(p, "goals"), attempts: pair(p, "attempts"), corners: pair(p, "corners") }))
      // Nothing at all in a period is an untagged one, not a quiet one.
      .filter(p => [p.goals, p.attempts, p.corners].some(x => x.ours + x.theirs > 0)),
    players: [...players].sort((a, b) => b.moments.length - a.moments.length).slice(0, 60).map(p => ({
      name: p.name, moments: p.moments.length,
      minutes: rounded(minutes[codeKey(p.name)] ?? estimatePlayerMinutes(match.moments ?? [], p.name, goals.spells)),
      counts: PLAYER_METRICS.flatMap(({ key, label }) => {
        const count = p.events[key]?.length ?? 0;
        return count ? [{ label, count, direct: p.sources[key] !== "overlap" }] : [];
      }),
    })),
    // An estimated number of saves is in the team rows, where its label says so.
    keepers: goals.keepers.slice(0, 10).map(k => ({ name: k.name, saves: k.estimated ? null : k.saves, conceded: k.conceded, confirmed: k.confirmed })),
  };
}

const rounded = (n: number | null) => n === null ? null : Math.round(n);

/** Something happened in it that can be told. */
export const hasFacts = (f: CommentaryFacts) => f.moments.length > 0 || f.stats.length > 0 || f.score !== null;
