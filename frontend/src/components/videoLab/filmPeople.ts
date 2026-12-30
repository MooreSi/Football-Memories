import { followNumbers, type Film } from "./followNumbers";
import type { TeamTimeline } from "./kits";
import type { Assignment } from "./labTypes";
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
/** Stretches are written to a hundredth of a second, and looks are not. */
const ROUNDED_S = 0.02;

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
 *  tracker's moments before or after: it goes over to the defender as he closes in. A look nobody named, with one of ours
 *  read straight after or before it, is him too. */
export function strikerAt(who: FilmPeople, follow: number, t: number): Stretch | null {
  const now = stretchAt(who, follow, t, 1);
  if (!now || now.number > 0) return now;
  if (now.number === 0) return now.to - now.from > GLANCE_S ? now
    : (who.get(follow) ?? []).filter(s => s.read && s.number > 0 && Math.max(s.from - now.to, now.from - s.to) <= GLANCE_S)
      .sort((a, b) => Math.max(a.from - t, t - a.to) - Math.max(b.from - t, t - b.to))[0] ?? now;
  const ours = (who.get(follow) ?? []).filter(s => s.read && s.number > 0).map(s => ({ s, gap: Math.max(s.from - t, t - s.to, 0) })).sort((a, b) => a.gap - b.gap)[0];
  return ours && ours.gap <= SLID_S ? ours.s : now;
}
const SLID_S = 2, GLANCE_S = 0.4;

/** The moment of a stretch nearest `t`, inside it: its very end is the next one's start. */
export const momentIn = (s: Stretch, t: number): number => { const e = Math.min(0.01, (s.to - s.from) / 2); return Math.min(Math.max(t, s.from + e), s.to - e); };

/** The two of ours a tracker's number goes from and to within a second of a moment, or null. The change is only known to
 *  lie between two shirts read, so what was done just then may be either's. */
export function handedOver(who: FilmPeople, follow: number, t: number): [string, string] | null {
  const line = (who.get(follow) ?? []).filter(s => s.number > 0 && s.from - 1 <= t && t <= s.to + 1).sort((a, b) => a.from - b.from);
  const next = line.findIndex((s, i) => i > 0 && s.number !== line[i - 1].number && Math.abs(s.from - t) <= 1);
  return next < 0 ? null : [String(line[next - 1].number), String(line[next].number)];
}

/** One key for a person of ours through every stretch, another for a stretch that is not ours; the tracker's own number, apart, where nothing is known. */
const keyOf = (s: Stretch | null, follow: number) => s ? s.person * 2 + (s.number < 0 ? 1 : 0) : -1 - follow;

/** Whose kit the ring under somebody says it is; "off" for somebody who is not on the pitch, null where it cannot tell,
 *  "turned" for ours by the two views against his shirt's colour. */
export type Side = "ours" | "turned" | "theirs" | "off" | null;
export const sideOf = (info: { team: string | null; role: string | null; turned?: true } | undefined, off = false): Side => off ? "off" : info?.role === "referee" ? "theirs" : info?.team === "own" ? info.turned ? "turned" : "ours" : info?.team === "opponent" ? "theirs" : null;
/** `keeper`: who our goalkeeper is, where the rings were asked too (spec 1900), so that he has the ring and the tag. */
export type NumbersInPicture = (t: number, side?: (follow: number) => Side, keeper?: KeeperAt) => Map<number, TagSeen>;

/** Whether a shirt of ours was read on whoever this is then. It says so better than the colour of the ring: at Norton
 *  Lindsey v Studley 9 in 10 of those under an orange ring were our own, side on with their blue sleeves showing. */
export const wornAt = (film: Film | undefined, follow: number, t: number): boolean => { const s = film?.who && stretchAt(film.who, follow, t); return !!s && s.read && s.number > 0; };

/** App spec 1900. Whether somebody in the picture is our goalkeeper then. The players run says which whole-pitch tracks
 *  are our keeper's, and `rings` who stands in our goal in the picture; the person most of whose time either says so is
 *  him, for as long as he is that person. The link to a track comes and goes, and without it his ring went by his shirt,
 *  which is no team's or like theirs. Two people seen together are not both him: the one with more to say for it is.
 *  The tracker's number can go from him to a player beside him while he gets a new one, with his ring: then he is the one
 *  with the ring, if the other's own picture is an outfield player's (spec 2210). `elsewhere`: whether somebody else is
 *  him then; `apart`, only where neither number is just beginning or ending, so that they are two people. */
