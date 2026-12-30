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

/* App specs 2230 and 2240: somebody the video goes on following is still the referee, or still not playing.
 *
 * The weights judge everybody ten seconds at a time. One unsure piece left the referee bare for up to a quarter of a minute,
 * and gave a coach the other side's ring where his coat is their colour. Where the same followed person was so just before
 * and just after, he was in between: 54 of 54 looked at for the referee, 71 of 72 for the others. With it on one side only
 * the label had sometimes moved on to somebody else, so that is left alone.
 *
 * App spec 2360: so is an opponent who has no ring for a while (50 of 53 looked at). Ours is not held that way: in half of
 * such gaps the tracker's box was on an opponent crossing in front. For the referee three looks each side are enough over two seconds. */

/** The longest gap filled; looks needed on each side of it (the referee's, over BRIEF_S or less), within SIDE_S; and how near in time a second referee rules it out. */
const GAP_S = 15, SIDE = 5, REF_SIDE = 3, BRIEF_S = 2.4, SIDE_S = 3, MEANWHILE_S = 0.5;
type Seen = Map<number, number[]>;

/** The rings with those gaps filled: the referee's and the other side's where there is none, "not playing" over the other
 *  side's, nothing over ours. When each is seen is worked out once, when first asked. */
function rolesKept(at: TeamTimeline["at"], people: PitchPerson[]): TeamTimeline["at"] {
  let seen: { referee: Seen; other: Seen; opponent: Seen; own: Seen } | null = null;
  const find = () => {
    const found = { referee: new Map() as Seen, other: new Map() as Seen, opponent: new Map() as Seen, own: new Map() as Seen };
    for (const p of people) for (const s of p.samples) {
      if (s.follow === null) continue;
      const a = at(s.follow, s.t), role = a?.role === "referee" || a?.role === "other" ? a.role : a?.team;
      if (!role) continue;
      const line = found[role].get(s.follow);
      if (line) line.push(s.t); else found[role].set(s.follow, [s.t]);
    }
    for (const those of Object.values(found)) for (const line of those.values()) line.sort((a, b) => a - b);
    return found;
  };
  /** Where `t` falls in a line of times: the first at or after it. */
  const place = (line: number[], t: number) => { let lo = 0, hi = line.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (line[mid] < t) lo = mid + 1; else hi = mid; } return lo; };
  /** When he was last so before a gap at `t` that is his. */
  const gap = (line: number[] | undefined, t: number, brief = SIDE): number | null => {
    if (!line) return null;
    const n = place(line, t), from = line[n - 1], to = line[n];
    if (from === undefined || to === undefined || to - from > GAP_S) return null;
    const side = to - from <= BRIEF_S ? brief : SIDE;
    return from - line[n - side] <= SIDE_S && line[n + side - 1] - to <= SIDE_S ? from : null;
  };
  /** The other side's ring he had just before and just after, if he had no other in between. */
  const theirs = ({ opponent, own, other }: NonNullable<typeof seen>, follow: number, t: number) => {
    const line = opponent.get(follow), from = gap(line, t);
    if (from === null) return undefined;
    const to = line![place(line!, t)];
    return [own, other].some(those => { const l = those.get(follow), next = l?.[place(l, from)]; return next !== undefined && next < to; }) ? undefined : at(follow, from);
  };
  return (follow, t) => {
    const now = at(follow, t), is = kind(now);
    if (fixed(now) || (is !== "none" && is !== "opponent")) return now;
    const { referee, other } = seen ??= find();
    if (is === "opponent") { const left = gap(other.get(follow), t); return left === null ? now : at(follow, left); }
    const left = gap(referee.get(follow), t, REF_SIDE);
    if (left === null) return theirs(seen, follow, t) ?? now;
    for (const [another, line] of referee) if (another !== follow && line[place(line, t - MEANWHILE_S)] <= t + MEANWHILE_S) return now;
    return at(follow, left);
  };
}

/** The rings as `raw` has them, but for a flash. What you said, our goalkeeper's ring (one person's, spec 2210) and ours
 *  under somebody the players run knows as one of ours then are never a flash: the tracker's box is on him for that picture. */
export const steadyRings = (raw: TeamTimeline["at"], film?: Film, people: PitchPerson[] = []): TeamTimeline["at"] => { const at = rolesKept(raw, people); return (follow, t) => {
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
