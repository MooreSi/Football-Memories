import { stretchAt } from "./filmPeople";
import type { Film } from "./followNumbers";
import type { TeamTimeline } from "./kits";
import type { Assignment } from "./labTypes";

/* App spec 2220: a ring does not change colour for a picture or two.
 *
 * A player running in front of another gave the one behind his colour for one look, and a look too poor to judge took the
 * ring away. Of 72 such flashes on film the colour before and after was the right one in about nine of ten, and in most of
 * the rest it was wrong all along. A real change of person lasts longer than two looks. */

/** Seconds between looks; looks a flash may last; looks alike on each side of it before the ring is held. */
const LOOK_S = 1 / 3, FLASH = 2, STEADY = 5;

const kind = (a: Assignment | undefined): string => a?.role === "referee" ? "referee" : a?.team ?? "none";
const fixed = (a: Assignment | undefined): boolean => a?.source === "you" || (a?.team === "own" && a.role === "goalkeeper");

/** The rings as `at` has them, but for a flash. What you said, our goalkeeper's ring (one person's, spec 2210) and ours
 *  under somebody the players run knows as one of ours then are never a flash: the tracker's box is on him for that picture. */
export const steadyRings = (at: TeamTimeline["at"], film?: Film): TeamTimeline["at"] => (follow, t) => {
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
};
