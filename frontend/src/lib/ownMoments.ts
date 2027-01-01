import { nextTarget } from "./milestones";
import { nameKey } from "./matchPlayerNames";
import { sameName, type KeptMoment } from "./namedPlayer";
import type { CreditKey } from "./playerCredits";
import { VEO_MATCH_LIMIT } from "./reelSource";

/* Spec 1920: My Player's panels for a player filmed on Veo, from the moments the server keeps for each analysed match. */

/** One analysed match and the player's own moments in it. `record`: its page. `date`: ISO, or empty when the title has none. */
export type OwnMatchMoments = { id: string; record: string; date: string; season: string; club: string; opponent: string; poster?: string | null; seconds: number; moments: KeptMoment[];
  /** The match's names and its players run, to say who a pass went to. */ names: Record<string, string>; run: string };
export type OwnMoment = KeptMoment & { match: OwnMatchMoments };

/** What a moment is called, and how good a memory it is (0: never a top moment). A save is a guess until somebody has checked it. */
const RANK: Partial<Record<CreditKey, number>> = { goals: 6, assists: 5, chances: 3, shots: 2 };
const rank = (m: KeptMoment) => m.k === "shots" && m.on ? 4 : RANK[m.k] ?? 0;
export const MOMENT_LABEL: Record<CreditKey, string> = { goals: "Goal", assists: "Assist", shots: "Shot", onTarget: "Shot on target", chances: "Chance made", passes: "Pass", received: "Pass received",
  crosses: "Cross", finalThird: "Into the final third", won: "Ball won", saves: "Save",
  tackles: "Tackle", interceptions: "Interception" };
export const momentLabel = (m: KeptMoment): string => m.k === "shots" && m.on ? MOMENT_LABEL.onTarget : MOMENT_LABEL[m.k];
export const momentLink = (m: OwnMoment): string => `/analysed/${encodeURIComponent(m.match.record)}?t=${Math.floor(m.t)}`;

/** One attack is one clip: the goal, not its shot and its pass as well. */
const SAME_MOVE_S = 8;
function moves(moments: KeptMoment[]): KeptMoment[] {
  const out: KeptMoment[] = [];
  for (const m of moments.filter(m => rank(m) > 0).sort((a, b) => rank(b) - rank(a) || a.t - b.t)) if (!out.some(o => Math.abs(o.t - m.t) <= SAME_MOVE_S)) out.push(m);
  return out;
}

export function topMoments(matches: OwnMatchMoments[], limit: number): OwnMoment[] {
  const all = matches.flatMap(match => moves(match.moments).map(m => ({ ...m, match }))).sort((a, b) => rank(b) - rank(a) || b.match.date.localeCompare(a.match.date) || a.t - b.t);
  const seen = new Set<string>(), firsts = all.filter(m => !seen.has(m.match.id) && seen.add(m.match.id));
  return [...firsts, ...all.filter(m => !firsts.includes(m))].slice(0, limit);
}

/** The ids of a match's best bits, in the order they happened. `checked`: the saves somebody watched and said were his. */
export function bestBits(match: OwnMatchMoments, checked: ReadonlySet<string> = new Set()): string[] {
  const saves = match.moments.filter(m => m.k === "saves" && m.id && checked.has(m.id));
  const chosen = [...moves(match.moments), ...saves].filter(m => m.id).sort((a, b) => rank(b) - rank(a)).slice(0, VEO_MATCH_LIMIT);
  return [...new Set(chosen.sort((a, b) => a.t - b.t).map(m => m.id!))];
}

export const countOf = (match: OwnMatchMoments, key: CreditKey): number => key === "onTarget" ? match.moments.filter(m => m.on).length : match.moments.filter(m => m.k === key).length;
const byDate = (a: OwnMatchMoments, b: OwnMatchMoments) => a.date.localeCompare(b.date);
const oneDecimal = (n: number) => Math.round(n * 10) / 10;

