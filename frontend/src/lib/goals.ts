import { ESTIMATE_SUFFIX, FILM_MARK, isOnTargetEstimate } from "./onTargetEstimate";
import { estimatedSaves, GOAL_AFTER_S, GOAL_BEFORE_S, type PlayEvent } from "./shotOutcomes";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { HudlMoment } from "../api/hudl";
import { keeperSpells } from "./keeperInference";
import { shotsIn, usualLength } from "./shotTags";
import { codeKey } from "./codes";
import { looksLikePlayer } from "./hudlPlayer";
import { codeSides, type Placed } from "./matchProfile";
import type { VeoTeamData, VeoTeamEvent } from "./veoTeamSplit";

/** Spec 270 (owner requests 2026-11-16): who scored, who kept goal, saves and goals
 *  conceded. Neither Hudl nor Veo names a scorer or a keeper, so the app guesses from
 *  Hudl's tags ("likely") and the owner confirms; reports show only what is confirmed. */

export type GoalsEntry = {
  scorers: Record<string, string>;
  added: { id: string; side: "ours" | "theirs" }[];
  removed: string[];
  keepers: { name: string; saves: number | null }[];
  beaten: Record<string, string>;
};
export type Goal = {
  id: string; side: "ours" | "theirs"; time_s: number | null; added: boolean;
  /** Hudl goals: when the ball went in (the tag is a clip that starts before it). */
  ball_in_s?: number;
  /** Hudl players tagged at the goal, most overlap first. */
  candidates: string[];
  /** Ours only: the owner's scorer, else the likely one. */
  scorer: string | null; confirmed: boolean;
  /** Theirs only: the keeper beaten. */
  keeper: string | null;
};
export type Keeper = { name: string | null; saves: number | null; conceded: number; confirmed: boolean;
  /** The saves are the match's estimate (spec 1450), not a count from tags or the owner's. */
  estimated?: true };
/** When each side's keeper saved; `estimated` where it is worked out from what followed each shot. */
export type MatchSaves = { ours: number[] | null; theirs: number[] | null; estimated: boolean;
  /** Spec 1460: the shots were read on film, so the times can be listed and watched. */
  film?: true };
/** A likely keeper's time in goal; to_s null means to the end. */
export type Spell = { name: string; from_s: number; to_s: number | null };
export type MatchGoals = { goals: Goal[]; keepers: Keeper[]; players: string[]; spells: Spell[]; saves?: MatchSaves };
export type GoalsSource = { source?: string; moments?: HudlMoment[]; team_data?: VeoTeamData | null;
  /** Spec 1450: a Veo match shown with the app's analytics takes its saves from those, so one page has one number. */
  saves?: MatchSaves;
  /** Owner, 1 January 2027: a Veo match the app analysed names our scorers from the app's own goals, as its Player Stats does. */
  scorers?: AppScorer[] };
/** One of our goals as the app credits it, in the match's video time. */
export type AppScorer = { time_s: number; name: string };

export const EMPTY_ENTRY: GoalsEntry = { scorers: {}, added: [], removed: [], keepers: [], beaten: {} };

// Codes that read like two plain words but are not people.
const NOT_PLAYER = /\b(CLIPS?|ANALYSTS?|COACH|FOCUS)\b/i;
const isPlayer = (code: string) => looksLikePlayer(code) && !NOT_PLAYER.test(code);
const overlap = (a: HudlMoment, b: HudlMoment) =>
  Math.max(0, Math.min(a.time_s + a.duration_s, b.time_s + b.duration_s) - Math.max(a.time_s, b.time_s));
const touches = (a: HudlMoment, b: HudlMoment) => a.time_s <= b.time_s + b.duration_s && b.time_s <= a.time_s + a.duration_s;

