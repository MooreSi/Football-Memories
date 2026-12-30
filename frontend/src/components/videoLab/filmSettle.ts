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

/** How many sure shirts read before the one a stretch is named by must agree, or one with the whole-pitch view having had
 *  that player there for most of this long before it. */
const AGREE = 2, BEFORE_S = 3;
/** Half the time between looks: a stretch goes on this long past the last. */
const HALF_LOOK_S = 1 / 6;

/** App spec 2250: the people with each change of number no earlier than the last shirt read of the one before. The players
 *  run knows only that a change lies between two shirts read, and put some of them seconds before the first: our 8 was 16
 *  for nine seconds with his 8 in plain view. In 23 of 23 looked at the shirt was the earlier player's. */
function lateChanges(film: Film, who: FilmPeople, people: PitchPerson[], tagAt: (track: number, t: number) => TagSeen | null): FilmPeople {
  const linked = new Map<number, [number, string | undefined][]>();
  let spare = 0;
  for (const p of people) for (const { t, follow } of p.samples) if (follow !== null) { const look: [number, string | undefined] = [t, tagAt(p.id, t)?.player], line = linked.get(follow); if (line) line.push(look); else linked.set(follow, [look]); }
  for (const line of who.values()) for (const s of line) spare = Math.max(spare, s.person);
  const viewHas = (follow: number, player: string, t: number) => {
    const looks = (linked.get(follow) ?? []).filter(([at]) => at <= t && t - at <= BEFORE_S);
    return looks.filter(([, is]) => is === player).length * 2 > looks.length;
  };
  const readAs = (follow: number, player: string, from: number, until: number) => (film.reads.get(follow) ?? []).some(([t, is]) => is === player && t >= from && t < until);
  const put: { follow: number; from: number; to: number; number: number }[] = [];
  for (const [follow, line] of who) for (const s of line) {
    const own = String(s.number);
    if (!s.read || s.number <= 0) continue;
    const within = (reads: Film["reads"] | undefined) => (reads?.get(follow) ?? []).filter(([t]) => t >= s.from && t <= s.to).sort((a, b) => a[0] - b[0]);
    const first = within(film.reads).find(([, player]) => player === own)?.[0];
    if (first === undefined) continue;
    // Where one number is part of the other a digit was only hidden: 6 and 16.
    const before = within(film.sure).filter(([t, player]) => t < first && !player.includes(own) && !own.includes(player)), last = before.at(-1);
    if (!last) continue;
    const player = last[1], agreed = before.filter(([, is]) => is === player).length >= AGREE, change = Math.min(last[0] + HALF_LOOK_S, first);
    // Whoever has that number meanwhile: unless his own shirt says so too, the tracker had the two change places.
    const others = [...who].flatMap(([other, its]) => its.filter(o => o !== s && o.read && String(o.number) === player && o.from < change && o.to > s.from).map(o => ({ other, o })));
    if (agreed ? others.some(({ other, o }) => readAs(other, player, Math.max(o.from, s.from), change)) : others.length > 0 || !viewHas(follow, player, last[0])) continue;
    put.push({ follow, from: s.from, to: change, number: Number(player) }, ...others.map(({ other, o }) => ({ follow: other, from: Math.max(o.from, s.from), to: Math.min(o.to, change), number: s.number })));
  }
  const out: FilmPeople = new Map(who);
  for (const p of put) out.set(p.follow, (out.get(p.follow) ?? []).flatMap(s => s.from > p.from || s.to < p.to ? [s]
    : [{ ...s, to: p.from }, { ...s, from: p.from, to: p.to, person: ++spare, number: p.number }, { ...s, from: p.to }].filter(piece => piece.to > piece.from)));
  return out;
}

/** Looks the whole-pitch view had somebody else of ours there, and how long before the first shirt read it changed over. */
const HAD = 6, AHEAD_S = 1;
/** The share of those looks at which that other may be somewhere else in the picture. */
const ELSEWHERE = 0.2;

/** App spec 2370: the people with a number kept from reaching back past the moment two players crossed. The tracker's label
 *  moves from one to the other there, and the shirt read afterwards named all of it: a blond boy was our 7 for six seconds.
 *  Of 23 in eight matches 21 were right on film, one wrong, one hard to tell. Where the view changed only as the shirt was read, the shirt was right all along. */
function untilCrossed(film: Film, who: FilmPeople, people: PitchPerson[], tagAt: (track: number, t: number) => TagSeen | null): FilmPeople {
  const linked = new Map<number, [number, string][]>(), whereIs = new Map<string, [number, number][]>();
  let spare = 0;
  const add = <K, V>(to: Map<K, V[]>, key: K, value: V) => { const line = to.get(key); if (line) line.push(value); else to.set(key, [value]); };
  for (const line of who.values()) for (const s of line) spare = Math.max(spare, s.person);
  for (const p of people) for (const { t, follow } of p.samples) {
    const player = follow === null ? undefined : tagAt(p.id, t)?.player;
    if (follow === null || !player || player === KEEPER) continue;
    add(linked, follow, [t, player]); add(whereIs, player, [t, follow]);
  }
  /** `before`: whose shirt was read on the label just before, whom the view need not have had for longer: our 7 was 6 as he ran
   *  off after scoring, his 7 read once. */
  const until = (follow: number, s: Stretch, before: string | undefined): { player: string; to: number } | null => {
    const own = String(s.number);
    if (!s.read || s.number <= 0) return null;
    const first = Math.min(...(film.reads.get(follow) ?? []).filter(([t, player]) => player === own && t >= s.from && t <= s.to).map(([t]) => t));
    if (!Number.isFinite(first) || first - s.from < AHEAD_S) return null;
    const looks = new Map<string, number[]>();
    for (const [t, player] of linked.get(follow) ?? []) if (t >= s.from && t < first) add(looks, player, t);
    const [player, times] = [...looks].filter(([is]) => is !== own).sort((a, b) => b[1].length - a[1].length)[0] ?? [];
    if (!player || !times || times.length < HAD || (before !== player && times.length < (looks.get(own)?.length ?? 0)) || !/^\d+$/.test(player)) return null;
    const last = Math.max(...times);
    // It changes over once. Where it went back and forth our 7 was ours all along, with the 7 on his shorts in view.
    if (first - last < AHEAD_S || looks.get(own)?.some(t => t < last)) return null;
    const others = [...who].flatMap(([other, line]) => other === follow ? [] : line.filter(o => String(o.number) === player));
    const elsewhere = (t: number) => others.some(o => o.from <= t && t <= o.to) || (whereIs.get(player) ?? []).some(([at, on]) => on !== follow && Math.abs(at - t) < HALF_LOOK_S);
    return times.filter(elsewhere).length > times.length * ELSEWHERE ? null : { player, to: last + HALF_LOOK_S };
  };
  return new Map([...who].map(([follow, line]) => [follow, line.flatMap((s, n) => {
    const was = until(follow, s, line[n - 1]?.read ? String(line[n - 1].number) : undefined);
    return was ? [{ ...s, to: was.to, person: ++spare, number: Number(was.player) }, { ...s, from: was.to }] : [s];
  })]));
}

type Seen = { looks: number; outside: number; as: Map<string, number> };

/** The film with its people put right. `tagAt`: who a whole-pitch track is at a moment. */
export function settleFilm(film: Film | undefined, people: PitchPerson[], tagAt: (track: number, t: number) => TagSeen | null): Film | undefined {
  if (!film?.who) return film;
  const who = untilCrossed(film, lateChanges(film, film.who, people, tagAt), people, tagAt);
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
