import type { Observation } from "./labTypes";
import type { PitchPerson, PitchSample } from "./veoPitch";

/* App spec 1610: a pitch track can land on somebody else for a sample or two and come back, and its
 * link to a follow-cam person can blink. This puts both back, for showing and crediting numbers only. */

const SPAN_S = 1.5; // the samples either side of a slip are no further apart than this
const JUMP_M = 2; // off the line between them by more than this, the track itself had slipped
const RUN_MS = 9; // nobody here runs faster, so ends further apart than that are no guide

/** How far (metres) a sample is off the straight line between two others. */
function off(a: PitchSample, s: PitchSample, b: PitchSample): number {
  const f = (s.t - a.t) / (b.t - a.t);
  return Math.hypot(s.x - a.x - (b.x - a.x) * f, s.y - a.y - (b.y - a.y) * f);
}
const near = (a: PitchSample, b: PitchSample) => b.t > a.t && b.t - a.t <= SPAN_S;
const reachable = (a: PitchSample, b: PitchSample) => near(a, b) && Math.hypot(b.x - a.x, b.y - a.y) / (b.t - a.t) <= RUN_MS;

/** The slips in one track: [first, last] sample of each, one or two long. */
function slips(s: PitchSample[]): [number, number][] {
  const alone = s.map((x, i) => i > 0 && i < s.length - 1 && reachable(s[i - 1], s[i + 1]) ? off(s[i - 1], x, s[i + 1]) : 0);
  const out: [number, number][] = [];
  for (let i = 1; i < s.length - 1; i++) {
    // The sample beside a slip is off the line too, but by less.
    if (alone[i] > JUMP_M && alone[i] >= alone[i - 1] && alone[i] >= alone[i + 1]) { out.push([i, i]); i++; }
    else if (i + 2 < s.length && reachable(s[i - 1], s[i + 2]) && [i, i + 1].every(k => off(s[i - 1], s[k], s[i + 2]) > JUMP_M)) { out.push([i, i + 1]); i += 2; }
  }
  return out;
}

/** `seen`: the follow-cam's people, when known. Judged on film (24 December 2026): the person before and after a slip
 * is right when still in the picture; when not, the follow-cam mostly just gave the same player a new id. */
export function steady(people: PitchPerson[], seen: Observation[] = []): PitchPerson[] {
  const out = people.map(p => ({ id: p.id, samples: p.samples.map(s => ({ ...s })) }));
  const key = (t: number, follow: number) => `${t.toFixed(3)}:${follow}`;
  const inPicture = new Set(seen.map(o => key(o.time_s, o.track_id)));
  /** Whose number each follow-cam person carries, and whether that track holds them beside this moment too. */
  const held = new Map<string, { s: PitchSample; steady: boolean }>();
  for (const { samples: s } of out) s.forEach((x, i) => { if (x.follow !== null) held.set(key(x.t, x.follow), { s: x, steady: s[i - 1]?.follow === x.follow || s[i + 1]?.follow === x.follow }); });
  const jumped = out.map(({ samples: s }) => {
    const set = new Set<number>();
    for (const [from, to] of slips(s)) for (let k = from; k <= to; k++) set.add(k);
    // Drawn on the line between the samples either side, which are never slips themselves.
    for (const k of set) {
      let a = k - 1, b = k + 1; while (set.has(a)) a--; while (set.has(b)) b++;
      const f = (s[k].t - s[a].t) / (s[b].t - s[a].t), at = (n: "x" | "y" | "vx" | "vy") => s[a][n] + (s[b][n] - s[a][n]) * f;
      Object.assign(s[k], { x: at("x"), y: at("y"), vx: at("vx"), vy: at("vy") });
    }
    return set;
  });
  const link = (s: PitchSample, follow: number | null) => {
    if (s.follow !== null && held.get(key(s.t, s.follow))?.s === s) held.delete(key(s.t, s.follow));
    s.follow = follow;
    if (follow !== null) held.set(key(s.t, follow), { s, steady: true });
  };
  // Every sample whose neighbours, one or two away, agree on a person it is not linked to.
  const astray: { s: PitchSample; person: number; slipped: boolean }[] = [];
  out.forEach(({ samples: s }, n) => {
    for (let i = 1; i < s.length - 1; i++) {
      const person = s[i - 1].follow;
      if (person === null || s[i].follow === person) continue;
      const to = s[i + 1].follow === person ? i : s[i + 2]?.follow === person ? i + 1 : -1;
      if (to < 0 || !near(s[i - 1], s[to + 1])) continue;
      for (let k = i; k <= to; k++) astray.push({ s: s[k], person, slipped: jumped[n].has(k) });
      i = to;
    }
  });
  for (const { s, person, slipped } of astray) {
    const holder = held.get(key(s.t, person));
    if (!slipped || s.follow === null || !holder) continue;
    if (holder.steady) link(s, null); // two numbers on one person, or one on a stranger: neither
    else { link(holder.s, null); link(s, person); }
  }
  for (const { s, person } of astray) if (s.follow !== person && !held.has(key(s.t, person)) && (s.follow === null || inPicture.has(key(s.t, person)))) link(s, person);
  return out;
}