// Measured on the owner's cached Hudl tags (2026-11-16): goal tags are 25 s and the ball
// goes in 20 s in (a BALL OUT OF PLAY tag starts there on 1243 of 1529 goals); player tags
// (mostly 10 or 15 s) line up with our possession best at 7 of 10 s and 10 of 15 s, so the
// touch is a third of the tag, at most 5 s, before its end. With these, the nearest touch
// is within 1 s of the ball going in on three goals in four; the most-overlap player
// agreed with it on only about half.
const GOAL_LAG_S = 5;
const NEAR_BEFORE = 12;
const NEAR_AFTER = 3;
const ballInAt = (g: HudlMoment) => g.time_s + Math.max(0, g.duration_s - GOAL_LAG_S);
const touchAt = (p: HudlMoment) => p.time_s + p.duration_s - Math.min(GOAL_LAG_S, p.duration_s / 3);
// A touch after the ball went in is less likely the scorer's than one just before.
const nearness = (gap: number) => (gap >= 0 ? gap : -gap * 2);

// Weight running pre-kick tags around the four-second lead observed in the
// reference cache, rather than counting overlapping receivers equally.
const KICK_FROM = -30;
const KICK_LEAD = 4;
// Measured 2026-11-27 on the cached tags (197 matches whose kicks name the keeper, 687
// shots): the keeper's tag starts 11-14 s after the opposition's on-target tag starts.
// Alone in that window it was the keeper 284 times and another player 26.
const SAVE_FROM = 11;
const SAVE_TO = 14;
// Measured 2026-11-28 on the 686 of 1000 cached opposition goals with no on-target tag: the
// keeper's tag starts 11-12 s into the goal tag (2026 tagging) or 15 s (2025). Alone in
// 11-15.5 s it was the keeper 449 times, another player 15; 11-14 s missed the 2025 games.
const BEATEN_FROM = 11;
const BEATEN_TO = 15.5;

const inSpell = (s: Spell, t: number) => t >= s.from_s && (s.to_s === null || t < s.to_s);

/** Saves: the opposition's shots on target less one for each of their goals, which takes the
 *  shot nearest its ball going in from the on-target tags it touches. Null when the match tags
 *  no shots on target at all. */
function savesFrom(onTarget: { m: HudlMoment; p: { side: string } }[], shooterGoals: HudlMoment[], shooter: "ours" | "theirs" = "theirs"): number[] | null {
  if (!onTarget.length) return null;
  const usual = usualLength(onTarget.map(({ m }) => m));
  const shots = onTarget.filter(({ p }) => p.side === shooter).flatMap(({ m }) => shotsIn(m, usual).map(at => ({ m, at })));
  const scored = new Set<(typeof shots)[number]>();
  for (const g of [...new Map(shooterGoals.map(g => [g.id, g])).values()].sort((a, b) => a.time_s - b.time_s)) {
    const nearest = shots.filter(s => !scored.has(s) && touches(g, s.m))
      .sort((a, b) => Math.abs(a.at - ballInAt(g)) - Math.abs(b.at - ballInAt(g)))[0];
    if (nearest) scored.add(nearest);
  }
  return shots.filter(s => !scored.has(s)).map(s => s.at);
}

function distinct(names: string[]): string[] {
  const seen = new Map<string, string>();
  for (const n of names) if (!seen.has(codeKey(n))) seen.set(codeKey(n), n);
  return [...seen.values()];
}

type Base = { goals: (Omit<Goal, "scorer" | "confirmed" | "keeper" | "added"> & { ball_in_s?: number })[]; spells: Spell[]; saves: MatchSaves; players: string[] };

type Sided = { m: HudlMoment; p: Placed };

function sidedTags(moments: HudlMoment[], club: string | null): Sided[] {
  const place = codeSides(moments, club);
  return moments.map((m) => ({ m, p: place(m.category) }));
}

function goalTagsOf(sided: Sided[]): Sided[] {
  let goalTags = sided.filter(({ p }) => p.stem === "GOAL" && p.side !== "neutral");
  // As taggedScore: with no goal of ours placed, one unplaced "<side> GOAL" code is ours.
  if (!goalTags.some(({ p }) => p.side === "ours")) {
    const unplaced = [...new Set(sided.filter(({ m, p }) => p.side === "neutral" && / GOAL$/i.test(m.category.trim())).map(({ m }) => codeKey(m.category)))];
    if (unplaced.length === 1) goalTags = [...goalTags, ...sided.filter(({ m }) => codeKey(m.category) === unplaced[0]).map(({ m }) => ({ m, p: { side: "ours" as const, stem: "GOAL" } }))];
  }
  return goalTags;
}

