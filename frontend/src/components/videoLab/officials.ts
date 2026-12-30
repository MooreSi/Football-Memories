import { behindGoal, crowdBehind } from "./behindGoal";
import { type GoalEnd, pitchKeepers, spanOf } from "./keepers";
import type { KitPrototype, TeamTimeline } from "./kits";
import type { Assignment, Team, TrackLabel } from "./labTypes";
import { heldReferee } from "./refereeHold";
import type { RefereePiece } from "./refereeModel";
import type { PitchPerson, PitchSample } from "./veoPitch";

/* App spec 1410: the goalkeepers and the referee, moment by moment, with no label needed.
 *
 * Once the two team kits are known, the people on the pitch in neither kit are the two keepers and
 * the referee. Keepers are found by where they stand (spec 1260), the referee as the one person in
 * another colour who works inside the pitch. A pitch track passes between people when they cross
 * (NL v Birmingham Rangers: one track is NL's keeper for six minutes, then an outfield player), so
 * tracks are first cut where the shirt colour changes and every stretch is judged on its own.
 *
 * Only positions decide who may be one: a coat on the touchline has the referee's colour. */

export type Official = { role: "goalkeeper" | "referee" | "other"; team: Team | null; from: number; to: number; end?: GoalEnd; /** Kept through a moment the weights were unsure (spec 2190). */ held?: true; /** Behind a goal line too long to be playing (spec 2300): loses our ring too. */ behind?: true };
type Size = { length_m: number; width_m: number };
export type Stretch = { track: number; samples: PitchSample[]; lab: number[] | null };

/** Shirt colour change: medians over CUT_S either side further apart than CUT_LAB. */
const CUT_S = 4, CUT_LAB = 15, CUT_MIN = 4;
/** The referee: time spent REF_EDGE_M or more inside the lines, REF_S or longer, trips nearer the line
 * of up to REF_OUT_S included (a coach steps in for a moment, a referee steps out for one). */
const REF_S = 5, REF_EDGE_M = 3, REF_OUT_S = 5;
/** One referee: a colour with this share of its time worn by two or more people at once is a kit. */
const REF_REACH = 14, REF_CROWD = 0.45, REF_TOTAL_S = 30, REF_FREE = 0.6;
/** A referee keeps moving, a coach on the pitch stands: metres a second over STEP_S steps, judged on
 * stretches of PACE_S or more (measured on seven matches: referees 0.78 to 1.73, coaches 0.12 to 0.52). */
const PACE_S = 15, STEP_S = 3, PACE_MS = 0.65;
/** Someone strolling in the referee's colour is not a second referee: people slower than this share of the
 * candidate's pace (a pace over STROLL_TOP counts as that) are left out of the candidate's group. */
const STROLL = 0.75, STROLL_TOP = 1.1;
/** A referee follows play up and down: the group's spread along the pitch, full marks from this many metres. */
const REF_RANGE_M = 8;

export const labDistance = (a: number[], b: number[]) => Math.hypot(0.25 * (a[0] - b[0]), a[1] - b[1], a[2] - b[2]);
const middle = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[s.length >> 1]; };
const colourOf = (s: PitchSample[]): number[] | null => {
  const labs = s.map(p => p.lab).filter((l): l is number[] => !!l && l.length >= 3);
  return labs.length ? [0, 1, 2].map(i => middle(labs.map(l => l[i]))) : null;
};
const spread = (v: number[]) => { const m = v.reduce((a, b) => a + b, 0) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length); };

/** The sample the colours change at, near a jump at `i`: the medians jump up to half a window early, so
 * the place that leaves the fewest samples on the wrong side of the cut. */
