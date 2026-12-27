import type { TagSeen } from "../videoLab/squadNumbers";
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
