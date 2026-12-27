import type { TrialMatch } from "../api/analysedMatches";
import { appMatchStats } from "./appMatchStats";
import { matchGoals, type GoalsEntry } from "./goals";
import { keepingOf, withKeepingRows } from "./keeping";
import type { Territory } from "./territory";
import type { TeamRow } from "./veoTeamSplit";

/** Spec 1850: an analysed match's stats as its own page counts them, for the Stats page and a reel's stats card. */
export function trialStats(trial: TrialMatch, entry?: GoalsEntry): { rows: TeamRow[]; territory: Territory | null } {
  const { match } = trial.record, club = match.team ?? "Us";
  const app = appMatchStats(trial.moments ?? [], club, match.halves, match.duration_s, match.provider === "hudl" ? undefined : match.team_data?.events);
  return { rows: withKeepingRows(app.rows, keepingOf(matchGoals(trial, club, entry))), territory: app.territory };
}