function changeNear(s: PitchSample[], i: number): number {
  const near = s.map((p, j) => ({ ...p, j })).filter(p => p.lab && Math.abs(p.t - s[i].t) <= CUT_S);
  const was = colourOf(near.filter(p => p.j < i))!, is = colourOf(near.filter(p => p.j >= i))!;
  const changed = near.map(p => labDistance(p.lab!, is) < labDistance(p.lab!, was));
  let best = i, wrong = Infinity;
  near.forEach((p, k) => {
    const n = changed.filter((c, m) => c !== (m >= k)).length;
    if (n < wrong && k > 0) { wrong = n; best = p.j; }
  });
  return best;
}

/** A pitch track cut where its shirt colour changes for good: each part is one person. */
export function stretches(person: PitchPerson): Stretch[] {
  const s = [...person.samples].sort((a, b) => a.t - b.t);
  const jump = s.map((p, i) => {
    const before: PitchSample[] = [], after: PitchSample[] = [];
    for (let j = i - 1; j >= 0 && p.t - s[j].t <= CUT_S; j--) if (s[j].lab) before.push(s[j]);
    for (let j = i; j < s.length && s[j].t - p.t <= CUT_S; j++) if (s[j].lab) after.push(s[j]);
    return before.length < CUT_MIN || after.length < CUT_MIN ? 0 : labDistance(colourOf(before)!, colourOf(after)!);
  });
  const cuts = [0];
  for (let i = 1; i < s.length; i++) {
    if (jump[i] < CUT_LAB) continue;
    let top = true;
    for (let j = i - 1; top && j >= 0 && s[i].t - s[j].t <= CUT_S; j--) top = jump[j] < jump[i];
    for (let j = i + 1; top && j < s.length && s[j].t - s[i].t <= CUT_S; j++) top = jump[j] <= jump[i];
    if (top) cuts.push(changeNear(s, i));
  }
  cuts.splice(0, cuts.length, ...[...new Set(cuts)].sort((a, b) => a - b));
  const out: Stretch[] = [];
  for (const [k, from] of cuts.entries()) {
    const samples = s.slice(from, cuts[k + 1] ?? s.length), lab = colourOf(samples), last = out[out.length - 1];
    // A crossing player's colour for a moment is not a change: the shirt comes back.
    if (last && (!lab || !last.lab || labDistance(lab, last.lab) < CUT_LAB)) { last.samples.push(...samples); last.lab = colourOf(last.samples); }
    else out.push({ track: person.id, samples, lab });
  }
  return out;
}

/** The keepers and the referee among a run's pitch tracks: for each track, when it is one of them. */
/** `weighed`: the referee by trained weights (spec 2090); null from it, or none given, leaves him to the position rule. `parts`: `people` already cut, when the caller has them. */
export function pitchOfficials(people: PitchPerson[], size: Size, kits: KitPrototype[], labels: TrackLabel[],
  weighed?: (parts: Stretch[], keepers: ReadonlySet<number>) => RefereePiece[] | null, parts: Stretch[] = people.flatMap(stretches)): Map<number, Official[]> {
  const out = new Map<number, Official[]>();
  const say = (part: Stretch, o: Omit<Official, "from" | "to">) => {
    const [from, to] = spanOf(part.samples);
    out.set(part.track, [...(out.get(part.track) ?? []), { ...o, from, to }]);
  };
  const keepers = pitchKeepers(parts.map((p, id) => ({ id, samples: p.samples })), size, kits, labels);
  for (const [i, k] of keepers) say(parts[i], { role: "goalkeeper", team: k.team, end: k.end });
  const pieces = weighed?.(parts, new Set(keepers.keys())) ?? null;
  if (pieces) {
    judged.add(out);
    const add = (p: RefereePiece, role: "referee" | "other", from = p.from, to = p.to) => { const track = parts[p.stretch].track; out.set(track, [...(out.get(track) ?? []), { role, team: null, from, to }]); };
    const referee = pieces.filter(p => !p.role);
    for (const p of referee) add(p, "referee");
    // Spec 2140: somebody not playing, for as long as he is not the referee.
    for (const p of pieces) if (p.role) {
      let free: [number, number][] = [[p.from, p.to]];
      for (const r of referee) if (r.stretch === p.stretch) free = free.flatMap(([a, b]) => r.to <= a || r.from >= b ? [[a, b] as [number, number]] : ([[a, r.from], [r.to, b]] as [number, number][]).filter(([x, y]) => y > x));
      for (const [from, to] of free) add(p, "other", from, to);
    }
  } else for (const part of refereeParts(parts.filter((_, i) => !keepers.has(i)), size, kits, labels)) say(part, { role: "referee", team: null });
  // Spec 2300: whoever stays behind a goal line, but the keepers and the referee.
  // Spec 2340: and a crowd that waits there, whatever names the tracker gives them.
  const playing = (i: number, t: number) => !keepers.has(i) && !(out.get(parts[i].track) ?? []).some(o => (o.role === "referee" || o.role === "other") && !o.behind && t >= o.from && t <= o.to);
  for (const b of [...behindGoal(parts, size), ...crowdBehind(parts, size, playing)]) {
    const { track } = parts[b.stretch], had = out.get(track) ?? [], apart = (o: Official) => o.to <= b.from || o.from >= b.to;
    if (keepers.has(b.stretch) || had.some(o => o.role === "referee" && !apart(o))) continue;
    const rest = had.flatMap(o => o.role !== "other" || apart(o) ? [o] : [{ ...o, to: b.from }, { ...o, from: b.to }].filter(x => x.to > x.from));
    out.set(track, [...rest, { role: "other", team: null, from: b.from, to: b.to, behind: true }]);
  }
  for (const list of out.values()) list.sort((a, b) => a.from - b.from);
  return out;
}