const recordingEndOf = (moments: HudlMoment[]) => Math.max(0, ...moments.map(m => m.time_s + m.duration_s));

/** The END HALF tags between periods. A final END HALF ending with the recording closes the
 *  game, rather than opening an empty period. Its padded tail can overlap a final shot. */
function breaksOf(moments: HudlMoment[]): number[] {
  const end = recordingEndOf(moments);
  return moments.filter(m => /^END HALF$/i.test(m.category.trim()) && m.time_s + m.duration_s < end - 0.001)
    .map(m => m.time_s).sort((a, b) => a - b);
}

/** Owner request 2026-12-09: the match's periods (two halves, four quarters) from its END HALF
 *  tags, as [start, end] seconds; none when the match tags no break. */
export function matchPeriods(moments: HudlMoment[]): number[][] {
  const breaks = breaksOf(moments);
  if (!breaks.length) return [];
  const starts = [0, ...breaks], end = recordingEndOf(moments);
  return starts.map((s, i) => [s, starts[i + 1] ?? end]);
}

/** The match's shots on target, each once. An estimated one (spec 1420) is a count, not a shot anyone
 *  saw saved, so it is left out. */
const onTargetTags = <S extends { m: HudlMoment; p: { stem: string } }>(sided: S[]): S[] =>
  [...new Map(sided.filter(({ m, p }) => p.stem === "ON TARGET" && !isOnTargetEstimate(m)).map(s => [s.m.id, s])).values()];

/** When each keeper likely made a save: the other side's shots on target that were not one of
 *  its goals. `ours` are our keeper's saves. Null when the match tags no shots on target. */
export function saveTimesBySide(moments: HudlMoment[], club: string | null): { ours: number[] | null; theirs: number[] | null } {
  const sided = sidedTags(moments, club);
  const goalTags = goalTagsOf(sided);
  const onTarget = onTargetTags(sided);
  const goalsBy = (side: "ours" | "theirs") => goalTags.filter(({ p }) => p.side === side).map(({ m }) => m);
  return { ours: savesFrom(onTarget, goalsBy("theirs"), "theirs"), theirs: savesFrom(onTarget, goalsBy("ours"), "ours") };
}

