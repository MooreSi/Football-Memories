import type { HudlMoment } from "../api/hudl";
import { hudlTeamStats } from "./hudlTeamStats";
import { momentum, type Minute } from "./insights";
import { hudlStatEvents, type SaveTimes, type StatEvent } from "./matchStats";
import { saveTimesBySide } from "./goals";
import { GOAL_AFTER_S, GOAL_BEFORE_S } from "./onTargetEstimate";
import { territory, type Territory } from "./territory";
import { withVeoAttempts, type TeamRow, type VeoTeamEvent } from "./veoTeamSplit";

/* Owner request 14 December 2026: a Veo match the app analysed shows its match stats and momentum as
 * a Hudl match does, from the app's analytics. `moments` are the analytics as Hudl tags
 * (appHudlMoments: "<club> CHANCE", "OPP CORNER", each part's time on the ball), so every number goes
 * through the same functions as a Hudl match's. The analytics carry no END HALF tag, so the momentum
 * breaks at Veo's half-time.
 *
 * Spec 1410 (owner, 22 December 2026): the momentum bar has the same moments as a Hudl match's: the app's
 * third and penalty area entries with Veo's own shots and goals as the chances and goals. Veo's
 * events must have the teams the right way round first (`withCorrectedSides`). */

export type AppMatchStats = {
  rows: TeamRow[]; events: StatEvent[]; flow: { minutes: Minute[]; halves: number[] };
  saves: SaveTimes; territory: Territory | null;
};

/** Every goal of the app's has its own shot beside it; the charts count a goal as an attempt already. */
const goalsOnce = (events: StatEvent[]): StatEvent[] => events.filter(e => e.kind !== "attempt"
  || !events.some(g => g.kind === "goal" && g.side === e.side && e.time_s >= g.time_s - GOAL_BEFORE_S && e.time_s <= g.time_s + GOAL_AFTER_S));

export function appMatchStats(moments: HudlMoment[], club: string, halves: number[][] | undefined, duration_s?: number, events?: VeoTeamEvent[]): AppMatchStats {
  return {
    rows: hudlTeamStats(moments, club),
    events: goalsOnce(hudlStatEvents(moments, club)),
    flow: { minutes: momentum(withVeoAttempts(moments, club, events?.filter(e => e.time_s >= (halves?.[0]?.[0] ?? 0))), club, duration_s).minutes, halves: (halves ?? []).slice(0, -1).map(h => h[1]) },
    saves: saveTimesBySide(moments, club),
    territory: territory(moments, club),
  };
}
