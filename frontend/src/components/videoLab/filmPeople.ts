import { followNumbers, type Film } from "./followNumbers";
import type { TeamTimeline } from "./kits";
import { KEEPER, type SquadTracks, type TagSeen } from "./squadNumbers";
import type { PitchPerson } from "./veoPitch";

/**
 * App spec 1860: the numbers on the match video by person, not by the tracker's number for them.
 *
 * Where two players cross, the tracker's number goes over from one to the other: at Norton Lindsey v Studley one was
 * Studley's 8 for 15 seconds and then our 5, and our 5 was put on both. It is also lost and given again many times a
 * minute, and who was known before is nobody after. The players run says who each stretch of it is (`film[].people`):
 * one person across those breaks, ours or not, and which of ours by their shirt or, where no shirt was read, by how
 * they look beside everybody whose shirt was. So a shirt read once names its player before and after, and somebody who
 * is not ours never has a number of ours.
 */

/** A stretch of the tracker's number `follow`. `number`: 0 for one of ours nobody can name, below nought for somebody who is not ours. */
export type Stretch = { from: number; to: number; person: number; number: number; read: boolean };
export type FilmPeople = Map<number, Stretch[]>;

/** A moment this far outside a stretch is still its. */
const EDGE_S = 0.4;

export function filmPeople(film: NonNullable<SquadTracks["film"]>[number]): FilmPeople | undefined {
  const kept = film.people;
  if (!kept?.rows?.length) return undefined;
  const [follow, from, to, person, number, read] = ["follow", "from", "to", "person", "number", "read"].map(f => kept.fields.indexOf(f));
  if ([follow, from, to, person, number, read].some(i => i < 0)) return undefined;
  const out: FilmPeople = new Map();
  for (const r of kept.rows) {
    const s = { from: r[from], to: r[to], person: r[person], number: r[number], read: r[read] === 1 }, held = out.get(r[follow]);
    if (held) held.push(s); else out.set(r[follow], [s]);
  }
  return out;
}

export function stretchAt(who: FilmPeople, follow: number, t: number, edge = EDGE_S): Stretch | null {
  let best: Stretch | null = null, gap = edge;
  for (const s of who.get(follow) ?? []) { const d = Math.max(s.from - t, t - s.to, 0); if (d < gap || (d === 0 && !best)) { best = s; gap = d; } if (d === 0) break; }
  return best;
}

/** Who struck a ball of ours. It is struck between two looks at a player, or just after the last, so the nearest within a
 *  second is who it was; and where that is somebody of theirs, our player whose shirt was read on the same number of the
 *  tracker's moments before or after: it goes over to the defender as he closes in. */
export function strikerAt(who: FilmPeople, follow: number, t: number): Stretch | null {
  const now = stretchAt(who, follow, t, 1);
  if (!now || now.number >= 0) return now;
  const ours = (who.get(follow) ?? []).filter(s => s.read && s.number > 0).map(s => ({ s, gap: Math.max(s.from - t, t - s.to, 0) })).sort((a, b) => a.gap - b.gap)[0];
  return ours && ours.gap <= SLID_S ? ours.s : now;
}
const SLID_S = 2;

/** The two of ours a tracker's number goes from and to within a second of a moment, or null. The change is only known to
 *  lie between two shirts read, so what was done just then may be either's. */
export function handedOver(who: FilmPeople, follow: number, t: number): [string, string] | null {
  const line = (who.get(follow) ?? []).filter(s => s.number > 0 && s.from - 1 <= t && t <= s.to + 1).sort((a, b) => a.from - b.from);
  const next = line.findIndex((s, i) => i > 0 && s.number !== line[i - 1].number && Math.abs(s.from - t) <= 1);
  return next < 0 ? null : [String(line[next - 1].number), String(line[next].number)];
}

/** One key for a person of ours through every stretch, another for a stretch that is not ours; the tracker's own number, apart, where nothing is known. */
const keyOf = (s: Stretch | null, follow: number) => s ? s.person * 2 + (s.number < 0 ? 1 : 0) : -1 - follow;

/** Whose kit the ring under somebody says it is; "off" for somebody who is not on the pitch, null where it cannot tell. */
export type Side = "ours" | "theirs" | "off" | null;
export const sideOf = (info: { team: string | null; role: string | null } | undefined, off = false): Side => off ? "off" : info?.role === "referee" ? "theirs" : info?.team === "own" ? "ours" : info?.team === "opponent" ? "theirs" : null;
export type NumbersInPicture = (t: number, side?: (follow: number) => Side) => Map<number, TagSeen>;

