import { stretchAt } from "./filmPeople";
import type { Film } from "./followNumbers";
import type { TeamTimeline } from "./kits";
import type { Assignment } from "./labTypes";
import type { PitchPerson } from "./veoPitch";

/* App spec 2220: a ring does not change colour for a picture or two.
 *
 * A player running in front of another gave the one behind his colour for one look, and a look too poor to judge took the
 * ring away. Of 72 such flashes on film the colour before and after was the right one in about nine of ten, and in most of
 * the rest it was wrong all along. A real change of person lasts longer than two looks. */

/** Seconds between looks; looks a flash may last; looks alike on each side of it before the ring is held. */
const LOOK_S = 1 / 3, FLASH = 2, STEADY = 5;

const kind = (a: Assignment | undefined): string => a?.role === "referee" ? "referee" : a?.team ?? "none";
const fixed = (a: Assignment | undefined): boolean => a?.source === "you" || (a?.team === "own" && a.role === "goalkeeper");

/* App specs 2230 and 2240: somebody the video goes on following is still the referee, or still not playing.
 *
 * The weights judge everybody ten seconds at a time. One unsure piece left the referee bare for up to a quarter of a minute,
 * and gave a coach the other side's ring where his coat is their colour. Where the same followed person was so just before
 * and just after, he was in between: 54 of 54 looked at for the referee, 71 of 72 for the others. With it on one side only
 * the label had sometimes moved on to somebody else, so that is left alone.
 *
 * App spec 2360: so is an opponent who has no ring for a while (50 of 53 looked at). Ours is not held that way: in half of
 * such gaps the tracker's box was on an opponent crossing in front. For the referee three looks each side are enough over two seconds.
 *
 * App spec 2400: a stray look or two as the referee in the middle does not split his gap, and his ring is held over the other
 * side's too: a dark shirt in poor light reads as theirs.
 *
 * App spec 2420: before the weights knew him it is him already where the whole-pitch view follows one man right through on
 * the same label. Where two are close the view swaps them: coaches in black stood beside Leamington's referee, so nobody
 * else may have his ring in between. After his last sure look the label may move on, so that side is left alone. */

/** The longest gap filled; looks needed on each side of it (the referee's, over BRIEF_S or less), within SIDE_S; and how near in time a second referee rules it out. */
const GAP_S = 15, SIDE = 5, REF_SIDE = 3, BRIEF_S = 2.4, SIDE_S = 3, MEANWHILE_S = 0.5;
/** A longer break than this between two looks and they are not one run. */
const STRAY_S = 1;
type Seen = Map<number, number[]>;

/* App spec 2380: somebody the video's colour could not place, whom the whole-pitch view has in the other side's kit.
 *
 * Their 7 at Wolves stood in full kit for a minute with no ring. The whole-pitch view reads everybody's colour too, over a
 * whole spell: of 81 spells nearest the other side's kit, 78 were in it. Some of those were substitutes by the bags, who
 * hardly move, so he has to walk about or have had their ring already. Coaches wear their team's colours too, along the
 * line, so only looks well inside the pitch count.
 *
 * App spec 2390: low sun turned Easington's red stripes to our amber, and their players ran about with no ring. Somebody who
 * reads nearest our kit but whose whole look says he is not ours is theirs, if he walks about and their kit is not far off. */
/** The pitch in metres; how far inside its lines a look counts. */
export type PitchSize = { length_m: number; width_m: number };
const INSIDE_M = 1;

/** Looks a spell needs; a break that ends it; metres he moves in it, or looks with their ring on the same label; looks that give a kit its colour. */
const SPELL = 5, BREAK_S = 3, WALKS_M = 3, HAD = 10, KIT_LOOKS = 30;
/** The share of a spell his whole look must say "not ours", and how far his colour may be from their kit, where it reads as ours. */
const NOT_OURS = 0.6, SUN = 45;
const middle = (all: number[]) => all.sort((a, b) => a - b)[all.length >> 1];
const colourOf = (labs: number[][]) => [0, 1, 2].map(n => middle(labs.map(l => l[n])));
const THEIRS: Assignment = { team: "opponent", role: "player", source: "kit", confidence: 1 };
/** One look: when, where on the pitch, his colour there, and his ring ("" for none). */
type Look = { t: number; x: number; y: number; lab: number[] | null; is: string };

