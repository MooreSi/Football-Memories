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
 */

type Row = { t: number; tag: TagSeen | null; other: boolean };
/** `far`: seconds from the nearest moment the number was on this person by itself. */
type Shown = { t: number; tag: TagSeen | null; far: number };
/** A sample speaks for this long about it. */
const NOW_S = 0.35;
/** Samples, three a second, that must say otherwise before a number changes; what a guess counts for beside one that is sure. */
const SWITCH = 4, GUESS = 0.5;
/** A number is held this long from where it was last on the person. */
const HOLD_S = 4;
const THEIRS = "";

/** `ours`: whether a whole-pitch track is one of our players then. Returns the tags by person at a moment. */
export function followNumbers(people: PitchPerson[], tagAt: (track: number, t: number) => TagSeen | null, ours: (track: number, t: number) => boolean): (t: number) => Map<number, TagSeen> {
  const rows = new Map<number, Row[]>();
  for (const p of people) for (const s of p.samples) if (s.follow !== null) {
    const tag = tagAt(p.id, s.t), row = { t: s.t, tag, other: !tag && !ours(p.id, s.t) }, line = rows.get(s.follow);
    if (line) line.push(row); else rows.set(s.follow, [row]);
  }
  const shown = [...rows].map(([person, line]) => [person, settled(line.sort((a, b) => a.t - b.t))] as const).filter(([, line]) => line.some(s => s.tag));
  return t => {
    const best = new Map<string, { person: number; tag: TagSeen; far: number }>();
    for (const [person, line] of shown) {
      if (t < line[0].t - NOW_S || t > line[line.length - 1].t + NOW_S) continue;
      let lo = 0, hi = line.length; while (lo < hi) { const m = (lo + hi) >> 1; if (line[m].t <= t) lo = m + 1; else hi = m; }
      const before = line[lo - 1], after = line[lo], near = !before ? after : !after || t - before.t <= after.t - t ? before : after, gap = Math.abs(near.t - t);
      // Between two links the number holds only when it is the same on both sides.
      if (!near.tag || gap > HOLD_S || (gap > NOW_S && before?.tag?.player !== after?.tag?.player)) continue;
      const far = near.far + gap + (near.tag.sure ? 0 : 1), was = best.get(near.tag.player);
      if (!was || far < was.far) best.set(near.tag.player, { person, tag: near.tag, far });
    }
    return new Map([...best.values()].map(b => [b.person, b.tag]));
  };
}

/** One person's samples with the path of players that fits them best when each change costs SWITCH. */
function settled(line: Row[]): Shown[] {
  const of = (r: Row) => r.tag ? r.tag.player : r.other ? THEIRS : null, names = [...new Set(line.flatMap(r => of(r) ?? []))];
  if (!names.length) return line.map(r => ({ t: r.t, tag: null, far: 0 }));
  let cost = names.map(() => 0); const came: number[][] = [];
  for (const r of line) {
    const best = cost.indexOf(Math.min(...cost)), limit = cost[best] + SWITCH, who = of(r), weight = r.tag && !r.tag.sure ? GUESS : 1;
    came.push(cost.map((c, k) => c > limit ? best : k));
    cost = cost.map((c, k) => Math.min(c, limit) + (who !== null && who !== names[k] ? weight : 0));
  }
  const path = new Array<number>(line.length); let k = cost.indexOf(Math.min(...cost));
  for (let i = line.length - 1; i >= 0; i--) { path[i] = k; k = came[i][k]; }
  // The nearest sample on each side, in the same spell, that shows the number itself.
  const nearest = (order: number[]) => { const out = new Array<Row | null>(line.length); let seen: Row | null = null, was = -1; for (const i of order) { if (path[i] !== was) seen = null; was = path[i]; if (line[i].tag?.player === names[path[i]]) seen = line[i]; out[i] = seen; } return out; };
  const order = line.map((_, i) => i), before = nearest(order), after = nearest([...order].reverse());
  return line.map((r, i) => {
    const a = before[i], b = after[i]; if (a === r) return { t: r.t, tag: r.tag, far: 0 };
    const back = a ? r.t - a.t : Infinity, on = b ? b.t - r.t : Infinity, near = back <= on ? a : b, far = Math.min(back, on);
    return { t: r.t, tag: near && far <= HOLD_S ? { ...near.tag!, sure: !!a?.tag?.sure && !!b?.tag?.sure, how: "carried" } : null, far };
  });
}