/** Whether a shirt of ours was read on whoever this is then. It says so better than the colour of the ring: at Norton
 *  Lindsey v Studley 9 in 10 of those under an orange ring were our own, side on with their blue sleeves showing. */
export const wornAt = (film: Film | undefined, follow: number, t: number): boolean => { const s = film?.who && stretchAt(film.who, follow, t); return !!s && s.read && s.number > 0; };

/** The rings as `at` has them, but ours under everybody a shirt of ours was read on, so ring and number agree. */
export const ringsWith = (at: TeamTimeline["at"], film: Film | undefined): TeamTimeline["at"] => !film?.who ? at : (follow, t) => {
  const info = at(follow, t);
  return info?.team === "own" || info?.source === "you" || !wornAt(film, follow, t) ? info : { team: "own", role: "player", source: "model", confidence: info?.confidence ?? 1 };
};

/** Followed as `followNumbers` does, person by person. `side`: the ring under somebody. Only a shirt read on them puts
 *  our number on somebody in the other kit, and somebody neither shirt nor looks name has the number of the track they
 *  are linked to only in our kit: a coach on the touchline had our 7. Off the pitch looks count for nothing either:
 *  children in yellow bibs on the next pitch were our 9, 5 and 4. */
export function numbersInPicture(people: PitchPerson[], tagAt: (track: number, t: number) => TagSeen | null, ours: (track: number, t: number) => boolean, film?: Film): NumbersInPicture {
  const who = film?.who;
  if (!film || !who) return followNumbers(people, tagAt, ours, film);
  const byPerson = people.map(p => ({ ...p, samples: p.samples.map(s => s.follow === null ? s : { ...s, follow: keyOf(stretchAt(who, s.follow, s.t), s.follow) }) }));
  const reads: Film["reads"] = new Map();
  for (const [follow, line] of film.reads) for (const r of line) {
    const s = stretchAt(who, follow, r[0]);
    if (s && s.number < 0) continue; // our number read on somebody who is not ours is a misreading
    const key = keyOf(s, follow), held = reads.get(key);
    if (held) held.push(r); else reads.set(key, [r]);
  }
  for (const line of reads.values()) line.sort((a, b) => a[0] - b[0]);
  const at = followNumbers(byPerson, tagAt, ours, { ...film, reads });
  // Whose stretches cover each second, so that a frame looks at a handful of them.
  const seconds = new Map<number, [number, Stretch][]>();
  for (const [follow, line] of who) for (const s of line) for (let q = Math.floor(s.from - EDGE_S); q <= Math.floor(s.to + EDGE_S); q++) { const held = seconds.get(q); if (held) held.push([follow, s]); else seconds.set(q, [[follow, s]]); }
  return (t, side) => {
    const allowed = (follow: number, s: Stretch) => { if (s.read || !side) return true; const ring = side(follow); return ring === "ours" || (s.number > 0 && ring === null); };
    const shown = at(t), out = new Map<number, TagSeen>(), taken = new Set<string>(), here = new Map<number, Stretch>();
    for (const [follow] of seconds.get(Math.floor(t)) ?? []) { const s = here.has(follow) ? null : stretchAt(who, follow, t); if (s) here.set(follow, s); }
    const put = (follow: number, tag: TagSeen | null | undefined) => { if (tag && !out.has(follow) && !taken.has(tag.player)) { out.set(follow, tag); taken.add(tag.player); } };
    const agreed = (follow: number, s: Stretch) => { const tag = shown.get(keyOf(s, follow)); return tag && (tag.player === KEEPER || s.number === 0 || (s.number > 0 && tag.player === String(s.number))) ? tag : null; };
    const by = (s: Stretch): TagSeen | null => { const tag = s.number > 0 ? film.tagOf(String(s.number)) : null; return tag && (s.read ? { ...tag, how: "carried" } : { ...tag, sure: false, how: "look" }); };
    const named = [...here].filter(([follow, s]) => allowed(follow, s) || shown.get(keyOf(s, follow))?.player === KEEPER);
    // Whose shirt was read comes first, then looks (never sure: no shirt was read), then the link: a number is on one person.
    for (const [follow, s] of named) if (s.read) put(follow, agreed(follow, s));
    for (const [follow, s] of named) if (s.read) put(follow, by(s));
    for (const [follow, s] of named) if (s.number !== 0) put(follow, agreed(follow, s) ?? by(s));
    for (const [follow, s] of named) if (s.number === 0) put(follow, agreed(follow, s));
    for (const [key, tag] of shown) if (key < 0) put(-1 - key, tag);
    return out;
  };
}