export type KeeperAt = ((follow: number, t: number) => boolean) & { elsewhere?: (follow: number, t: number, apart?: boolean) => boolean };
export function keepersOnFilm(people: PitchPerson[], tagAt: (track: number, t: number) => TagSeen | null, film: Film | undefined, rings?: TeamTimeline["at"]): KeeperAt {
  const who = film?.who;
  if (!who) return () => false;
  const hisRing = (follow: number, t: number) => { const ring = rings?.(follow, t); return ring?.team === "own" && ring.role === "goalkeeper"; };
  const ringed = new Map<number, number[]>(); // who has his ring, by second
  const seen = new Map<number, { seconds: Set<number>; ringed: number; linked: number; his: number }>();
  const of = (key: number) => { let p = seen.get(key); if (!p) seen.set(key, p = { seconds: new Set(), ringed: 0, linked: 0, his: 0 }); return p; };
  for (const [follow, line] of who) for (const s of line) if (s.number <= 0) {
    const p = of(keyOf(s, follow));
    for (let q = Math.ceil(s.from); q <= s.to; q++) { p.seconds.add(q); if (hisRing(follow, q)) { p.ringed++; const held = ringed.get(q); if (held) held.push(follow); else ringed.set(q, [follow]); } }
  }
  for (const p of people) for (const { t, follow } of p.samples) {
    const s = follow === null ? null : stretchAt(who, follow, t);
    if (!s || s.number > 0) continue;
    const held = of(keyOf(s, follow!)); held.linked++;
    if (tagAt(p.id, t)?.player === KEEPER) held.his++;
  }
  const most = (n: number, all: number) => n >= KEPT && n * 2 >= all, says = (p: { ringed: number; his: number }) => p.ringed + p.his / 3; // seconds, and three samples a second
  const keepers = new Set<number>(), taken = new Set<number>();
  for (const [key, p] of [...seen].filter(([, p]) => most(p.his, p.linked) || most(p.ringed, p.seconds.size)).sort((a, b) => says(b[1]) - says(a[1]))) {
    let both = 0;
    for (const q of p.seconds) if (taken.has(q)) both++;
    if (both > TOGETHER_S) continue;
    keepers.add(key);
    for (const q of p.seconds) taken.add(q);
  }
  const inView = new Map<number, number[]>(); // the numbers the tracker gives him, by second
  for (const [follow, line] of who) for (const s of line) if (s.number <= 0 && keepers.has(keyOf(s, follow))) for (let q = Math.floor(s.from); q <= s.to; q++) { const held = inView.get(q); if (held) held.push(follow); else inView.set(q, [follow]); }
  const is = (follow: number, t: number, edge?: number) => { const s = stretchAt(who, follow, t, edge); return !!s && s.number <= 0 && keepers.has(keyOf(s, follow)); };
  const refereed = new Map<Stretch, boolean>();
  const mostlyReferee = (follow: number, s: Stretch) => {
    let so = refereed.get(s);
    if (so === undefined) { let n = 0, all = 0; for (let t = s.from; t <= s.to; t += LOOK_S) { all++; if (rings?.(follow, t)?.role === "referee") n++; } refereed.set(s, so = n * 2 > all); }
    return so;
  };
  /** Has our keeper's ring, and is no outfield player of ours by number, by being known as one, or by looks. */
  const couldBe = (follow: number, t: number) => {
    const s = hisRing(follow, t) ? stretchAt(who, follow, t) : null;
    return !!s && s.number < 0 && film.looks?.(follow, t) !== "ours" && !mostlyReferee(follow, s);
  };
  const about = (t: number) => [...new Set([...(ringed.get(Math.floor(t)) ?? []), ...(ringed.get(Math.ceil(t)) ?? [])])];
  const wentOver = (follow: number, t: number) => { const role = rings?.(follow, t)?.role; return (role === "player" || role === "other") && about(t).some(other => other !== follow && !is(other, t) && couldBe(other, t)); };
  const known: KeeperAt = (follow, t) => {
    if (!is(follow, t)) {
      if (couldBe(follow, t) && inView.get(Math.floor(t))?.some(other => other !== follow && is(other, t, 0) && wentOver(other, t))) return true;
      // A stretch joined to somebody else: his ring and his track say it together, with nobody known to be him in view
      const s = hisRing(follow, t) && !inView.get(Math.floor(t))?.some(other => is(other, t, 0)) ? stretchAt(who, follow, t) : null;
      return !!s && s.number <= 0 && (seen.get(keyOf(s, follow))?.his ?? 0) > 0;
    }
    if (wentOver(follow, t)) return false;
    const his = ringed.get(Math.round(t));
    return !his || hisRing(follow, t) || !his.some(other => other !== follow && is(other, t, 0)); // two at one moment: the one with the ring
  };
  /** The tracker's number goes on for a while either side: one ending as another begins may be two on one person. */
  const settled = (follow: number, t: number) => !!stretchAt(who, follow, t - APART_S, 0) && !!stretchAt(who, follow, t + APART_S, 0);
  known.elsewhere = (follow, t, apart) => (!apart || settled(follow, t)) && [...new Set([...(inView.get(Math.floor(t)) ?? []), ...about(t)])].some(other => other !== follow && !!stretchAt(who, other, t, 0) && (!apart || settled(other, t)) && known(other, t));
  return known;
}
/** Seconds with his ring, or samples on his track, before somebody is our keeper; seconds two people may both be him, where one stretch goes over to the next. */
const KEPT = 3, TOGETHER_S = 2;
/** Seconds the tracker's numbers of two people both go on, before and after a moment. */
const APART_S = 0.5;

