import { stretchAt, type Stretch } from "./filmPeople";
import type { Film } from "./followNumbers";
import type { PitchPerson } from "./veoPitch";

/**
 * App spec 2080: whose side somebody on the match video is on, where the players run and the whole-pitch view agree.
 *
 * Shirt colour is read look by look, and it is wrong for whoever wears something like a kit: at Stratford the coaches,
 * the referee and the parents in dark coats had our ring, because our white shirts read dark blue in the shade. The
 * players run says of each stretch whether it is one of ours, and the whole-pitch view says it of the track the stretch is
 * linked to. Neither is right alone; together they are. The view is asked at
 * the moment too: where a number of the tracker's goes over to a player of ours for a second, the stretch is somebody
 * else's and the link is his.
 */
export function withSides(film: Film | undefined, people: PitchPerson[], ours: (track: number, t: number) => boolean): Film | undefined {
  const who = film?.who;
  if (!film || !who) return film;
  const links = new Map<Stretch, { all: number; ours: number }>(), now = new Map<number, Map<number, boolean>>();
  for (const p of people) for (const { t, follow } of p.samples) {
    if (follow === null) continue;
    const is = ours(p.id, t), s = stretchAt(who, follow, t);
    let looks = now.get(follow); if (!looks) now.set(follow, looks = new Map());
    looks.set(look(t), is);
    if (!s) continue;
    let held = links.get(s); if (!held) links.set(s, held = { all: 0, ours: 0 });
    held.all++; if (is) held.ours++;
  }
  const sides = (follow: number, t: number) => {
    const s = stretchAt(who, follow, t);
    if (!s) return null;
    const link = links.get(s), linked = !!link && link.ours * 2 > link.all;
    if ((s.number >= 0) !== linked) return null;
    return linked ? "ours" as const : now.get(follow)?.get(look(t)) ? null : "not ours" as const;
  };
  return { ...film, sides };
}
/** People are sampled three times a second. */
const look = (t: number) => Math.round(t * 3);