/** The referee the weights chose, kept through the moments they were unsure of him (spec 2190). The position rule's answer is left as it is. */
export function holdReferee(people: PitchPerson[], found: Map<number, Official[]>): Map<number, Official[]> {
  if (!judged.has(found)) return found;
  const held = heldReferee(people, found);
  judged.add(held);
  return held;
}

/** How fast someone moves on average, jitter smoothed out by STEP_S steps. */
function pace(s: PitchSample[]): number {
  let metres = 0, time = 0, i = 0;
  for (let j = 1; j < s.length; j++) {
    const dt = s[j].t - s[i].t;
    if (dt < STEP_S) continue;
    if (dt <= STEP_S + 2) { metres += Math.hypot(s[j].x - s[i].x, s[j].y - s[i].y); time += dt; }
    i = j;
  }
  return time ? metres / time : 0;
}

function refereeParts(parts: Stretch[], size: Size, kits: KitPrototype[], labels: TrackLabel[]): Stretch[] {
  const players = kits.filter(k => k.team && k.role === "player" && k.lab.length >= 3);
  // Without both teams' kits "neither team's colour" means nothing.
  if (new Set(players.map(k => k.team)).size < 2) return [];
  const said = new Map(labels.map(l => [l.track_id, l.role]));
  const inside = (p: PitchSample) => p.y >= REF_EDGE_M && p.y <= size.width_m - REF_EDGE_M && p.x >= 0 && p.x <= size.length_m;
  const seconds = (p: Stretch) => { const [a, b] = spanOf(p.samples); return b - a; };
  const share = (p: Stretch, role: (r: string | undefined) => boolean) => p.samples.filter(s => s.follow !== null && role(said.get(s.follow))).length / Math.max(1, p.samples.filter(s => s.follow !== null).length);
  const working = parts.flatMap(p => {
    const runs: PitchSample[][] = [];
    for (const s of p.samples) if (inside(s)) {
      const run = runs[runs.length - 1];
      if (run && s.t - run[run.length - 1].t <= REF_OUT_S) run.push(s); else runs.push([s]);
    }
    return runs.map(samples => ({ track: p.track, samples, lab: colourOf(samples) }));
  });
  const could = working.filter(p => p.lab && seconds(p) >= REF_S && (seconds(p) < PACE_S || pace(p.samples) >= PACE_MS) && share(p, r => !!r && r !== "referee") <= 0.5);
  if (!could.length) return [];
  const taught = kits.filter(k => k.role === "referee").map(k => k.lab);
  // The colour worn for longest by one person at a time.
  let best: { score: number; group: Stretch[] } | null = null;
  const paces = new Map(could.map(p => [p, seconds(p) < PACE_S ? Infinity : pace(p.samples)]));
  for (const seed of could) {
    const slowest = STROLL * Math.min(STROLL_TOP, paces.get(seed)!);
    const group = could.filter(p => labDistance(p.lab!, seed.lab!) <= REF_REACH && paces.get(p)! >= slowest), at = new Map<number, number>();
    for (const p of group) for (const s of new Set(p.samples.map(s => Math.round(s.t)))) at.set(s, (at.get(s) ?? 0) + 1);
    const total = at.size, crowded = [...at.values()].filter(n => n > 1).length;
    const yours = group.some(p => share(p, r => r === "referee") >= 0.05) || taught.some(k => labDistance(k, seed.lab!) <= REF_REACH);
    if (!yours && (total < REF_TOTAL_S || crowded > REF_CROWD * total)) continue;
    const range = Math.min(1, spread(group.flatMap(p => p.samples.map(s => s.x))) / REF_RANGE_M);
    const score = (total - 2 * crowded) * range + (yours ? 1e4 : 0);
    if (!best || score > best.score) best = { score, group };
  }
  if (!best) return [];
  const chosen: Stretch[] = [];
  for (const p of best.group.sort((a, b) => seconds(b) * pace(b.samples) - seconds(a) * pace(a.samples))) {
    // One referee at a time: what is left of this stretch outside the ones already chosen.
    const taken = chosen.map(c => spanOf(c.samples));
    const free = p.samples.filter(s => !taken.some(([a, b]) => s.t >= a && s.t <= b));
    if (free.length < p.samples.length * REF_FREE || !free.length) continue;
    if (chosen.some(c => c.samples[0].t > free[0].t && c.samples[c.samples.length - 1].t < free[free.length - 1].t)) continue;
    const part = { ...p, samples: free };
    if (seconds(part) >= REF_S) chosen.push(part);
  }
  return chosen;
}

