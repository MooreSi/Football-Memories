import type { TagSeen } from "./squadNumbers";
import { linkedNow, type PitchPerson } from "./veoPitch";

/** A track's last sample speaks for it this long. */
const NEAR_S = 0.5;

/**
 * Spec 1750: our players' numbers on the 2D map, by whole-pitch track at a moment.
 *
 * A track linked to a person of the match video shows the number that person carries there (`onFilm`, from
 * `followNumbers`), so the map and the video never disagree about somebody in the picture. Everybody else, most of the
 * pitch at any moment, shows their track's own number. A number is on one marker at a time: where the video has it,
 * else on who was seen rather than on a guess.
 */
export function mapNumbers(people: PitchPerson[], tagAt: (track: number, t: number) => TagSeen | null, onFilm: ((t: number) => Map<number, TagSeen>) | null): (t: number) => Map<number, TagSeen> {
  return t => {
    const out = new Map<number, TagSeen>(), taken = new Set<string>();
    if (onFilm) { const linked = linkedNow(people, t); for (const [person, tag] of onFilm(t)) { const track = linked.get(person); if (track !== undefined && !taken.has(tag.player)) { out.set(track, tag); taken.add(tag.player); } } }
    const best = new Map<string, { track: number; tag: TagSeen }>();
    for (const { id, samples: s } of people) {
      if (out.has(id) || !s.length || t < s[0].t - NEAR_S || t > s[s.length - 1].t + NEAR_S) continue;
      const tag = tagAt(id, t), was = tag && best.get(tag.player);
      if (tag && !taken.has(tag.player) && (!was || (tag.sure && !was.tag.sure))) best.set(tag.player, { track: id, tag });
    }
    for (const { track, tag } of best.values()) out.set(track, tag);
    return out;
  };
}
