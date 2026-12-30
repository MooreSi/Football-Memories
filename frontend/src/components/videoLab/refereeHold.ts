import { type Official, labDistance } from "./officials";
import type { PitchPerson } from "./veoPitch";

/* App spec 2190: the referee keeps his ring through a moment the weights were unsure of him.
 *
 * The weights judge him ten seconds at a time, so one unsure piece took his ring away, or gave him the other side's, while
 * the match video followed the same person all along. On film, 55 of 55 such people who had been the referee for more than six looks
 * were him; every wrong one (a coach, somebody sitting down, a player beside him) had been so for six or fewer. */

/** Looks as the referee within HOLD_S of the moment, the nearest NEAREST_S away or less; and how far his colours may be from what they were. */
const HOLD_S = 10, LOOKS = 8, NEAREST_S = 5, SAME_LAB = 14, SHADE_OF = 9;
/** Looks further apart than this are two spans. Two looks at one moment, this near each other, are one man seen twice, unless the match video follows two. */
const APART_S = 1, MOMENT_S = 0.15, ONE_M = 3;

type Look = Seen & { id: number; lab: number[]; role: Official["role"] | null };
type Seen = { t: number; x: number; y: number; follow: number | null };
const middle = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1];

/** `found` with the referee's gaps filled, one referee at a time. Never a goalkeeper; whoever was "not playing" is him instead for that while. */
export function heldReferee(people: PitchPerson[], found: Map<number, Official[]>): Map<number, Official[]> {
  const followed = new Map<number, Look[]>(), seen = new Map<number, Seen[]>();
  const see = (s: Seen) => { const k = Math.round(s.t), held = seen.get(k); if (held) held.push(s); else seen.set(k, [s]); };
  for (const p of people) for (const s of p.samples) {
    const now = found.get(p.id)?.filter(o => o.from <= s.t && s.t <= o.to) ?? [], role = (now.find(o => o.role !== "other") ?? now[0])?.role ?? null;
    if (role === "referee") see(s);
    if (s.follow === null || !s.lab || s.lab.length < 3) continue;
    const look: Look = { id: p.id, t: s.t, x: s.x, y: s.y, follow: s.follow, lab: s.lab, role }, held = followed.get(s.follow);
    if (held) held.push(look); else followed.set(s.follow, [look]);
  }
  /** Somebody else is seen as the referee at this moment. A stretch of his that was not seen then says nothing. */
  const elsewhere = (l: Seen) => [-1, 0, 1].some(k => seen.get(Math.round(l.t) + k)?.some(s => Math.abs(s.t - l.t) <= MOMENT_S && ((s.follow !== null && s.follow !== l.follow) || Math.hypot(s.x - l.x, s.y - l.y) > ONE_M)));
  const likely = [...followed.values()].map(looks => ({ looks, his: looks.filter(l => l.role === "referee") })).filter(l => l.his.length >= LOOKS).sort((a, b) => b.his.length - a.his.length);
  const add = new Map<number, Official[]>();
  for (const { looks, his } of likely) {
    looks.sort((a, b) => a.t - b.t);
    let last: { id: number; o: Official } | null = null;
    const kept: Look[] = [];
    for (const l of looks) {
      const near = l.role === "referee" || l.role === "goalkeeper" || elsewhere(l) ? [] : his.filter(h => Math.abs(h.t - l.t) <= HOLD_S);
      const shade = near.length < LOOKS ? null : [...near].sort((a, b) => Math.abs(a.t - l.t) - Math.abs(b.t - l.t)).slice(0, SHADE_OF);
      if (!shade || Math.abs(shade[0].t - l.t) > NEAREST_S || labDistance(l.lab, [0, 1, 2].map(i => middle(shade.map(h => h.lab[i])))) >= SAME_LAB) { last = null; continue; }
      kept.push(l);
      if (last && last.id === l.id && l.t - last.o.to <= APART_S) last.o.to = l.t;
      else { last = { id: l.id, o: { role: "referee", team: null, from: l.t, to: l.t, held: true } }; add.set(l.id, [...(add.get(l.id) ?? []), last.o]); }
    }
    kept.forEach(see);
  }
  if (!add.size) return found;
  const out = new Map(found);
  // The page takes the first span that covers a moment, so his go before "not playing".
  for (const [id, his] of add) out.set(id, [...his, ...(found.get(id) ?? [])].sort((a, b) => Number(a.role === "other") - Number(b.role === "other") || a.from - b.from));
  return out;
}