function fromHudl(moments: HudlMoment[], club: string | null): Base {
  const players = moments.filter((m) => isPlayer(m.category));
  const sided = sidedTags(moments, club);
  const goalTags = goalTagsOf(sided);
  const goals = goalTags.map(({ m, p }) => {
    const ballIn = ballInAt(m);
    const near = players.map((pl) => ({ name: pl.category, gap: ballIn - touchAt(pl) }))
      .filter((x) => x.gap >= -NEAR_AFTER && x.gap <= NEAR_BEFORE)
      .sort((a, b) => nearness(a.gap) - nearness(b.gap));
    const ranked = players.map((pl) => ({ name: pl.category, s: overlap(pl, m) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
    return { id: m.id, side: p.side as "ours" | "theirs", time_s: m.time_s, ball_in_s: ballIn, candidates: distinct([...near, ...ranked].map((x) => x.name)) };
  }).sort((a, b) => a.time_s - b.time_s);
  // Keeper votes: our goal kicks (who starts just before the kick) and goalkeeper codes.
  const votes = [...new Map(sided.map(s => [s.m.id, s])).values()].filter(({ m, p }) => p.side !== "theirs" && (p.stem === "GOAL KICK" || /GOAL ?KEEPER/i.test(m.category)))
    .map(({ m, p }) => {
      const explicit = p.stem !== "GOAL KICK";
      const candidates = players.filter(pl => explicit ? touches(pl, m)
        : pl.time_s - m.time_s >= KICK_FROM && pl.time_s <= m.time_s && pl.time_s + pl.duration_s >= m.time_s);
      const distance = (pl: HudlMoment) => Math.abs(pl.time_s - m.time_s + KICK_LEAD);
      const weight = (pl: HudlMoment) => 1 / (1 + distance(pl));
      const strongest = Math.max(...candidates.map(weight));
      const names = distinct(candidates.map(pl => pl.category));
      const weights = Object.fromEntries(names.map(name => [codeKey(name), explicit ? 1
        : Math.max(...candidates.filter(pl => codeKey(pl.category) === codeKey(name)).map(weight)) / strongest]));
      return { at: m.time_s, explicit, names, weights };
    });
  // Keeper votes from the opposition's shots on target, and from their goals that carry no
  // on-target tag: the one player whose tag starts in the keeper's window. Two or more
  // there give no vote.
  const theirShots = sided.filter(({ p }) => p.side === "theirs" && p.stem === "ON TARGET").map(({ m }) => m);
  const bareGoals = goalTags.filter(({ m, p }) => p.side === "theirs" && !theirShots.some(s => touches(s, m))).map(({ m }) => m);
  const windowVote = (m: HudlMoment, from: number, to: number) => {
    const names = distinct(players.filter(pl => pl.time_s - m.time_s >= from && pl.time_s - m.time_s <= to).map(pl => pl.category));
    return names.length === 1 ? [{ at: ballInAt(m), explicit: false, names, weights: { [codeKey(names[0])]: 1 } }] : [];
  };
  const shotVotes = [...theirShots.flatMap(m => windowVote(m, SAVE_FROM, SAVE_TO)), ...bareGoals.flatMap(m => windowVote(m, BEATEN_FROM, BEATEN_TO))];
  votes.push(...shotVotes);
  const recordingEnd = recordingEndOf(moments);
  const breaks = breaksOf(moments);
  votes.push(...contextVotes(sided, players, breaks, recordingEnd));
  // Likely saves: their shots on target that were not one of their goals.
  const saves = { ...saveTimesBySide(moments, club), estimated: false };
  return { goals, spells: keeperSpells(votes, breaks), saves, players: distinct(players.map((p) => p.category)).sort((a, b) => a.localeCompare(b)) };
}

// Owner 2026-11-27: who is in goal shows in every tag, not only kicks and saves. How much
// more often each team code overlaps a keeper's tag than an outfield player's (log ratio),
// measured on the cached tags: 510 periods whose keeper the kicks and shots name, 8511
// keeper and 49752 outfield tags; codes seen 500+ times, rounded. Kicks, shots and goals
// are left out (they are votes of their own). Held out by match halves, a period whose
// keeper clears CONTEXT_MIN (score and lead) was right 261 times and wrong 12.
const CONTEXT_WEIGHTS: Record<string, number> = {
  "theirs:CHANCE": 1.1, "theirs:ATTACKING FREE KICK": 1.1, "theirs:PENALTY AREA ENTRY": 0.9,
  "theirs:CORNER": 0.7, "ours:DEFENSIVE THIRD ENTRY": 0.6, "theirs:ATTACKING THIRD ENTRY": 0.6,
  "theirs:CROSS": 0.6, "theirs:OFFSIDE": 0.4,
  "theirs:SET PIECE": -0.3, "ours:THROW": -0.4, "ours:FOUL": -0.4, "theirs:FOUL": -0.4,
  "ours:MIDFIELD THIRD ENTRY": -0.5, "ours:KICK OFF": -0.5, "ours:CHANCE": -0.7,
  "theirs:DEFENSIVE THIRD ENTRY": -0.8, "ours:PENALTY AREA ENTRY": -0.8, "ours:OFFSIDE": -0.8,
  "ours:CROSS": -1.0, "ours:ATTACKING THIRD ENTRY": -1.2, "ours:ATTACKING FREE KICK": -1.2, "ours:CORNER": -1.3,
};
const CONTEXT_MIN = 0.5;

/** One vote per period for the player whose tags read most like a keeper's, when clear. */
function contextVotes(sided: { m: HudlMoment; p: { side: string; stem: string } }[], players: HudlMoment[], breaks: number[], end: number) {
  const context = sided.flatMap(({ m, p }) => {
    const w = CONTEXT_WEIGHTS[`${p.side}:${p.stem}`];
    return w === undefined || isPlayer(m.category) ? [] : [{ from: m.time_s, to: m.time_s + m.duration_s, w }];
  }).sort((a, b) => a.from - b.from);
  if (!context.length) return [];
  const longest = Math.max(...context.map(c => c.to - c.from));
  const first = (t: number) => { let lo = 0, hi = context.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (context[mid].from < t) lo = mid + 1; else hi = mid; } return lo; };
  const tagScore = (pl: HudlMoment) => {
    const to = pl.time_s + pl.duration_s; let s = 0;
    for (let i = first(pl.time_s - longest); i < context.length && context[i].from < to; i++) if (context[i].to > pl.time_s) s += context[i].w;
    return s;
  };
  const edges = [0, ...new Set(breaks.filter(b => b > 0).sort((a, b) => a - b))];
  return edges.flatMap((from, i) => {
    const to = edges[i + 1] ?? end;
    const totals = new Map<string, { name: string; sum: number; n: number }>();
    for (const pl of players) {
      if (pl.time_s < from || pl.time_s >= to) continue;
      const t = totals.get(codeKey(pl.category)) ?? { name: pl.category, sum: 0, n: 0 };
      t.sum += tagScore(pl); t.n += 1; totals.set(codeKey(pl.category), t);
    }
    const ranked = [...totals.values()].map(t => ({ name: t.name, s: t.sum / t.n })).sort((a, b) => b.s - a.s);
    const [best, next] = ranked;
    if (!best || best.s < CONTEXT_MIN || best.s - (next?.s ?? 0) < CONTEXT_MIN) return [];
    return [{ at: (from + to) / 2, explicit: false, context: true, names: [best.name], weights: { [codeKey(best.name)]: 1 } }];
  });
}

// Spec 1450: Veo logs no save, so its shots, the ball going out and the restarts say which were likely saved.
const VEO_PLAY: Record<string, PlayEvent["kind"]> = { SHOT: "shot", GOAL: "goal", "CORNER KICK": "corner", "GOAL KICK": "goal_kick",
  "THROW IN": "restart", "FREE KICK": "restart", "KICK OFF": "restart", "OUT OF PLAY": "out" };
/** Veo logs every goal as a shot first (136 of 136 cached goals), so a side with a goal and no shot for
 *  it has shots missing, and what its opponents' keeper saved is not known. */
function veoSaves(events: VeoTeamEvent[]): MatchSaves {
  const saves = estimatedSaves(events.flatMap(e => VEO_PLAY[e.type] ? [{ kind: VEO_PLAY[e.type], side: e.side, time_s: e.time_s }] : []));
  const complete = (side: "own" | "opponent") => events.every(g => g.type !== "GOAL" || g.side !== side
    || events.some(e => e.type === "SHOT" && e.side === side && e.time_s >= g.time_s - GOAL_BEFORE_S && e.time_s <= g.time_s + GOAL_AFTER_S));
  const ours = saves && complete("opponent") ? saves.ours : null, theirs = saves && complete("own") ? saves.theirs : null;
  return { ours, theirs, estimated: Boolean(ours || theirs) };
}

/** A match the app analysed: its on-target estimate's shots that were not goals, so on target is always
 *  goals plus saves; or its on-target tags where it has those. */
export function appSaves(moments: HudlMoment[], club: string | null): MatchSaves {
  const sided = sidedTags(moments, club).filter(({ m }) => isOnTargetEstimate(m));
  if (!sided.length) return { ...saveTimesBySide(moments, club), estimated: false };
  const goals = new Set(goalTagsOf(sidedTags(moments, club)).map(({ m }) => `${m.id}${ESTIMATE_SUFFIX}`));
  const by = (side: "ours" | "theirs") => sided.filter(({ m, p }) => p.side === side && !goals.has(m.id)).map(({ m }) => m.time_s).sort((a, b) => a - b);
  const film = sided.some(({ m }) => m.id.endsWith(`${FILM_MARK}${ESTIMATE_SUFFIX}`));
  return { ours: by("theirs"), theirs: by("ours"), estimated: true, ...(film ? { film: true as const } : {}) };
}

/** How far the app's goal may be from Veo's and still be the same goal. */
const APP_SCORER_S = 20;

function fromVeo(data: VeoTeamData | null | undefined, app: MatchSaves | null, scorers: AppScorer[] = []): Base {
  const used = new Set<AppScorer>();
  const nearest = (t: number) => {
    const s = scorers.filter((x) => !used.has(x) && Math.abs(x.time_s - t) <= APP_SCORER_S).sort((a, b) => Math.abs(a.time_s - t) - Math.abs(b.time_s - t))[0];
    if (s) used.add(s);
    return s ? [s.name] : [];
  };
  const goals = (data?.events ?? []).filter((e) => e.type === "GOAL" && (e.side === "own" || e.side === "opponent"))
    .map((e) => ({ id: `t-${e.side}-goal-${Math.round(e.time_s * 1000)}`, side: e.side === "own" ? "ours" as const : "theirs" as const, time_s: e.time_s, candidates: [] as string[] }))
    .sort((a, b) => a.time_s - b.time_s)
    .map((g) => (g.side === "ours" ? { ...g, candidates: nearest(g.time_s) } : g));
  return { goals, spells: [], saves: app ?? veoSaves(data?.events ?? []), players: [] };
}

export function matchGoals(match: GoalsSource, club: string | null, entry?: GoalsEntry | null): MatchGoals {
  const base = match.source === "veo" || match.team_data ? fromVeo(match.team_data, match.saves ?? (match.source !== "veo" && match.moments?.length ? appSaves(match.moments, club) : null), match.scorers) : fromHudl(match.moments ?? [], club);
  const e = entry ?? EMPTY_ENTRY;
  const removed = new Set(e.removed);
  const listed = [
    ...base.goals.filter((g) => !removed.has(g.id)).map((g) => ({ ...g, added: false })),
    ...e.added.map((a) => ({ id: a.id, side: a.side, time_s: null, candidates: [], added: true })),
  ];
  const { spells, saves } = base, saveTimes = saves.ours;
  const estimate = saves.estimated ? { estimated: true as const } : {};
  const guessed = distinct(spells.map((s) => s.name)).map((name) => ({
    name, saves: saveTimes && saveTimes.filter((t) => spells.some((s) => codeKey(s.name) === codeKey(name) && inSpell(s, t))).length,
    conceded: 0, confirmed: false,
  }));
  const keepers: Keeper[] = e.keepers.length
    ? e.keepers.map((k) => k.saves === null && saves.estimated && e.keepers.length === 1
      ? { name: k.name, saves: saveTimes && saveTimes.length, conceded: 0, confirmed: true, ...estimate } : { name: k.name, saves: k.saves, conceded: 0, confirmed: true })
    : guessed.length ? guessed : [{ name: null, saves: saveTimes && saveTimes.length, conceded: 0, confirmed: false, ...estimate }];
  const byName = (n: string | null | undefined) => (n ? keepers.find((x) => x.name && codeKey(x.name) === codeKey(n)) : undefined);
  const unassignedSaves = !e.keepers.length && guessed.length && saveTimes
    ? saveTimes.filter(t => !spells.some(s => inSpell(s, t))).length : 0;
  const unknown: Keeper = { name: null, saves: unassignedSaves || null, conceded: 0, confirmed: false };
  const inGoalAt = (t: number | null) => (t === null ? undefined : spells.find((s) => inSpell(s, t))?.name);
  const goals: Goal[] = listed.map((g) => {
    if (g.side === "ours") {
      const own = e.scorers[g.id];
      return { ...g, scorer: own ?? g.candidates[0] ?? null, confirmed: own !== undefined, keeper: null };
    }
    // A list of names does not establish a changeover. Only one confirmed keeper
    // can be used without timing; unresolved goals belong to an unnamed row.
    const at = "ball_in_s" in g ? (g.ball_in_s ?? g.time_s) : g.time_s;
    const k = byName(e.beaten[g.id]) ?? byName(inGoalAt(at))
      ?? (e.keepers.length === 1 ? keepers[0] : keepers.find(k => k.name === null) ?? unknown);
    k.conceded += 1;
    return { ...g, scorer: null, confirmed: false, keeper: k.name };
  });
  if (unknown.conceded || unassignedSaves) keepers.push(unknown);
  const shown = keepers.filter((k) => k.confirmed || k.name !== null || k.conceded > 0 || k.saves !== null);
  return { goals, keepers: shown, players: base.players, spells, saves };
}

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

function tally(names: string[]): { name: string; goals: number }[] {
  const found = new Map<string, { name: string; goals: number }>();
  for (const name of names) {
    if (codeKey(name) === "OWN GOAL") continue;
    const t = found.get(codeKey(name)) ?? { name, goals: 0 };
    found.set(codeKey(name), { ...t, goals: t.goals + 1 });
  }
  return [...found.values()].sort((a, b) => b.goals - a.goals || a.name.localeCompare(b.name));
}

/** Match report lines (owner request 2026-11-17): who scored, the owner's scorer else the
 *  likely one, marked "(likely)" when none of that player's goals is confirmed; goals with
 *  no scorer at all as "N unknown". Keepers stay confirmed only. */
export function matchGoalLines(m: MatchGoals): { label: string; value: string }[] {
  const lines: { label: string; value: string }[] = [];
  const ours = m.goals.filter((g) => g.side === "ours");
  const scorers = tally(ours.flatMap((g) => (g.scorer ? [g.scorer] : [])));
  const sure = new Set(ours.filter((g) => g.confirmed && g.scorer).map((g) => codeKey(g.scorer!)));
  const unknown = ours.filter((g) => !g.scorer).length;
  if (scorers.length) lines.push({ label: "Scorers", value: [
    ...scorers.map((s) => `${s.goals > 1 ? `${s.name} ${s.goals}` : s.name}${sure.has(codeKey(s.name)) ? "" : " (likely)"}`),
    ...(unknown ? [`${unknown} unknown`] : []),
  ].join(", ") });
  const keepers = m.keepers.filter((k) => k.confirmed && k.name);
  if (keepers.length) lines.push({ label: keepers.length > 1 ? "Keepers" : "Keeper",
    value: keepers.map((k) => `${k.name}: ${k.saves !== null ? `${k.estimated ? "about " : ""}${count(k.saves, "save")}, ` : ""}${k.conceded} conceded`).join("; ") });
  return lines;
}

/** A season's top scorers (owner request 2026-11-17: the owner's scorer, else the likely
 *  one), how many of the goals counted are only likely, and how many of ours have no scorer. */
export function topScorers(matches: MatchGoals[], n = 3): { top: { name: string; goals: number }[]; likely: number; unnamed: number } {
  const ours = matches.flatMap((m) => m.goals.filter((g) => g.side === "ours"));
  const top = tally(ours.flatMap((g) => (g.scorer ? [g.scorer] : []))).slice(0, n);
  const inTop = new Set(top.map((s) => codeKey(s.name)));
  return {
    top,
    likely: ours.filter((g) => g.scorer && !g.confirmed && inTop.has(codeKey(g.scorer))).length,
    unnamed: ours.filter((g) => !g.scorer).length,
  };
}

export type GoalsEntries = Record<string, GoalsEntry>;

async function goalsRequest(init?: RequestInit): Promise<GoalsEntries> {
  const res = await fetch("/api/goals", { ...init, headers: { "Content-Type": "application/json" } });
  if (!res.ok) throw new Error("Could not save the goals");
  // Keep only well-formed entries, so an odd answer never breaks a match page.
  const body: unknown = await res.json();
  const ok = (e: unknown): e is GoalsEntry => typeof e === "object" && e !== null
    && ["scorers", "beaten"].every((k) => typeof (e as Record<string, unknown>)[k] === "object" && (e as Record<string, unknown>)[k] !== null)
    && ["added", "removed", "keepers"].every((k) => Array.isArray((e as Record<string, unknown>)[k]));
  return typeof body === "object" && body !== null ? Object.fromEntries(Object.entries(body).filter(([, e]) => ok(e))) : {};
}

export function useGoalEntries() {
  return useQuery<GoalsEntries>({ queryKey: ["goal-entries"], queryFn: () => goalsRequest(), retry: false, staleTime: 60_000 });
}

/** Save the owner's goals and keepers for a match; null clears them (back to the guess). */
export function useSaveGoals() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, entry }: { id: string; entry: GoalsEntry | null }) =>
      goalsRequest({ method: "PUT", body: JSON.stringify({ match_id: id, entry }) }),
    onSuccess: (data) => qc.setQueryData(["goal-entries"], data),
  });
}