/** The rings as `at` has them, but ours under everybody a shirt of ours was read on, so ring and number agree, and our
 *  goalkeeper's under him (`keeper`). Shirt colour gives way too where the players run and the whole-pitch view both say
 *  otherwise (`Film.sides`, spec 2080): a player of ours in their ring has ours, and somebody who is not ours in our ring
 *  has theirs, if it is the one he mostly has, or none (a referee, a coach), unless his shirt is plainly ours then
 *  (`plain`). A whole look that plainly says whose side somebody is on (`Film.looks`, spec 2130) needs neither view, and
 *  gives ours a ring where colour gave none. Our goalkeeper's ring is on one person: while somebody else is him, whoever
 *  has it too gets a player's of ours if his number or looks say so, else the one he mostly has, or none (spec 2210).
 *  What you said of somebody stands. */
export const ringsWith = (at: TeamTimeline["at"], film: Film | undefined, keeper?: KeeperAt, plain?: TeamTimeline["plain"]): TeamTimeline["at"] => {
  const who = film?.who;
  if (!who) return at;
  const mostly = new Map<Stretch, "opponent" | null>();
  const usual = (follow: number, s: Stretch | null) => {
    if (!s) return null;
    let is = mostly.get(s);
    if (is === undefined) {
      let own = 0, theirs = 0;
      for (let t = s.from; t <= s.to; t += LOOK_S) { const team = at(follow, t)?.team; if (team === "own") own++; else if (team === "opponent") theirs++; }
      mostly.set(s, is = theirs > 0 && theirs >= own ? "opponent" : null);
    }
    return is;
  };
  return (follow, t) => {
    const info = at(follow, t), player: Assignment = { team: "own", role: "player", source: "model", confidence: info?.confidence ?? 1 };
    if (info?.source === "you") return info;
    if (keeper?.(follow, t)) return { ...player, role: "goalkeeper" };
    if (info?.team === "own" && info.role === "goalkeeper" && keeper?.elsewhere?.(follow, t)) {
      const s = stretchAt(who, follow, t);
      if ((s && s.number >= 0) || film.looks?.(follow, t) === "ours") return player;
      if (keeper.elsewhere(follow, t, true)) return usual(follow, s) ? { ...player, team: "opponent" } : { team: null, role: null, source: "none", confidence: 0 };
    }
    if (wornAt(film, follow, t)) return info?.team === "own" ? info : player;
    const looks = film.looks?.(follow, t);
    if (looks === "ours" && !info?.team && !info?.role) return { ...player, turned: true };
    if (info?.role !== "player") return info;
    const side = film.sides?.(follow, t);
    if (side === "ours" && info.team === "opponent") return { ...player, turned: true };
    if (side === "not ours" && info.team === "own" && !plain?.(follow, t))
      return usual(follow, stretchAt(who, follow, t)) || (looks && film.playing?.(follow, t)) ? { ...player, team: "opponent" } : { team: null, role: null, source: "none", confidence: 0 };
    return info;
  };
};
/** Seconds between the looks a stretch's usual ring is counted over: three a second, as people are sampled. */
const LOOK_S = 1 / 3;

