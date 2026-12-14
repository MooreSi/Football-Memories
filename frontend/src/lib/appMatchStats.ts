import type { HudlMoment } from "../api/hudl";
import { hudlTeamStats } from "./hudlTeamStats";
import { momentum, type Minute } from "./insights";
import { hudlStatEvents, type SaveTimes, type StatEvent } from "./matchStats";
import { saveTimesBySide } from "./goals";
import { territory, type Territory } from "./territory";
import type { TeamRow } from "./veoTeamSplit";

/* Owner request 14 December 2026: a Veo match the app analysed shows its match stats and momentum as
 * a Hudl match does, from the app's analytics. `moments` are the analytics as Hudl tags
 * (appHudlMoments: "<club> CHANCE", "OPP CORNER", each part's time on the ball), so every number goes
 * through the same functions as a Hudl match's. The analytics carry no END HALF tag, so the momentum
 * breaks at Veo's half-time. */

export type AppMatchStats = {
  rows: TeamRow[]; events: StatEvent[]; flow: { minutes: Minute[]; halves: number[] };
  saves: SaveTimes; territory: Territory | null;
};

export function appMatchStats(moments: HudlMoment[], club: string, halves: number[][] | undefined, duration_s?: number): AppMatchStats {
  return {
    rows: hudlTeamStats(moments, club),
    events: hudlStatEvents(moments, club),
    flow: { minutes: momentum(moments, club, duration_s).minutes, halves: (halves ?? []).slice(0, -1).map(h => h[1]) },
    saves: saveTimesBySide(moments, club),
    territory: territory(moments, club),
  };
}
