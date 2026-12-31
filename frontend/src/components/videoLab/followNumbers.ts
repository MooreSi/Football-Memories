import type { FilmPeople } from "./filmPeople";
import type { TagSeen } from "./squadNumbers";
import type { PitchPerson } from "./veoPitch";

/**
 * App spec 1700: the numbers on the people in the match video, through a whole part.
 *
 * Which whole-pitch track a person in the picture is on is worked out moment by moment, and where players are close
 * it jumps to a neighbour and back many times a minute. The person in the picture plainly goes on, so their number does:
 * it changes when the evidence for somebody else outweighs what a change costs, never for a blink. A number is on one
 * person at a time, and never goes on to somebody the app takes for the other side.
 * Measured against 57,000 shirts read off the video itself in seven matches: wrong numbers fell from 17.7% to 3.3%
 * at Norton Lindsey v Studley and by a quarter to four fifths elsewhere, changes from 8.7 a player-minute to about 0.6.
 *
 * Spec 1750: the link still wanders to tracks that are not ours for seconds at a time (at Studley one player in view for
 * 28 seconds was linked to seven tracks), and the number went with it. So the shirts read on the person in the picture
 * (`Film`) count for that person directly, and somebody whose own shirt was read keeps the number for as long as they are
 * in view. Against shirts read by eye on two parts of that match: right from 92% and 90% of moments to 99.5% and 97%,
 * no number from 7% and 9% to under 1% and 3%.
 *
 * Spec 1810: with a reader that is right 98 times in 100, what was left was this rule. A long-lived person read as 16
 * many times late on took the number, for all the time both were in view, from the one being read as 16 right then; and
 * a link to another player's track still gave a person that player's number where their own shirt was read later. So two
 * people who claim a number are judged on the readings around that moment, then on whose is nearest, and a person whose
 * own readings agree is that player for as long as they are in view, whatever a link says. Right from 93.8% to 97.3% of
 * moments at Studley, no number from 4.8% to 2.4%, wrong from 1.4% to 0.3%; on a part of Racing Club Warwick v Stratford
 * read by eye afterwards, right from 94.6% to 98.0% with nothing wrong. With the reader of before, no worse (91.9 to 92.5).
 *
 * Spec 1870: those were right but often only a guess, and a guess is credited with nothing. Somebody whose own shirt was
 * read twice as this player is surely them, however unsure the link was: right and sure from 77.4% to 84.3% of moments at
 * Studley, wrong and sure from 0.5% to 0.6%.
 */


type Row = { t: number; tag: TagSeen | null; other: boolean; read?: string };
type Shown = { t: number; tag: TagSeen | null; far: number; /** Shirts read on this person that say so, in this spell. */ read: number };
/** A sample speaks for this long about it. */
const NOW_S = 0.35;
/** Samples, three a second, that must say otherwise before a number changes; what a guess counts for beside one that is sure. */
const SWITCH = 4, GUESS = 0.5;
/** What one shirt read on the person counts for, in samples of a link. */
const READ = 3;
/** A number is held this long from where it was last on the person, when their own shirt was not read. */
const HOLD_S = 4;
/** A second digit is lost more often than seen where there is none: 7 and 17 read on one person are 17 when this share says so. */
const TEENS = 0.25;
const THEIRS = "";
/** Shirts read on a person before their own shirt is gone by. */
const READS = 2;
/** Where two people claim a number, the one read as it more often within this many seconds either side has it; then the
 *  one whose reading of it is nearest; then the one read as it more often in all. */
const AROUND_S = 10;
/** A person's own readings say who they are, and a link nothing, when there are this many and this share of them agree. */
const AGREED = 3, AGREE = 0.9;