/** Seconds either side of a moment the whole-pitch view is asked over. */
const ABOUT_S = 1.5;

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
  const linkedKeeper = keepersOnFilm(people, tagAt, film), gk: TagSeen = film.tagOf(KEEPER) ?? { player: KEEPER, tag: 1, sure: true, how: "read" };
  // Whose stretches cover each second, so that a frame looks at a handful of them.
  const seconds = new Map<number, [number, Stretch][]>();
  for (const [follow, line] of who) for (const s of line) for (let q = Math.floor(s.from - EDGE_S); q <= Math.floor(s.to + EDGE_S); q++) { const held = seconds.get(q); if (held) held.push([follow, s]); else seconds.set(q, [[follow, s]]); }
  // Who the whole-pitch view has somebody as, by the looks about a moment: one look strays, and a number would jump with it.
  const looks = new Map<number, [number, string | undefined][]>();
  for (const p of people) for (const s of p.samples) if (s.follow !== null) { const line = looks.get(s.follow), look: [number, string | undefined] = [s.t, tagAt(p.id, s.t)?.player]; if (line) line.push(look); else looks.set(s.follow, [look]); }
  const says = (follow: number, t: number, player: string) => { let is = 0, all = 0; for (const [at, who] of looks.get(follow) ?? []) if (Math.abs(at - t) <= ABOUT_S) { all++; if (who === player) is++; } return is * 2 > all; };
  return (t, side, keeper = linkedKeeper) => {
    const allowed = (follow: number, s: Stretch) => { if (s.read || !side) return true; const ring = side(follow); return ring === "ours" || ring === "turned" || (s.number > 0 && ring === null); };
    const shown = at(t), out = new Map<number, TagSeen>(), taken = new Set<string>(), here = new Map<number, Stretch>();
    for (const [follow] of seconds.get(Math.floor(t)) ?? []) { const s = here.has(follow) ? null : stretchAt(who, follow, t); if (s) here.set(follow, s); }
    const put = (follow: number, tag: TagSeen | null | undefined) => { if (tag && !out.has(follow) && !taken.has(tag.player)) { out.set(follow, tag); taken.add(tag.player); } };
    const agreed = (follow: number, s: Stretch) => { const tag = shown.get(keyOf(s, follow)); return tag && tag.player !== KEEPER && (s.number === 0 || (s.number > 0 && tag.player === String(s.number))) ? tag : null; };
    const by = (s: Stretch): TagSeen | null => { const tag = s.number > 0 ? film.tagOf(String(s.number)) : null; return tag && (s.read ? { ...tag, how: "carried" } : { ...tag, sure: false, how: "look" }); };
    const named = [...here].filter(([follow, s]) => allowed(follow, s));
    // Our keeper's tag is on him and nobody else, and never where the ring says he is theirs.
    for (const [follow] of here) if (keeper(follow, t)) { const ring = side?.(follow); if (ring !== "theirs" && ring !== "off") put(follow, gk); }
    // Whoever is in view comes before a label that has just ended, or not yet begun: the old label of a player who has a
    // new one kept his number for a look, and he had none.
    const inView = (s: Stretch) => t >= s.from - ROUNDED_S && t <= s.to + ROUNDED_S;
    for (const those of [named.filter(([, s]) => inView(s)), named.filter(([, s]) => !inView(s))]) {
      // Whose shirt was read comes first, then looks (never sure: no shirt was read), then the link: a number is on one person.
      // Of two it was read on, it is the one the whole-pitch view has as that player as well (spec 1990).
      for (const [follow, s] of those) if (s.read && s.number > 0 && t >= s.from && t <= s.to && says(follow, t, String(s.number))) put(follow, agreed(follow, s) ?? by(s));
      for (const [follow, s] of those) if (s.read) put(follow, agreed(follow, s));
      for (const [follow, s] of those) if (s.read) put(follow, by(s));
      for (const [follow, s] of those) if (s.number !== 0) put(follow, agreed(follow, s) ?? by(s));
      // On one of ours whose shirt read as theirs, a link the players run cannot name him by says a number only when sure: of
      // the unsure ones looked at, none of 20 was right (spec 2080).
      for (const [follow, s] of those) if (s.number === 0) { const tag = agreed(follow, s); if (tag?.sure || side?.(follow) !== "turned") put(follow, tag); }
    }
    for (const [key, tag] of shown) if (key < 0 && !(tag.player === KEEPER && side?.(-1 - key) === "theirs")) put(-1 - key, tag);
    return out;
  };
}