/** How unlike two colours are: brightness counts for less than the hue. */
const far = (a: number[], b: number[]) => Math.hypot(a[1] - b[1], a[2] - b[2], 0.25 * (a[0] - b[0]));
/** For each label, when it has no ring but the other side's kit: [from, to]. */
function inTheirKit(looks: Map<number, Look[]>, film?: Film): Map<number, [number, number][]> {
  const worn = new Map<string, number[][]>(), found = new Map<number, [number, number][]>();
  for (const line of looks.values()) for (const l of line) if (l.is && l.lab) { const held = worn.get(l.is); if (held) held.push(l.lab); else worn.set(l.is, [l.lab]); }
  const kits = [...worn].filter(([, labs]) => labs.length >= KIT_LOOKS).map(([is, labs]) => [is, colourOf(labs)] as const);
  const theirs = kits.find(([is]) => is === "opponent")?.[1];
  if (!theirs || !kits.some(([is]) => is === "own")) return found;
  for (const [follow, line] of looks) {
    line.sort((a, b) => a.t - b.t);
    const had = line.filter(l => l.is === "opponent").length >= HAD;
    for (let n = 0; n < line.length;) {
      if (line[n].is) { n++; continue; }
      const spell = [line[n++]];
      while (n < line.length && !line[n].is && line[n].t - spell[spell.length - 1].t < BREAK_S) spell.push(line[n++]);
      const walks = spell.some(l => Math.hypot(l.x - spell[0].x, l.y - spell[0].y) >= WALKS_M);
      const labs = spell.flatMap(l => l.lab ? [l.lab] : []);
      if (labs.length < SPELL || !(had || walks) || spell.some(l => film?.looks?.(follow, l.t) === "ours")) continue;
      const colour = colourOf(labs), [nearest] = kits.reduce((best, kit) => far(colour, kit[1]) < far(colour, best[1]) ? kit : best);
      const inTheSun = () => nearest === "own" && walks && far(colour, theirs) < SUN && spell.filter(l => film?.looks?.(follow, l.t) === "not ours").length >= NOT_OURS * spell.length;
      if (nearest !== "opponent" && !inTheSun()) continue;
      const held = found.get(follow), part: [number, number] = [spell[0].t, spell[spell.length - 1].t];
      if (held) held.push(part); else found.set(follow, [part]);
    }
  }
  return found;
}

/* App spec 2440: their goalkeeper wears a colour of his own, so nothing gave him a ring where the weights missed him: Studley's
 * stood in his goal for over a minute with none. Somebody ringless in that goalmouth whose colour is nearest their keeper's
 * is him (14 spells of 14 looked at, up to 19 off; our nearest players there were 25 and 33 off). The referee and whoever
 * tends an injury are nearest the referee's black. He stands on the line, so there looks outside the pitch count too. */
const GOAL_M = 9, WIDE_M = 8, BEHIND_M = 0.5, AT_GOAL = 6, HIS = 20;
/** For each label, when it has no ring but is their keeper in his goal: [from, to]. */
function inTheirGoal(at: TeamTimeline["at"], people: PitchPerson[], { length_m, width_m }: PitchSize): Map<number, [number, number][]> {
  const worn = new Map<string, number[][]>(), bare = new Map<number, { t: number; left: boolean; lab: number[] }[]>(), found = new Map<number, [number, number][]>();
  let left = 0, right = 0;
  for (const p of people) for (const s of p.samples) {
    if (s.follow === null || !s.lab) continue;
    const a = at(s.follow, s.t), end = Math.min(s.x, length_m - s.x), is = a?.team ? `${a.team} ${a.role === "goalkeeper"}` : a?.role;
    if (is) { const held = worn.get(is); if (held) held.push(s.lab); else worn.set(is, [s.lab]); if (is === "opponent true") { if (s.x < length_m / 2) left++; else right++; } }
    else if (end >= -BEHIND_M && end <= GOAL_M && Math.abs(s.y - width_m / 2) <= WIDE_M) { const look = { t: s.t, left: s.x < length_m / 2, lab: s.lab }, held = bare.get(s.follow); if (held) held.push(look); else bare.set(s.follow, [look]); }
  }
  const kits = [...worn].filter(([, labs]) => labs.length >= KIT_LOOKS).map(([is, labs]) => [is, colourOf(labs)] as const), his = kits.find(([is]) => is === "opponent true")?.[1];
  if (!his) return found;
  for (const [follow, all] of bare) {
    const line = all.filter(l => l.left === left > right).sort((a, b) => a.t - b.t);
    for (let n = 0; n < line.length;) {
      const spell = [line[n++]];
      while (n < line.length && line[n].t - spell[spell.length - 1].t < BREAK_S) spell.push(line[n++]);
      if (spell.length < AT_GOAL) continue;
      const colour = colourOf(spell.map(l => l.lab)), off = far(colour, his);
      if (off > HIS || kits.some(([, kit]) => far(colour, kit) < off)) continue;
      const held = found.get(follow), part: [number, number] = [spell[0].t, spell[spell.length - 1].t];
      if (held) held.push(part); else found.set(follow, [part]);
    }
  }
  return found;
}

