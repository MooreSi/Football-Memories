import { stretchAt, type Stretch } from "./filmPeople";
import type { Film } from "./followNumbers";
import type { SquadTracks } from "./squadNumbers";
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
  const links = new Map<Stretch, { all: number; ours: number; inside: number }>(), now = new Map<number, Map<number, boolean>>();
  for (const p of people) for (const { t, x, y, follow } of p.samples) {
    if (follow === null) continue;
    const is = ours(p.id, t), s = stretchAt(who, follow, t);
    let looks = now.get(follow); if (!looks) now.set(follow, looks = new Map());
    looks.set(look(t), is);
    if (!s) continue;
    let held = links.get(s); if (!held) links.set(s, held = { all: 0, ours: 0, inside: 0 });
    held.all++; if (is) held.ours++;
    if (film.pitch && Math.min(x, film.pitch.length_m - x, y, film.pitch.width_m - y) > INSIDE_M) held.inside++;
  }
  const both = (follow: number, t: number) => {
    const s = stretchAt(who, follow, t);
    if (!s) return null;
    const link = links.get(s), linked = !!link && link.ours * 2 > link.all;
    if ((s.number >= 0) !== linked) return null;
    return linked ? "ours" as const : now.get(follow)?.get(look(t)) ? null : "not ours" as const;
  };
  // Looks alone do not outweigh a shirt that read as theirs: on film 5 in 13 of those were ours, and 14 in 14 of those a
  // number or the whole-pitch view had as ours as well.
  const sides = (follow: number, t: number) => {
    const said = film.looks?.(follow, t), two = both(follow, t);
    return said === "ours" ? two === "ours" || (stretchAt(who, follow, t)?.number ?? 0) > 0 ? said : null : said ?? two;
  };
  const playing = (follow: number, t: number) => { const s = stretchAt(who, follow, t), link = s && links.get(s); return !!link && link.inside * 2 > link.all && both(follow, t) !== "not ours"; };
  return { ...film, sides, playing };
}
/** Metres inside the lines before somebody is playing and not standing by: coaches stand on the line and just over it. */
const INSIDE_M = 2;

/**
 * App spec 2130: whose side somebody is on by their whole look, where it is plain; the players run learns it in each match
 * from the shirts read. In low sun the two views are wrong together, for both go by colour: at Easington their red read as
 * our orange, and in Studley's shade our yellow read as nobody's.
 */
export function filmLooks(film: NonNullable<SquadTracks["film"]>[number]): Film["looks"] {
  const kept = film.sides;
  if (!kept?.rows?.length) return undefined;
  const [follow, from, to, ours] = ["follow", "from", "to", "ours"].map(f => kept.fields.indexOf(f));
  if ([follow, from, to, ours].some(i => i < 0)) return undefined;
  const lines = new Map<number, number[][]>();
  for (const r of kept.rows) { const line = lines.get(r[follow]); if (line) line.push(r); else lines.set(r[follow], [r]); }
  return (person, t) => { const r = lines.get(person)?.find(r => r[from] <= t && t <= r[to]); return r ? r[ours] ? "ours" : "not ours" : null; };
}
/** People are sampled three times a second. */
const look = (t: number) => Math.round(t * 3);