/** What the match video itself says of the people in it (spec 1750). */
export type Film = {
  /** Shirts of our players read on a person there, whatever whole-pitch track they were linked to: [time, player]. */
  reads: Map<number, [number, string][]>;
  /** Those of them the reader was sure of, where the run says how sure it was (spec 2250). */
  sure?: Film["reads"];
  /** The tag a player carries, for a number read where the whole-pitch track has none. */
  tagOf: (player: string) => TagSeen | null;
  /** Spec 1860: who each stretch of the tracker's numbers is, where the players run says so. */
  who?: FilmPeople;
  /** Spec 2560: which of ours the trained weights say each person near a shot is; `follow` -1 for a kicker nobody can see. */
  shooters?: { sure: number; rows: { t: number; follow: number; number: string; chance: number }[] };
  /** Spec 1990: the lines, to tell who is off the pitch. */
  pitch?: { length_m: number; width_m: number };
  /** Spec 2080: whose side somebody is on, where the players run and the whole-pitch view agree (`withSides`). */
  sides?: (follow: number, t: number) => "ours" | "not ours" | null;
  /** Spec 2130: whose side their whole look says they are on, where it is plain (`filmLooks`). */
  looks?: (follow: number, t: number) => "ours" | "not ours" | null;
  /** Whether somebody is well inside the lines for most of their stretch, and one of the two views had them as ours: a
   *  player, not a referee or a coach (`withSides`). */
  playing?: (follow: number, t: number) => boolean;
};

/** Whether enough shirts were read on a person of the match video to go by them. */
export const readOnFilm = (film: Film, person: number) => (film.reads.get(person)?.length ?? 0) >= READS;

/** `ours`: whether a whole-pitch track is one of our players then. Returns the tags by person at a moment. */
export function followNumbers(people: PitchPerson[], tagAt: (track: number, t: number) => TagSeen | null, ours: (track: number, t: number) => boolean, film?: Film): (t: number) => Map<number, TagSeen> {
  const rows = new Map<number, Row[]>();
  for (const p of people) for (const s of p.samples) if (s.follow !== null) {
    const tag = tagAt(p.id, s.t), row = { t: s.t, tag, other: !tag && !ours(p.id, s.t) }, line = rows.get(s.follow);
    if (line) line.push(row); else rows.set(s.follow, [row]);
  }
  const readAt = new Map<number, Map<string, number[]>>();
  for (const [person, reads] of film?.reads ?? []) {
    const line = rows.get(person) ?? rows.set(person, []).get(person)!, counts = new Map<string, number>();
    for (const [, player] of reads) counts.set(player, (counts.get(player) ?? 0) + 1);
    const teen = (player: string) => { const more = String(Number(player) + 10), a = counts.get(player) ?? 0, b = counts.get(more) ?? 0; return player.length === 1 && b > 0 && b >= TEENS * (a + b) && film!.tagOf(more) ? more : player; };
    for (const [t, player] of reads) {
      const as = teen(player), at = line.find(r => Math.abs(r.t - t) < 0.2);
      if (at) at.read = as; else line.push({ t, tag: null, other: false, read: as });
      const mine = readAt.get(person) ?? readAt.set(person, new Map()).get(person)!; (mine.get(as) ?? mine.set(as, []).get(as)!).push(t);
    }
  }
  // Somebody whose own shirt was read is one of ours whatever the link says.
  const mine = (person: number) => film && readOnFilm(film, person);
  const agreed = (person: number) => { const counts = [...readAt.get(person)?.values() ?? []].map(times => times.length), all = counts.reduce((a, b) => a + b, 0); return all >= AGREED && Math.max(...counts) >= AGREE * all; };
  const shown = [...rows].map(([person, line]) => [person, settled(line.sort((a, b) => a.t - b.t), mine(person) ? film : undefined, agreed(person))] as const).filter(([, line]) => line.some(s => s.tag));
  /** How a person's own readings of a number stand at a moment: how many around it, and how far off the nearest is. */
  const readThen = (person: number, player: string, t: number) => { let around = 0, off = Infinity; for (const at of readAt.get(person)?.get(player) ?? []) { const gap = Math.abs(at - t); if (gap <= AROUND_S) around++; if (gap < off) off = gap; } return { around, off }; };
  return t => {
    const best = new Map<string, { person: number; tag: TagSeen; far: number; read: number; around: number; off: number }>();
    for (const [person, line] of shown) {
      if (t < line[0].t - NOW_S || t > line[line.length - 1].t + NOW_S) continue;
      let lo = 0, hi = line.length; while (lo < hi) { const m = (lo + hi) >> 1; if (line[m].t <= t) lo = m + 1; else hi = m; }
      const before = line[lo - 1], after = line[lo], near = !before ? after : !after || t - before.t <= after.t - t ? before : after, gap = Math.abs(near.t - t);
      if (!near.tag || gap > HOLD_S || (gap > NOW_S && before?.tag?.player !== after?.tag?.player)) continue;
      const far = near.far + gap + (near.tag.sure ? 0 : 1), was = best.get(near.tag.player);
      const read = near.read, { around, off } = readThen(person, near.tag.player, t);
      const wins = !was || (around !== was.around ? around > was.around : off !== was.off ? off < was.off : read > was.read || (read === was.read && far < was.far));
      if (wins) best.set(near.tag.player, { person, tag: near.tag, far, read, around, off });
    }
    return new Map([...best.values()].map(b => [b.person, b.tag]));
  };
}