/** The rings with those gaps filled: the referee's and the other side's where there is none, "not playing" over the other
 *  side's, nothing over ours. When each is seen is worked out once, when first asked. */
function rolesKept(at: TeamTimeline["at"], people: PitchPerson[], film?: Film, size?: PitchSize): TeamTimeline["at"] {
  let hisLooks: Seen = new Map(), early = new Map<number, [number, number, number][]>(), seen: { referee: Seen; other: Seen; opponent: Seen; own: Seen } | null = null, kit = new Map<number, [number, number][]>(), keeper = new Map<number, [number, number][]>();
  const find = () => {
    const found = { referee: new Map() as Seen, other: new Map() as Seen, opponent: new Map() as Seen, own: new Map() as Seen }, looks = new Map<number, Look[]>();
    for (const p of people) for (const s of p.samples) {
      if (s.follow === null) continue;
      const a = at(s.follow, s.t), role = a?.role === "referee" || a?.role === "other" ? a.role : a?.team;
      const inside = !!size && Math.min(s.x, s.y, size.length_m - s.x, size.width_m - s.y) >= INSIDE_M;
      if (inside) { const look: Look = { t: s.t, x: s.x, y: s.y, lab: s.lab, is: role === "own" && a?.role === "goalkeeper" ? "keeper" : role ?? "" }, his = looks.get(s.follow);
      if (his) his.push(look); else looks.set(s.follow, [look]); }
      if (!role) continue;
      const line = found[role].get(s.follow);
      if (line) line.push(s.t); else found[role].set(s.follow, [s.t]);
    }
    for (const those of Object.values(found)) for (const line of those.values()) line.sort((a, b) => a - b);
    kit = inTheirKit(looks, film);
    if (size) keeper = inTheirGoal(at, people, size);
    hisLooks = new Map([...found.referee].map(([follow, line]) => [follow, steadily(line)]));
    early = beforeHim(found.referee);
    return found;
  };
  /** For each label, when it has no ring but the view's one man is surely the referee on it just after: [from, to, when he was]. */
  const beforeHim = (referee: Seen) => {
    const found = new Map<number, [number, number, number][]>();
    for (const { samples } of people) {
      const line = samples.flatMap(s => s.follow === null ? [] : [{ t: s.t, follow: s.follow, is: kind(at(s.follow, s.t)) }]).sort((a, b) => a.t - b.t);
      for (let n = 0; n < line.length;) {
        const { follow, is } = line[n], start = n++;
        while (n < line.length && line[n].is === is && line[n].follow === follow && line[n].t - line[n - 1].t <= STRAY_S) n++;
        const from = line[start].t, to = line[n - 1].t;
        if (is !== "none" || to - from > GAP_S || at(follow, from)?.role === "other") continue;
        const sure = line.slice(n, n + SIDE), when = sure[0]?.t;
        if (sure.length < SIDE || sure.some(l => l.follow !== follow || l.is !== "referee") || when - to > STRAY_S || sure[SIDE - 1].t - when >= SIDE_S) continue;
        if ([...referee].some(([another, seen]) => another !== follow && seen[place(seen, from - MEANWHILE_S)] <= to + MEANWHILE_S)) continue;
        const held = found.get(follow), part: [number, number, number] = [from, to, when];
        if (held) held.push(part); else found.set(follow, [part]);
      }
    }
    return found;
  };
  /** Where `t` falls in a line of times: the first at or after it. */
  const place = (line: number[], t: number) => { let lo = 0, hi = line.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (line[mid] < t) lo = mid + 1; else hi = mid; } return lo; };
  /** The referee's looks without the strays: the page drops one or two on their own as a flash, so no gap begins or ends at them. */
  const steadily = (line: number[]) => {
    const kept: number[] = [];
    for (let n = 0; n < line.length;) { let end = n + 1; while (end < line.length && line[end] - line[end - 1] <= STRAY_S) end++; if (end - n > FLASH) for (let k = n; k < end; k++) kept.push(line[k]); n = end; }
    return kept;
  };
  /** When he was last so before a gap at `t` that is his. */
  const gap = (line: number[] | undefined, t: number, brief = SIDE): number | null => {
    if (!line) return null;
    const n = place(line, t), from = line[n - 1], to = line[n];
    if (from === undefined || to === undefined || to - from > GAP_S) return null;
    const side = to - from <= BRIEF_S ? brief : SIDE;
    return from - line[n - side] <= SIDE_S && line[n + side - 1] - to <= SIDE_S ? from : null;
  };
  /** The other side's ring he had just before and just after, if he had no other in between. */
  const theirs = ({ opponent, own, other }: NonNullable<typeof seen>, follow: number, t: number) => {
    const line = opponent.get(follow), from = gap(line, t);
    if (from === null) return undefined;
    const to = line![place(line!, t)];
    return [own, other].some(those => { const l = those.get(follow), next = l?.[place(l, from)]; return next !== undefined && next < to; }) ? undefined : at(follow, from);
  };
  return (follow, t) => {
    const now = at(follow, t), is = kind(now);
    if (fixed(now) || (is !== "none" && is !== "opponent")) return now;
    const { referee, other } = seen ??= find();
    const coach = is === "opponent" ? gap(other.get(follow), t) : null;
    if (coach !== null) return at(follow, coach);
    const brief = is === "opponent" ? SIDE : REF_SIDE, left = gap(referee.get(follow), t, brief) ?? gap(hisLooks.get(follow), t, brief);
    const during = ([from, to]: readonly number[]) => t >= from - LOOK_S / 2 && t <= to + LOOK_S / 2;
    if (left === null) {
      if (is === "opponent") return now;
      const his = early.get(follow)?.find(during);
      return theirs(seen, follow, t) ?? (kit.get(follow)?.some(during) || keeper.get(follow)?.some(during) ? THEIRS : his ? at(follow, his[2]) : now);
    }
    for (const [another, line] of referee) if (another !== follow && line[place(line, t - MEANWHILE_S)] <= t + MEANWHILE_S) return now;
    return at(follow, left);
  };
}

