import type { Axis, Kind } from "./matchProfile";
import type { Territory } from "./territory";
import { ON_TARGET_ESTIMATED } from "./onTargetEstimate";
import type { TeamRow } from "./veoTeamSplit";

/** Spec 1160: which points the Library's Match Profile radar shows. Each source has a
 *  fixed order of situations that say how a match went; a match shows the ones it has
 *  tagged, up to six. Counting tags alone put throw-ins and build-up thirds on nearly
 *  every Hudl radar (measured on 243 matches, 2026-12-08). */

const MAX = 6;
const MIN = 3;

// Busy codes that say little about who played better: the ball going out, restarts after
// a goal or a miss, and build-up volume that retells possession.
const LOW_SIGNAL = /(?:^|\s)(?:THROW(?:[ -]INS?)?|GOAL KICKS?|KICK OFFS?|MIDFIELD THIRD ENTRY|DEFENSIVE THIRD ENTRY|OUT OF PLAY)$/i;

// Goals come last: the score is already in the hero, so they fill a gap left by On target.
// Owner request 2026-12-08: Territory (where the game was played) replaced Corner, which
// tracked results least of the points measured (interface domain README).
const HUDL = ["POSSESSION", "ATTACKING THIRD ENTRY", "PENALTY AREA ENTRY", "CHANCE", "ON TARGET", "TERRITORY", "GOAL"];
// Fouls mirror the other side's free kicks and missed shots are attempts minus goals.
const VEO = ["Goals", "Attempts", ON_TARGET_ESTIMATED, "Corners", "Free kicks", "Penalties"];

const any = (a: Axis) => a.ours + a.theirs > 0;

/** Hudl axes (teamProfile, busiest first) in the radar's order, with the match's territory
 *  when it has third entries. When a club codes
 *  differently and fewer than three known situations are tagged, the busiest other codes
 *  fill in, still without the low-signal ones. */
export function hudlRadar(axes: Axis[], territory: Territory | null = null): Axis[] {
  // Ours is the share of time the ball was in their third, theirs the share in ours.
  const place = territory ? [{ name: "Territory", ours: territory.theirsPct, theirs: territory.oursPct, unit: "%" as const }] : [];
  const known = HUDL.map((stem) => (stem === "TERRITORY" ? place[0] : axes.find((a) => a.name.toUpperCase() === stem || (stem === "ON TARGET" && a.name === ON_TARGET_ESTIMATED))))
    .filter((a): a is Axis => !!a && any(a));
  if (known.length >= MIN) return known.slice(0, MAX);
  const rest = axes.filter((a) => any(a) && !known.includes(a) && !LOW_SIGNAL.test(a.name));
  return [...known, ...rest].slice(0, MAX);
}

/** Veo's team stats (teamSplit) that go on the radar, own v opponent. */
export function veoRadar(rows: TeamRow[]): Axis[] {
  return VEO.flatMap((label) => rows.filter((r) => r.label === label && r.own + r.opponent > 0))
    .map((r) => ({ name: r.label, ours: r.own, theirs: r.opponent }));
}

/** A radar without sides (most frequent first): the same low-signal codes left out. */
export function radarKinds(kinds: Kind[]): Kind[] {
  return kinds.filter((k) => !LOW_SIGNAL.test(k.name.trim())).slice(0, MAX);
}