/** One person's samples with the path of players that fits them best when each change costs SWITCH. `mine`: their own
 *  shirt was read on the match video, so a link to somebody else's track says nothing, the number holds while they are in
 *  view, and it is as sure before the first reading and after the last as between them: it is one person. `agreed`: their
 *  readings agree, so no link has a say in who they are. */
function settled(line: Row[], mine?: Film, agreed = false): Shown[] {
  const of = (r: Row) => mine && agreed ? null : r.tag ? r.tag.player : r.other && !mine ? THEIRS : null, names = [...new Set(line.flatMap(r => [of(r) ?? [], r.read ?? []].flat()))];
  if (!names.length) return line.map(r => ({ t: r.t, tag: null, far: 0, read: 0 }));
  let cost = names.map(() => 0); const came: number[][] = [];
  for (const r of line) {
    const best = cost.indexOf(Math.min(...cost)), limit = cost[best] + SWITCH, who = of(r), weight = r.tag && !r.tag.sure ? GUESS : 1;
    came.push(cost.map((c, k) => c > limit ? best : k));
    cost = cost.map((c, k) => Math.min(c, limit) + (who !== null && who !== names[k] ? weight : 0) + (r.read !== undefined && r.read !== names[k] ? READ : 0));
  }
  const path = new Array<number>(line.length); let k = cost.indexOf(Math.min(...cost));
  for (let i = line.length - 1; i >= 0; i--) { path[i] = k; k = came[i][k]; }
  const says = (r: Row, name: string): TagSeen | null => r.read === name ? (r.tag?.player === name ? { ...r.tag, sure: true } : mine?.tagOf(name) ?? (r.tag?.player === name ? r.tag : null)) : r.tag?.player === name ? r.tag : null;
  const nearest = (order: number[]) => { const out = new Array<{ r: Row; tag: TagSeen } | null>(line.length); let seen: { r: Row; tag: TagSeen } | null = null, was = -1; for (const i of order) { if (path[i] !== was) seen = null; was = path[i]; const tag = says(line[i], names[path[i]]); if (tag) seen = { r: line[i], tag }; out[i] = seen; } return out; };
  const order = line.map((_, i) => i), before = nearest(order), after = nearest([...order].reverse());
  const reads = new Array<number>(line.length).fill(0); for (let i = 0, from = 0; i <= line.length; i++) if (i === line.length || path[i] !== path[from]) { const n = line.slice(from, i).filter(r => r.read === names[path[from]]).length; reads.fill(n, from, i); from = i; }
  return line.map((r, i) => {
    const a = before[i], b = after[i], own = !!mine && reads[i] >= READS; if (a?.r === r) return { t: r.t, tag: own && !a.tag.sure ? { ...a.tag, sure: true } : a.tag, far: 0, read: reads[i] };
    const back = a ? r.t - a.r.t : Infinity, on = b ? b.r.t - r.t : Infinity, near = back <= on ? a : b, far = Math.min(back, on);
    return { t: r.t, tag: near && (mine || far <= HOLD_S) ? { ...near.tag, sure: own || (!!a?.tag.sure && !!b?.tag.sure), how: "carried" } : null, far, read: reads[i] };
  });
}
