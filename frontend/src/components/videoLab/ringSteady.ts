import { stretchAt } from "./filmPeople";
import type { Film } from "./followNumbers";
import type { TeamTimeline } from "./kits";
import type { Assignment } from "./labTypes";
import type { PitchPerson } from "./veoPitch";

/* App spec 2220: a ring does not change colour for a picture or two.
 *
 * A player running in front of another gave the one behind his colour for one look, and a look too poor to judge took the
 * ring away. Of 72 such flashes on film the colour before and after was the right one in about nine of ten, and in most of
 * the rest it was wrong all along. A real change of person lasts longer than two looks. */

/** Seconds between looks; looks a flash may last; looks alike on each side of it before the ring is held. */
const LOOK_S = 1 / 3, FLASH = 2, STEADY = 5;

const kind = (a: Assignment | undefined): string => a?.role === "referee" ? "referee" : a?.team ?? "none";
const fixed = (a: Assignment | undefined): boolean => a?.source === "you" || (a?.team === "own" && a.role === "goalkeeper");

/* App spec 2230: the referee keeps his ring while the video goes on following him.
 *
 * The weights judge him ten seconds at a time, and one unsure piece left him bare for up to a quarter of a minute (114 times
 * in seven matches). Where the same followed person had it just before and just after, it was him every time on film. With
 * it on one side only the label had sometimes moved on to a substitute or a parent, so that is left alone. */

/** The longest gap filled; looks as the referee needed on each side of it, within SIDE_S; and how near in time a second man rules it out. */
const GAP_S = 15, SIDE = 5, SIDE_S = 3, MEANWHILE_S = 0.5;

/** The rings with the referee's gaps filled. Where he is seen is worked out once, when first asked. */
function refereeKept(at: TeamTimeline["at"], people: PitchPerson[]): TeamTimeline["at"] {
  let his: Map<number, number[]> | null = null;
  const find = () => {
    const found = new Map<number, number[]>();
    for (const p of people) for (const s of p.samples) if (s.follow !== null && at(s.follow, s.t)?.role === "referee") { const line = found.get(s.follow); if (line) line.push(s.t); else found.set(s.follow, [s.t]); }
    for (const line of found.values()) line.sort((a, b) => a - b);
    return found;
  };
  /** Where `t` falls in a line of times: the first at or after it. */
  const place = (line: number[], t: number) => { let lo = 0, hi = line.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (line[mid] < t) lo = mid + 1; else hi = mid; } return lo; };
  /** When he was last the referee before a gap at `t` that is his. */
  const gap = (follow: number, t: number): number | null => {
    const all = his ??= find(), line = all.get(follow);
    if (!line) return null;
    const n = place(line, t), from = line[n - 1], to = line[n];
    if (from === undefined || to === undefined || to - from > GAP_S) return null;
    if (!(from - line[n - SIDE] <= SIDE_S && line[n + SIDE - 1] - to <= SIDE_S)) return null;
    for (const [other, seen] of all) if (other !== follow && seen[place(seen, t - MEANWHILE_S)] <= t + MEANWHILE_S) return null;
    return from;
  };
  return (follow, t) => {
    const now = at(follow, t), left = kind(now) === "none" ? gap(follow, t) : null;
    return left === null ? now : at(follow, left);
  };
}

/** The rings as `raw` has them, but for a flash. What you said, our goalkeeper's ring (one person's, spec 2210) and ours
 *  under somebody the players run knows as one of ours then are never a flash: the tracker's box is on him for that picture. */
export const steadyRings = (raw: TeamTimeline["at"], film?: Film, people: PitchPerson[] = []): TeamTimeline["at"] => { const at = refereeKept(raw, people); return (follow, t) => {
  const now = at(follow, t), is = kind(now);
  if (fixed(now)) return now;
  /** Looks on this side that are still this ring, or FLASH + 1 for more than a flash. */
  const same = (way: 1 | -1) => { let n = 0; while (n <= FLASH && kind(at(follow, t + way * (n + 1) * LOOK_S)) === is) n++; return n; };
  const before = same(-1);
  if (before >= FLASH) return now;
  const after = same(1);
  if (before + after >= FLASH || (is === "own" && ((film?.who && stretchAt(film.who, follow, t, 0)?.number) ?? -1) >= 0)) return now;
  const from = t - (before + 1) * LOOK_S, to = t + (after + 1) * LOOK_S, held = at(follow, from), was = kind(held);
  if (fixed(held) || fixed(at(follow, to))) return now;
  for (let n = 0; n < STEADY; n++) if (kind(at(follow, from - n * LOOK_S)) !== was || kind(at(follow, to + n * LOOK_S)) !== was) return now;
  // No ring at all is held only while he is known to be in the picture: before he came into it there was none either.
  if (was === "none" && film?.who && !(stretchAt(film.who, follow, from - (STEADY - 1) * LOOK_S, LOOK_S) && stretchAt(film.who, follow, to + (STEADY - 1) * LOOK_S, LOOK_S))) return now;
  return held;
}; };
