import type { TrialMatch } from "../api/analysedMatches";
import type { HudlMatch } from "../api/hudl";
import type { VeoMatch } from "../api/veo";
import { appMatchStats } from "./appMatchStats";
import { hudlPeriods, veoPeriods } from "./broadcast";
import { commentaryFacts, type CommentaryFacts, type FactsInput } from "./commentaryFacts";
import { appSaves, type GoalsEntries, matchGoals, matchPeriods } from "./goals";
import { fixtureHome, fixtureParts } from "./hudlFixture";
import { hudlTeamStats } from "./hudlTeamStats";
import { keepingOf, withKeepingRows } from "./keeping";
import { hudlStatEvents, veoStatEvents } from "./matchStats";
import { type Corrections, matchScore } from "./matchScore";
import type { Minutes } from "./playerMinutes";
import { teamSplit } from "./veoTeamSplit";

/** Spec 1590: what each kind of match gives its AI commentary. The match pages and the background
 *  keeper both build it here, so a commentary written by itself is the one the page would ask for.
 *  `matchId` is where it is kept: a Veo match and its analysed page share one. */
export type CommentaryInput = Omit<FactsInput, "goals" | "minutes" | "match"> & { matchId: string; match: FactsInput["match"] & { id: string } };

export function hudlCommentary(match: HudlMatch, club: string | null, corrections: Corrections | undefined): CommentaryInput {
  const moments = match.moments ?? [];
  return { matchId: match.id, source: "hudl", match, club, rows: hudlTeamStats(moments, club), events: hudlStatEvents(moments, club),
    halves: matchPeriods(moments), periods: hudlPeriods(moments), score: matchScore(match, club, corrections), ageGroup: match.age_group,
    ours: fixtureHome(match.title, club) || "Us", theirs: fixtureParts(match.title, club)?.opponent ?? "Opposition" };
}

export function veoCommentary(match: VeoMatch, team: string | null, trial: TrialMatch | undefined, entries: GoalsEntries | undefined): CommentaryInput {
  // With no Veo team set, the title's home side, never "Us": the commentary is prose.
  const names = { ours: team || fixtureHome(match.title, null) || "Us", theirs: fixtureParts(match.title, team)?.opponent ?? "Opponent" };
  const common = { club: null, halves: match.halves, periods: veoPeriods(match.halves, match.team_data?.events), score: match.score ?? null, ageGroup: match.age_group, ...names };
  if (trial) {
    const app = appMatchStats(trial.moments ?? [], trial.team ?? "Us", match.halves, match.duration_s, match.team_data?.events);
    return { ...common, matchId: trial.id, source: "app", match: { ...match, saves: appSaves(trial.moments ?? [], trial.team ?? "Us") }, rows: app.rows, events: app.events };
  }
  return { ...common, matchId: match.id, source: "veo", match, rows: withKeepingRows(teamSplit(match.team_data), keepingOf(matchGoals(match, null, entries?.[match.id]))),
    events: veoStatEvents(match.team_data?.events ?? []) };
}

export function analysedCommentary(trial: TrialMatch): CommentaryInput {
  const { record } = trial, team = record.match.team ?? fixtureHome(record.title, null) ?? "Us";
  const app = appMatchStats(trial.moments ?? [], record.match.team ?? "Us", record.match.halves, record.match.duration_s, record.match.provider === "hudl" ? undefined : record.match.team_data?.events);
  return { matchId: trial.id, source: "app", match: trial, club: team, rows: app.rows, events: app.events, halves: record.match.halves,
    periods: veoPeriods(record.match.halves, record.match.team_data?.events), score: trial.score ?? null, ageGroup: record.match.age_group,
    ours: team, theirs: fixtureParts(record.title, team)?.opponent ?? "Opponent" };
}

/** The facts as the match page would send them. */
export const factsOf = (input: CommentaryInput, entries: GoalsEntries | undefined, minutes: Minutes): CommentaryFacts =>
  commentaryFacts({ ...input, goals: matchGoals(input.match, input.club, entries?.[input.match.id]), minutes });