/** The rings as `raw` has them, but for a flash. What you said, our goalkeeper's ring (one person's, spec 2210) and ours
 *  under somebody the players run knows as one of ours then are never a flash: the tracker's box is on him for that picture. */
export const steadyRings = (raw: TeamTimeline["at"], film?: Film, people: PitchPerson[] = [], size?: PitchSize): TeamTimeline["at"] => { const at = rolesKept(raw, people, film, size); return (follow, t) => {
  const now = at(follow, t), is = kind(now);
  if (fixed(now)) return now;
  /** Looks on this side that are still this ring, or FLASH + 1 for more than a flash. */
  const same = (way: 1 | -1) => { let n = 0; while (n <= FLASH && kind(at(follow, t + way * (n + 1) * LOOK_S)) === is) n++; return n; };
  const before = same(-1);
  if (before >= FLASH) return now;
  const after = same(1);
  if (before + after >= FLASH || (is === "own" && ((film?.who && stretchAt(film.who, follow, t, 0)?.number) ?? -1) >= 0)) return now;
  const from = t - (before + 1) * LOOK_S, to = t + (after + 1) * LOOK_S, held = at(follow, from), was = kind(held);
  if (fixed(held) || fixed(at(follow, to))) return now;
  for (let n = 0; n < STEADY; n++) if (kind(at(follow, from - n * LOOK_S)) !== was || kind(at(follow, to + n * LOOK_S)) !== was) return now;
  // No ring at all is held only while he is known to be in the picture: before he came into it there was none either.
  if (was === "none" && film?.who && !(stretchAt(film.who, follow, from - (STEADY - 1) * LOOK_S, LOOK_S) && stretchAt(film.who, follow, to + (STEADY - 1) * LOOK_S, LOOK_S))) return now;
  return held;
}; };