export type Progress = { points: { match: OwnMatchMoments; value: number }[]; average: number };
/** A count match by match, oldest first, and the player's own average. "minutes" is the time on the pitch. */
export function progress(matches: OwnMatchMoments[], key: CreditKey | "minutes"): Progress {
  const points = [...matches].sort(byDate).map(match => ({ match, value: key === "minutes" ? Math.round(match.seconds / 60) : countOf(match, key) }));
  return { points, average: points.length ? oneDecimal(points.reduce((n, p) => n + p.value, 0) / points.length) : 0 };
}

const TOLD: [CreditKey, string, string][] = [["goals", "goal", "goals"], ["assists", "assist", "assists"], ["saves", "save", "saves"], ["shots", "shot", "shots"], ["chances", "chance made", "chances made"],
  ["passes", "pass", "passes"], ["crosses", "cross", "crosses"], ["won", "ball won", "balls won"]];
const listed = (parts: string[]) => parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0] ?? "";
const longDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

export type OwnSeason = { season: string; matches: number; minutes: number; totals: Record<CreditKey, number>; text: string };
export function ownSeasons(matches: OwnMatchMoments[], first: string): OwnSeason[] {
  return [...new Set(matches.map(m => m.season))].sort().reverse().map(season => {
    const of = matches.filter(m => m.season === season);
    const totals = Object.fromEntries((Object.keys(MOMENT_LABEL) as CreditKey[]).map(k => [k, of.reduce((n, m) => n + countOf(m, k), 0)])) as Record<CreditKey, number>;
    const told = TOLD.filter(([k]) => totals[k] > 0), games = `${of.length} ${of.length === 1 ? "match" : "matches"} the app analysed`;
    const text = [told.length ? `${first} has ${listed(told.map(([k, one, many]) => `${totals[k]} ${totals[k] === 1 ? one : many}`))} in ${games}.` : `${first} was seen in ${games}, with nothing counted yet.`];
    if (told.length && of.length > 1) {
      const [key, , many] = told[0], best = [...of].sort((a, b) => countOf(b, key) - countOf(a, key) || b.date.localeCompare(a.date))[0];
      text.push(`The best of them for ${many}: ${countOf(best, key)} against ${best.opponent}${best.date ? ` on ${longDate(best.date)}` : ""}.`);
    }
    return { season, matches: of.length, minutes: Math.round(of.reduce((n, m) => n + m.seconds, 0) / 60), totals, text: text.join(" ") };
  });
}

export type PassedTo = { who: string; passes: number; matches: number };
/** Who the player's passes found. A named player is one person in every match; a shirt only within its team. Unread shirts are left out. */
export function passedTo(matches: OwnMatchMoments[], limit = 8): PassedTo[] {
  const several = new Set(matches.map(m => m.club)).size > 1, found: (PassedTo & { club: string | null; seen: Set<string> })[] = [];
  for (const match of matches) for (const { to } of match.moments) if (to) {
    const name = match.names[nameKey(to, match.run)]?.trim();
    if (!name && to.startsWith("x")) continue;
    const club = name ? null : match.club, who = name || `${to === "gk" ? "Goalkeeper" : `Shirt ${to}`}${several ? `, ${match.club}` : ""}`;
    let entry = found.find(f => f.club === club && (name ? sameName(f.who, name) : f.who === who));
    if (!entry) found.push(entry = { who, club, passes: 0, matches: 0, seen: new Set() });
    entry.passes++; entry.seen.add(match.id);
  }
  return found.map(({ who, passes, seen }) => ({ who, passes, matches: seen.size })).sort((a, b) => b.passes - a.passes || a.who.localeCompare(b.who)).slice(0, limit);
}

export type OwnMilestone = { label: string; value: number; next: number; fraction: number };
const MILESTONES: [string, CreditKey][] = [["Goals", "goals"], ["Assists", "assists"], ["Saves", "saves"], ["Shots on target", "onTarget"], ["Chances made", "chances"], ["Passes", "passes"], ["Balls won", "won"]];
export function ownMilestones(matches: OwnMatchMoments[]): OwnMilestone[] {
  const counts: [string, number][] = [["Matches", matches.length], ...MILESTONES.map(([label, k]): [string, number] => [label, matches.reduce((n, m) => n + countOf(m, k), 0)])];
  return counts.filter(([, value]) => value > 0).map(([label, value]) => { const next = nextTarget(value); return { label, value, next, fraction: value / next }; });
}
