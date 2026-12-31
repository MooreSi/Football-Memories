import type { Stretch } from "../videoLab/filmPeople";
import type { Film } from "../videoLab/followNumbers";
import { KEEPER, type TagSeen } from "../videoLab/squadNumbers";
import { linkedNear, linkedNow, type PitchPerson } from "../videoLab/veoPitch";

export type Followed = { /** The whole-pitch track they are on; null when linked to none (spec 1750). */ track: number | null; who: TagSeen | null };
/** Spec 1690: the whole-pitch track a follow-cam person is on at a moment, and who that is. Links blink, so when that
 *  very moment names nobody for sure, the nearest link within a second does if it is sure. */
export function whoFollowed(people: PitchPerson[], follow: number, t: number, tagAt: (track: number, t: number) => TagSeen | null): Followed | null {
  const track = linkedNow(people, t).get(follow), now = track === undefined ? null : { track, who: tagAt(track, t) };
  if (now?.who?.sure) return now;
  const near = linkedNear(people, follow, t), who = near && (tagAt(near.track, t) ?? tagAt(near.track, near.t));
  return who?.sure ? { track: near!.track, who } : now;
}

/** Spec 1750: the same, where shirts were read on the people of the match video. `shown`: the numbers on them at that
 *  moment (`followNumbers`); `own(person)`: their own shirt was read. Somebody whose own shirt was read is that player
 *  whatever track the link has wandered to, and nobody else in the picture is that player then. */
export function whoOnFilm(linked: Followed | null, follow: number, shown: Map<number, TagSeen>, own: (person: number) => boolean): Followed | null {
  const tag = shown.get(follow);
  if (tag && own(follow)) return { track: linked?.track ?? null, who: tag };
  if (linked?.who) for (const [person, other] of shown) if (person !== follow && other.player === linked.who.player && own(person)) return { track: linked.track, who: null };
  return linked;
}

/** Spec 1860: the same, where the players run says who the person is (`filmPeople.ts`). Nobody who is not ours did
 *  anything for us, whatever track they are linked to; and where their looks say one player and the link another, it is nobody's. */
export function whoByPerson(linked: Followed | null, follow: number, shown: Map<number, TagSeen>, person: Stretch | null, own: (person: number) => boolean): Followed | null {
  if (!person || linked?.who?.player === KEEPER) return whoOnFilm(linked, follow, shown, own);
  if (person.read && person.number > 0) return { track: linked?.track ?? null, who: shown.get(follow) ?? null };
  if (person.number < 0 || (person.number > 0 && linked?.who && linked.who.player !== String(person.number))) return linked && { track: linked.track, who: null };
  return whoOnFilm(linked, follow, shown, own);
}

/** Within this long of the ball being struck, in seconds. */
const STRUCK_S = 1;
/** The share of the readings that have to say so: one misreading in four is let pass. */
const STRUCK_AGREED = 0.75;
/** The player whose shirt was read on somebody just then, where two readings or more say the same one and hardly any another. */
export function readAsStruck(film: Film, follow: number, t: number): TagSeen | null {
  const near = (film.reads.get(follow) ?? []).filter(([at]) => Math.abs(at - t) <= STRUCK_S).map(([, player]) => player);
  const most = [...new Set(near)].map(p => ({ p, n: near.filter(q => q === p).length })).sort((a, b) => b.n - a.n)[0];
  return most && most.n > 1 && most.n >= STRUCK_AGREED * near.length ? film.tagOf(most.p) : null;
}

/** Spec 2120: somebody the page names but is not sure of, where within a second it is sure of the same number on him in the
 *  same stretch, his own shirt read in it. That says how sure to be, never who he is. */
export function sureSoon(seen: TagSeen | null, follow: number, t: number, person: Stretch | null, shown: (t: number) => Map<number, TagSeen>): TagSeen | null {
  if (!seen || seen.sure || !person?.read) return seen;
  for (const off of [1, -1, 2, -2, 3, -3]) {
    const at = t + off / 3, then = at > person.from && at < person.to ? shown(at).get(follow) : undefined;
    if (then?.sure && then.player === seen.player) return then;
  }
  return seen;
}

/** Looks this far apart, in seconds, and this many each way: a second. */
const LOOK_S = 1 / 6, LOOKS = 6;
/** Spec 2540: who shot, where the page is sure of nobody at that very moment: the player it was sure of on him up to a
 *  second before, when no other was sure on him within a second either way. As a defender closes in, the tracker's number
 *  slides over to him as the ball is struck. Only before it: a number seen first after the shot had twice come from
 *  somebody else. In the eight matches it was the shooter in 180 of the 180 shots whose shooter was known. */
export function carriedToShot(seen: (t: number) => TagSeen | null, t: number): TagSeen | null {
  const sure = (way: 1 | -1) => Array.from({ length: LOOKS }, (_, i) => seen(t + way * (i + 1) * LOOK_S)).filter((s): s is TagSeen => !!s?.sure);
  const [last, ...earlier] = sure(-1);
  return last && [...earlier, ...sure(1)].every(s => s.player === last.player) ? last : null;
}

/** The worker's times are the shot's own, but for rounding. */
const SAME_S = 0.05;
/** A kicker in neither picture. */
const UNSEEN = -1;
/** Spec 2560: who shot, by the worker's trained weights, where no shirt says so: a kicker right under the camera, whom nobody
 *  can see, or else who the one who shot is. `worn(player, but)`: that player's own shirt is on somebody in view then other
 *  than `but`. Nobody is in two places, and the weights alone make too little of that. */
export function namedAtShot(film: Film | undefined, follow: number, t: number, worn: (player: string, but: number | null) => boolean): TagSeen | null {
  for (const who of [UNSEEN, follow]) {
    const said = film?.shooters?.rows.find(r => r.follow === who && Math.abs(r.t - t) < SAME_S && r.chance >= film.shooters!.sure);
    if (said && !worn(said.number, who === UNSEEN ? null : who)) return film!.tagOf(said.number);
  }
  return null;
}
