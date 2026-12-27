import type { HudlMoment } from "../api/hudl";
import { possession } from "./insights";
import { ON_TARGET_ESTIMATED } from "./onTargetEstimate";
import { teamProfile } from "./matchProfile";
import type { TeamRow } from "./veoTeamSplit";

// Owner request 2026-11-15: a Hudl match's team stats, as on a Veo match. Each row is a
// tag stem both sides use ("ASTON VILLA CORNER" / "OPPOSITION CORNER"), counted per side.
// A row may count more than one stem: a throw-in is "THROW" or "THROW IN" (the app's analytics and
// some Hudl codings say THROW IN).
const ROWS: [string | string[], string][] = [
  ["GOAL", "Goals"], ["CHANCE", "Chances"], ["ON TARGET", "On target"], [ON_TARGET_ESTIMATED.toUpperCase(), ON_TARGET_ESTIMATED],
  // Spec 1870: from the app's analytics (a club that codes them has them too).
  ["ASSIST", "Assists"], ["KEY PASS", "Chances made"], ["BALL WON", "Balls won"],
  ["PENALTY AREA ENTRY", "Penalty area entries"], ["ATTACKING THIRD ENTRY", "Attacking third entries"],
  ["CROSS", "Crosses"], ["CORNER", "Corners"], ["FREE KICK", "Free kicks"], ["FOUL", "Fouls"],
  [["THROW", "THROW IN"], "Throw-ins"], ["GOAL KICK", "Goal kicks"],
];

export function hudlTeamStats(moments: HudlMoment[], club: string | null): TeamRow[] {
  const axes = new Map(teamProfile(moments, club).axes.map(a => [a.name.toUpperCase(), a]));
  const rows: TeamRow[] = [];
  const share = possession(moments, club);
  if (share) rows.push({ label: "Possession %", own: share.oursPct, opponent: share.theirsPct });
  for (const [stems, label] of ROWS) {
    const found = [stems].flat().flatMap(stem => axes.get(stem) ?? []);
    const own = found.reduce((n, a) => n + a.ours, 0), opponent = found.reduce((n, a) => n + a.theirs, 0);
    if (own + opponent > 0) rows.push({ label, own, opponent });
  }
  return rows;
}