/** Follow-cam samples meet the pitch tracks this close in time; between two links to the same official
 * up to HOLD_S apart the person is still them. */
const NEAR_S = 0.4, HOLD_S = 4;
/** A keeper seen in his own shirt this long before or after his whole-pitch track was joined to him is still him. */
const LOST_S = 10;

/** Runs whose referee the trained weights chose: there, nobody else is suggested as one at any moment. */
const judged = new WeakSet<Map<number, Official[]>>();

/** Whether someone suggested as referee or goalkeeper is one too many: the referee, that team's keeper
 * or, for a keeper of no known team, both keepers are already found at this moment. */
function taken(spans: Official[], a: Assignment, t: number, weighed: boolean): boolean {
  if (a.role !== "referee" && a.role !== "goalkeeper") return false;
  const now = spans.filter(o => o.role === a.role && o.from - NEAR_S <= t && t <= o.to + NEAR_S);
  if (a.role === "referee") return weighed || now.length > 0;
  return now.some(o => o.team !== null && o.team === a.team) || new Set(now.map(o => o.end)).size === 2;
}

/** Somebody not playing (spec 2140) loses the other side's ring, never ours (on film ours were nearly all players beside a grown-up) unless he waits behind a goal. */
const ourPlayer = (a: Assignment | undefined) => a?.team === "own" && a.role === "player";
const keepsOurs = (o: Official | null | undefined, a: Assignment | undefined) => !!o && !o.behind && (o.role === "other" || !!o.held) && ourPlayer(a);

/** The team timeline with the keepers and the referee found on the pitch. Your own label wins; an
 * official overrules shirt colour and look-alikes (neither knows a keeper in black from a referee from
 * a coat); and while an official is known, nobody else is suggested for that place. `pitch` names
 * follow-cam people by the same `key`. */
