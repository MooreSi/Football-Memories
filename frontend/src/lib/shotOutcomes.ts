/* Spec 1450 (owner, 22 December 2026): "for veo matches do you have the analytics ... to capture shots
 * saved, shots faced etc. for both teams?" Veo logs shots, goals, the ball going out and the restarts,
 * with the team, but never a save; the app's analytics are the same kinds. So each shot that was not a
 * goal gets the chance that it was on target, which for a shot that was not a goal means saved.
 *
 * The shares are from 230 of Veo's own shots in 14 matches, judged from pictures by readers who were not
 * told what followed (four readers agreed on saved or not 88% of the time; on Hudl shots with known answers
 * a reader called 1 miss in 10 saved, and 7 saves in 9). Each share is pulled a little towards the one
 * Hudl's tags give (2,700 shots): Hudl's order holds for Veo, but Veo's shots are saved more often. Each
 * match counted with the shares of the others: off by 1.1 a team, within 2 for 82%, neither high nor low. */

export type Side = "own" | "opponent";
export type PlayEvent = { kind: "shot" | "goal" | "corner" | "goal_kick" | "restart" | "out"; side: Side | null; time_s: number;
  /** Spec 1460: the chance the shot was saved as read on the film. It stands before what followed. */
  saved?: number };
export type SavedChance<E extends PlayEvent = PlayEvent> = { side: Side; time_s: number; chance: number; event: E };

const NEXT_S = 45;
/** A goal takes one shot of its team: the nearest this long before it (or just after). */
export const GOAL_BEFORE_S = 10, GOAL_AFTER_S = 3;
/** With no word of when the ball went out (spec 1420's shares, its restart within 30 s). */
const UNTIMED = { corner: 0.53, goal_kick: 0.14, other: 0.51 }, UNTIMED_NEXT_S = 30;

/** The share saved by the restart and how soon the ball went out (null: it stayed in play). */
function timedShare(next: "corner" | "goal_kick" | "other", out: number | null): number {
  if (next === "goal_kick") return out === null || out >= 5 ? 0.6 : out < 2 ? 0.1 : 0.3;
  if (out === null) return 0.75;
  if (next === "corner") return out < 1 ? 0.33 : 0.48;
  return out < 3 ? 0.35 : 0.65;
}

/** Every shot that was not a goal, by the side that shot, with the chance that it was saved. */
export function savedChances<E extends PlayEvent>(events: E[]): SavedChance<E>[] {
  const sorted = [...events].sort((a, b) => a.time_s - b.time_s);
  const shots = sorted.filter((e): e is E & { side: Side } => e.kind === "shot" && e.side !== null);
  const scored = new Set<PlayEvent>();
  for (const g of sorted.filter(e => e.kind === "goal")) {
    const own = shots.filter(s => s.side === g.side && !scored.has(s) && s.time_s >= g.time_s - GOAL_BEFORE_S && s.time_s <= g.time_s + GOAL_AFTER_S)
      .sort((a, b) => Math.abs(a.time_s - g.time_s) - Math.abs(b.time_s - g.time_s))[0];
    if (own) scored.add(own);
  }
  const timed = sorted.some(e => e.kind === "out");
  return shots.filter(s => !scored.has(s)).map(s => {
    if (s.saved !== undefined) return { side: s.side, time_s: s.time_s, chance: s.saved, event: s };
    const next = sorted.find(e => (e.kind === "corner" || e.kind === "goal_kick" || e.kind === "restart") && e.time_s > s.time_s && e.time_s <= s.time_s + (timed ? NEXT_S : UNTIMED_NEXT_S));
    const kind = next?.kind === "goal_kick" && next.side !== s.side ? "goal_kick" : next?.kind === "corner" && next.side === s.side ? "corner" : "other";
    if (!timed) return { side: s.side, time_s: s.time_s, chance: UNTIMED[kind], event: s };
    const out = sorted.find(e => e.kind === "out" && e.time_s >= s.time_s && e.time_s < s.time_s + 10);
    return { side: s.side, time_s: s.time_s, chance: timedShare(kind, out ? out.time_s - s.time_s : null), event: s };
  });
}

/** One side's shots likeliest to have been saved, up to the number expected, in time order. */
export function likelySaved<E extends PlayEvent>(events: E[], shooter: Side): E[] {
  const shots = savedChances(events).filter(c => c.side === shooter);
  const expected = Math.round(shots.reduce((n, c) => n + c.chance, 0));
  return shots.sort((a, b) => b.chance - a.chance || a.time_s - b.time_s).slice(0, expected).map(c => c.event).sort((a, b) => a.time_s - b.time_s);
}

/** When each keeper likely saved (`ours`: our keeper, from the opposition's shots). Null where no shot
 *  was logged. */
export function estimatedSaves(events: PlayEvent[]): { ours: number[]; theirs: number[] } | null {
  if (!events.some(e => e.kind === "shot")) return null;
  const by = (shooter: Side) => likelySaved(events, shooter).map(e => e.time_s);
  return { ours: by("opponent"), theirs: by("own") };
}
