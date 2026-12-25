import type { TagSeen } from "../videoLab/squadNumbers";
import { linkedNear, linkedNow, type PitchPerson } from "../videoLab/veoPitch";

export type Followed = { track: number; who: TagSeen | null };
/** Spec 1690: the whole-pitch track a follow-cam person is on at a moment, and who that is. Links blink, so when that
 *  very moment names nobody for sure, the nearest link within a second does if it is sure. */
export function whoFollowed(people: PitchPerson[], follow: number, t: number, tagAt: (track: number, t: number) => TagSeen | null): Followed | null {
  const track = linkedNow(people, t).get(follow), now = track === undefined ? null : { track, who: tagAt(track, t) };
  if (now?.who?.sure) return now;
  const near = linkedNear(people, follow, t), who = near && (tagAt(near.track, t) ?? tagAt(near.track, near.t));
  return who?.sure ? { track: near!.track, who } : now;
}