export function officialsTimeline(inner: TeamTimeline, key: (track: number, t: number) => number, pitch: PitchPerson[], found: Map<number, Official[]>, labelled: ReadonlySet<number>, clicked?: ReadonlySet<number>): TeamTimeline {
  if (!found.size && !judged.has(found)) return { ...inner, officials: found };
  const links = new Map<number, { t: number; o: Official | null }[]>();
  for (const p of pitch) for (const s of p.samples) {
    if (s.follow === null) continue;
    const o = found.get(p.id)?.find(x => x.from <= s.t && s.t <= x.to) ?? null;
    const list = links.get(s.follow);
    if (list) list.push({ t: s.t, o }); else links.set(s.follow, [{ t: s.t, o }]);
  }
  for (const list of links.values()) list.sort((a, b) => a.t - b.t);
  const same = (a: Official | null, b: Official | null) => !!a && !!b && a.role === b.role && a.end === b.end;
  const officialAt = (person: number, t: number): Official | null => {
    const list = links.get(person);
    if (!list) return null;
    let lo = 0, hi = list.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (list[mid].t < t) lo = mid + 1; else hi = mid; }
    const before = list[lo - 1], after = list[lo];
    const near = [before, after].filter(l => l && Math.abs(l.t - t) <= NEAR_S).sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0];
    if (near) return near.o;
    return before && after && after.t - before.t <= HOLD_S && same(before.o, after.o) ? before.o : null;
  };
  const spans = [...found.values()].flat();
  // Spec 2150: a keeper whose whole-pitch track has lost its link keeps his ring when he was joined to it moments before or after.
  // His shirt alone is not enough: a coach and the referee in black matched our keeper's at Easington.
  const wasHim = (person: number, said: Assignment, t: number) => !!links.get(person)?.some(l => l.o?.role === "goalkeeper" && l.o.team === said.team && Math.abs(l.t - t) <= LOST_S);
  const at = (track: number, t: number): Assignment | undefined => {
    const said = inner.at(track, t), person = key(track, t);
    // Spec 2350: a coach in black was joined to the referee you clicked on, and had his ring; there the weights decide.
    const joined = said?.source === "you" && said.role === "referee" && judged.has(found) && !!clicked && !clicked.has(track);
    if (!joined && (said?.source === "you" || labelled.has(person))) return said;
    const o = officialAt(person, t);
    if (keepsOurs(o, said)) return said;
    if (o) return { team: o.team, role: o.role, source: "model", confidence: 0.8 };
    if (said?.role === "goalkeeper" && said.team && wasHim(person, said, t)) return said;
    return said && taken(spans, said, t, judged.has(found)) ? undefined : said;
  };
  return { at, tracks: inner.tracks, officials: found };
}

export type PitchBasis = "follow" | "earlier" | "kit" | "keeper" | "referee" | null;
export type PitchSeen = { info?: Assignment; basis: PitchBasis };

/** What the whole-pitch view and the 2D pitch show for a pitch track at a moment, given what the
 * follow-cam or the kit said (`seen`), so all three say the same. Your own label wins. While a keeper
 * or the referee is known nobody else is shown as one: a kit or look-alike there gives no team. */
export function officialsView(found: Map<number, Official[]>): (id: number, t: number, seen: PitchSeen) => PitchSeen {
  const spans = [...found.values()].flat();
  return (id, t, seen) => {
    if (seen.info?.source === "you") return seen;
    const o = found.get(id)?.find(x => x.from - NEAR_S <= t && t <= x.to + NEAR_S);
    if (keepsOurs(o, seen.info)) return seen;
    if (o) return { info: { team: o.team ?? (o.role === "goalkeeper" && seen.info?.role === "goalkeeper" ? seen.info.team : null), role: o.role, source: "model", confidence: 0.8 }, basis: o.role === "referee" ? "referee" : o.role === "other" ? "kit" : "keeper" };
    return seen.info && taken(spans, seen.info, t, judged.has(found)) ? { basis: null } : seen;
  };
}
