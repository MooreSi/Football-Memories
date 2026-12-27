import { CREDIT_LABEL, NO_TOTAL } from "../../player/CreditsTable";
import type { CreditKey } from "../../../lib/playerCredits";
import type { MatchPlayers } from "../matchPlayers";

/** One thing measured for each player (spec 1630). `known` says how much of it the app could give to somebody. */
export type Stat = { key: string; label: string; of: (player: string) => number; say: (v: number) => string; note: string; credit?: CreditKey };
const whole = (v: number) => String(Math.round(v));
const LEAST_S = 300;

const CREDITS: CreditKey[] = ["goals", "shots", "onTarget", "assists", "chances", "passes", "received", "crosses", "finalThird", "won", "saves"];
const NOTES: Partial<Record<CreditKey, string>> = {
  onTarget: "An estimate: goals, and shots that look saved on the film", assists: "The last pass before a goal, when it found the scorer",
  chances: "The last pass before a shot, when it found whoever shot", won: "The first touch that took the ball from the other team, in open play" };

export function statsOf(found: MatchPlayers): Stat[] {
  const { credits, movement } = found, line = new Map(credits.lines.map(l => [l.player, l]));
  // Somebody followed for a minute or two has no pace worth comparing.
  const moved = (player: string) => { const m = movement.get(player); return m && m.seconds >= LEAST_S ? m : null; };
  const counts = CREDITS.map((key): Stat => { const c = credits[key];
    return { key, credit: key, label: CREDIT_LABEL[key], of: p => line.get(p)?.[key].length ?? 0, say: whole,
      note: [NOTES[key], NO_TOTAL.has(key) ? null : `Player known for ${c.credited} of ${c.all}`].filter(Boolean).join(". ") }; });
  return [...counts,
    { key: "pace", label: "Metres a minute", of: p => { const m = moved(p); return m ? m.distance_m / m.seconds * 60 : 0; }, say: whole, note: "How far each covered a minute, while the app was sure who it was" },
  ];
}
/** Everybody with anything to show, the goalkeeper first and then by the app's number. */
export const playersOf = (found: MatchPlayers): string[] =>
  [...found.tags.keys()].filter(p => found.credits.lines.some(l => l.player === p) || (found.movement.get(p)?.seconds ?? 0) >= LEAST_S).sort((a, b) => found.tags.get(a)! - found.tags.get(b)!);
/** The players level at the top of a stat; none when it is nobody's, or more than three share it. */
export function leaders(stat: Stat, players: string[]): string[] {
  const top = Math.max(0, ...players.map(stat.of)), held = players.filter(p => stat.of(p) === top);
  return top > 0 && held.length <= 3 ? held : [];
}
