import { type LabRow } from "./playerLab";
import { type LabRole } from "./playerLabTrends";
import { goalkeeperPosition } from "./playerRecords";

/** Owner request 2026-12-04: the new admin-only Player Lab groups metrics the way a coach
 *  reads them, and keepers get goalkeeping first without attacking or dribbling numbers. */
export type LabGroupKey = "attacking" | "possession" | "defending" | "goalkeeping" | "onTheBall";
export type LabGroup = { key: LabGroupKey; label: string; metrics: string[] };

const ATTACKING: LabGroup = { key: "attacking", label: "Attacking", metrics: ["goals", "assists", "shots", "shotAttempts", "shotAccuracy", "conversion", "keyPasses", "chances", "crosses", "attacking1v1", "finishing", "penaltiesScored", "offsides"] };
const POSSESSION: LabGroup = { key: "possession", label: "Possession", metrics: ["passes", "passAttempts", "passCompleted", "passAccuracy", "receiving", "successfulDribbles", "dribbleAttempts", "dribbleSuccess", "dribbling", "ballProtection", "foulsWon", "possessionLost"] };
const DEFENDING: LabGroup = { key: "defending", label: "Defending", metrics: ["tackles", "interceptions", "blocks", "clearances", "regains", "defensiveActions", "defensive1v1", "defensiveWins", "defensiveSuccess", "fouls", "foulsConceded"] };
const GOALKEEPING: LabGroup = { key: "goalkeeping", label: "Goalkeeping", metrics: ["saves", "savePercentage", "conceded", "faced", "cleanSheets", "penaltiesSaved"] };
const ON_THE_BALL: LabGroup = { key: "onTheBall", label: "On the ball", metrics: ["passes", "passAttempts", "passCompleted", "passAccuracy", "receiving", "clearances", "goals", "assists"] };

export const groupsFor = (role: LabRole): LabGroup[] => role === "keeper" ? [GOALKEEPING, ON_THE_BALL] : [ATTACKING, POSSESSION, DEFENDING];

/** The group to open on: goalkeeping for keepers, then by the position's wording. */
export function defaultGroup(role: LabRole, position: string | null): LabGroupKey {
  if (role === "keeper") return "goalkeeping";
  const p = position?.trim() ?? "";
  if (/back|defen|half|sweeper|^(CB|LB|RB|LWB|RWB|D)$/i.test(p)) return "defending";
  if (/mid|^(CM|CDM|DM|CAM|AM|LM|RM)$/i.test(p)) return "possession";
  return "attacking";
}

/** In goal for a match: a keeper position for it, or a keeper record (saves or conceded). */
export const inGoal = (r: LabRow) => goalkeeperPosition(r.position) || r.stats.saves?.value != null || r.stats.conceded?.value != null;

export const roleSplit = (rows: LabRow[]) => ({ keeper: rows.filter(inGoal).length, outfield: rows.filter(r => !inGoal(r)).length });

/** The matches played in the chosen role; every match when there are none. */
export function roleRows(rows: LabRow[], role: LabRole): LabRow[] {
  const scoped = rows.filter(r => inGoal(r) === (role === "keeper"));
  return scoped.length ? scoped : rows;
}
