import { stretchAt, type FilmPeople, type Stretch } from "./filmPeople";
import type { Film } from "./followNumbers";
import { KEEPER, type TagSeen } from "./squadNumbers";
import type { PitchPerson } from "./veoPitch";

/**
 * App spec 1990: whom a stretch of the match video belongs to, put right where the whole-pitch view plainly says otherwise.
 *
 * The players run joins stretches into one person by looks, and a shirt read on one of them names them all. Every number on
 * the Racing Club Warwick v Stratford page was looked at (1,300 people): our 4 was 6 for half a minute because he had been
 * joined to our 6, and a man in a pale coat on the touchline was our 4 again and again. In all seven matches 118 stretches
 * on which the two views disagree were looked at on film, and that is what these rules are drawn from.
 */

/** Metres past the line before somebody is off the pitch: a throw-in is taken on it. */
const OUTSIDE_M = 0.5;
/** Somebody off the pitch is one of ours only if their shirt was read more often than this. */
const FEW_READS = 2;
/** Looks at somebody on the whole-pitch view before what it says of them counts. */
const LINKED = 4;
/** Of those looks, the share on one other player's track that outweighs a shirt read on another stretch: right 25 times, wrong twice. */
const STEADY = 0.6;
/** Where the two numbers are ten apart the first digit was lost or made up (6 and 16), so shirts read there settle nothing
 *  either way and this share is needed: right 8 times of 8, and wrong at 0.83 and 0.73. */
const TEN_APART = 0.85;
/** Shirts read on somebody else, in view for this many seconds of the stretch, that keep their number theirs. So does
 *  the whole-pitch view having had it on them for longer. */
const THEIR_OWN = 2, TOGETHER_S = 1;
/** Seconds somebody nobody read the shirt of is in view before their looks name them. */
const GLIMPSE_S = 1;

type Seen = { looks: number; outside: number; as: Map<string, number> };

/** The film with its people put right. `tagAt`: who a whole-pitch track is at a moment. */
export function settleFilm(film: Film | undefined, people: PitchPerson[], tagAt: (track: number, t: number) => TagSeen | null): Film | undefined {
  const who = film?.who;
  if (!film || !who) return film;
  const seen = new Map<Stretch, Seen>(), read = new Map<Stretch, Map<string, number>>(), byPerson = new Map<number, number>(), inView = new Map<number, number>();
  for (const p of people) for (const { t, x, y, follow } of p.samples) {
    const s = follow === null ? null : stretchAt(who, follow, t);
    if (!s || s.number <= 0) continue;
    let was = seen.get(s); if (!was) seen.set(s, was = { looks: 0, outside: 0, as: new Map() });
    was.looks++;
    if (film.pitch && Math.max(-x, x - film.pitch.length_m, -y, y - film.pitch.width_m) > OUTSIDE_M) was.outside++;
    const player = tagAt(p.id, t)?.player;
    if (player && player !== KEEPER) was.as.set(player, (was.as.get(player) ?? 0) + 1);
  }
  for (const [follow, line] of film.reads) for (const [t, player] of line) {
    const s = stretchAt(who, follow, t);
    if (!s || s.number <= 0) continue;
    const held = read.get(s) ?? read.set(s, new Map()).get(s)!; held.set(player, (held.get(player) ?? 0) + 1);
    if (player === String(s.number)) byPerson.set(s.person, (byPerson.get(s.person) ?? 0) + 1);
  }
  let spare = 0;
  for (const line of who.values()) for (const s of line) { spare = Math.max(spare, s.person); if (!s.read) inView.set(s.person, (inView.get(s.person) ?? 0) + s.to - s.from); }
  const worn = [...read].filter(([s, held]) => (held.get(String(s.number)) ?? 0) >= THEIR_OWN).map(([s]) => s);
  const known = [...seen.keys()], as = (s: Stretch, player: string) => seen.get(s)?.as.get(player) ?? 0;
  const together = (o: Stretch, s: Stretch, player: string) => o !== s && String(o.number) === player && Math.min(o.to, s.to) - Math.max(o.from, s.from) > TOGETHER_S;
  const taken = (player: string, s: Stretch) => worn.some(o => together(o, s, player)) || known.some(o => together(o, s, player) && as(o, player) >= as(s, player));
  const right = (s: Stretch): Stretch => {
    if (s.number <= 0) return s;
    const is = seen.get(s), own = String(s.number), linked = is ? [...is.as].sort((a, b) => b[1] - a[1])[0] : undefined;
    if (is && is.outside * 2 > is.looks && linked?.[0] !== own && (!s.read || (byPerson.get(s.person) ?? 0) <= FEW_READS)) return { ...s, person: ++spare, number: -1, read: false };
    if (!s.read && linked?.[0] !== own && (inView.get(s.person) ?? 0) < GLIMPSE_S) return { ...s, person: ++spare, number: 0 };
    if (!s.read || !is || !linked || linked[0] === own || linked[1] < LINKED || !/^\d+$/.test(linked[0])) return s;
    const share = linked[1] / is.looks, here = read.get(s)?.get(own) ?? 0;
    const another = Math.abs(Number(linked[0]) - s.number) === 10 ? share >= TEN_APART : here <= 1 && share >= STEADY;
    return another && !taken(linked[0], s) ? { ...s, person: ++spare, number: Number(linked[0]) } : s;
  };
  const settled: FilmPeople = new Map([...who].map(([follow, line]) => [follow, line.map(right)]));
  return { ...film, who: settled };
}
