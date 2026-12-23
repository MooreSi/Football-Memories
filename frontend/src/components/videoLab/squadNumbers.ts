/**
 * App spec 1470 (trial): one identity per player of ours, carried through a whole Veo match.
 *
 * The worker's `squad_tracks.json` gives our pitch tracks in pieces, cut where two of ours meet, with
 * the shirt numbers read on each piece (whole-pitch video) and what may follow what. `carry` finds the
 * cheapest way to give every piece a player: a reading should agree, a track should go on as itself
 * unless the readings say the tracker swapped two players, nobody is in two places or covers ground
 * they could not have run, and your answers always hold. A moment is `sure` within ten seconds of a
 * reading or answer of yours on an unbroken track, or between two that agree; else it is carried.
 * Measured on RCW v Leamington with the readings of a stretch held back: between two readings 86% of
 * tags were right, within ten seconds 83%, further out about half.
 *
 * A player is a shirt number ("8"), the goalkeeper ("gk"), or somebody you added whose number was
 * never read ("x1"). Nobody is named here (owner decision 033).
 */
export type SquadPiece = {
  id: number; w: number; track: number; from_s: number; to_s: number; a: [number, number]; b: [number, number];
  keeper: boolean; votes: Record<string, number>; reads: [number, number, number][];
};
export type SquadLink = { a: number; b: number; kind: "track" | "cross" | "seam" };
export type SquadTracks = {
  version: 1; pitch: { length_m: number; width_m: number }; outfield: number;
  /** `read`: whether shirt numbers were read there (film there, and a kit the reader knows). */
  windows: { job_id: string; offset_s: number; duration_s: number; read?: boolean }[]; pieces: SquadPiece[]; links: SquadLink[];
};
/** Your answer: who this track is at this moment of its window (`null`: not one of ours). */
export type SquadMark = { job_id: string; track: number; time_s: number; player: string | null };
/** A substitution you confirmed, in match time. */
export type SquadSub = { time_s: number; off: string; on: string };
export type SquadTag = { player: string; tag: number };
export type SquadReview = { marks: SquadMark[]; subs: SquadSub[]; tags: SquadTag[] };
export type How = "read" | "you" | "between" | "carried";
/** Who a piece is, and since when to when it is certain (`sure`, in its window's time). */
export type Carried = { player: string | null; sure: [number, number, How][] };
/** `doc`: the tracks as carried, cut where your answers differ from what was read before or after. */
export type Carry = { doc: SquadTracks; players: string[]; of: Map<number, Carried> };

export const NO_SQUAD: SquadReview = { marks: [], subs: [], tags: [] };
export const KEEPER = "gk";

export function isSquadTracks(v: unknown): v is SquadTracks {
  const d = v as SquadTracks;
  return !!d && d.version === 1 && Array.isArray(d.windows) && Array.isArray(d.pieces) && Array.isArray(d.links)
    && typeof d.outfield === "number" && d.pieces.every(p => typeof p.id === "number" && !!p.votes && Array.isArray(p.a) && Array.isArray(p.b));
}

// What each oddity costs, in units of one clear look at a shirt that says otherwise.
const STAY = 0.15, SWAP = 1.4, START = 2, AGAINST = 1.5, MOST_LOOKS = 10, YOURS = 100, NOBODY = 3, OFF_PITCH = 4;
/** Readings that add up to this much make a player: fewer are one bad view of another number. */
const KNOWN = 2.5;
const RUN_MS = 6, SLACK_M = 3, SHARED_S = 0.7, BEAM = 400;
const BREAK_S = 15, NEAR_S = 10, BETWEEN_MEETINGS = 12;
const GONE_S = 60, CHANGE_S = 75;
/** Away for less than this is the app losing somebody, not a substitution. */
const AWAY_S = 150;

const start = (d: SquadTracks, p: SquadPiece) => d.windows[p.w].offset_s + p.from_s;
const end = (d: SquadTracks, p: SquadPiece) => d.windows[p.w].offset_s + p.to_s;
const total = (votes: Record<string, number>) => Object.values(votes).reduce((n, v) => n + v, 0);

const holds = (d: SquadTracks, m: SquadMark) => d.pieces.find(q => d.windows[q.w].job_id === m.job_id && q.track === m.track && q.from_s <= m.time_s && m.time_s <= q.to_s);

/** Cuts a piece halfway between your answer and the nearest reading or answer that says otherwise. */
function cutAtMarks(d: SquadTracks, marks: SquadMark[]): SquadTracks {
  const held = new Map<number, SquadMark[]>();
  for (const m of marks) { const p = holds(d, m); if (p) held.set(p.id, [...(held.get(p.id) ?? []), m]); }
  if (!held.size) return d;
  const pieces: SquadPiece[] = [], first = new Map<number, number>(), last = new Map<number, number>(), links: SquadLink[] = [];
  for (const p of d.pieces) {
    const own = held.get(p.id), cuts: number[] = [];
    if (own) {
      const top = Object.entries(p.votes).sort((a, b) => b[1] - a[1])[0]?.[0];
      const said = [...p.reads.filter(r => String(r[1]) === top).map(r => ({ t: r[0], player: top as string | null, yours: false })), ...own.map(m => ({ t: m.time_s, player: m.player, yours: true }))].sort((a, b) => a.t - b.t);
      said.forEach((s, i) => { const was = said[i - 1]; if (was && was.player !== s.player && (was.yours || s.yours)) cuts.push((was.t + s.t) / 2); });
    }
    const edges = [p.from_s, ...cuts, p.to_s], place = (t: number): [number, number] => { const f = (t - p.from_s) / Math.max(0.1, p.to_s - p.from_s); return [p.a[0] + f * (p.b[0] - p.a[0]), p.a[1] + f * (p.b[1] - p.a[1])]; };
    for (let k = 0; k + 1 < edges.length; k++) {
      const id = pieces.length, reads = cuts.length ? p.reads.filter(r => (k === 0 || r[0] >= edges[k]) && (k + 2 === edges.length || r[0] < edges[k + 1])) : p.reads;
      const votes = cuts.length ? reads.reduce<Record<string, number>>((v, r) => ({ ...v, [r[1]]: (v[r[1]] ?? 0) + r[2] }), {}) : p.votes;
      pieces.push({ ...p, id, from_s: edges[k], to_s: edges[k + 1], a: k ? place(edges[k]) : p.a, b: k + 2 < edges.length ? place(edges[k + 1]) : p.b, reads, votes });
      if (k) links.push({ a: id - 1, b: id, kind: "track" });
      if (!k) first.set(p.id, id);
      last.set(p.id, id);
    }
  }
  return { ...d, pieces, links: [...links, ...d.links.map(l => ({ ...l, a: last.get(l.a)!, b: first.get(l.b)! }))] };
}

type Step = { parent: Step | null; piece: number; player: number };
type State = { cost: number; rank: number; last: Int32Array; /** Stands for `last`, kept up as it changes: far cheaper than comparing or joining it. */ key: number; ahead: number; nobody: number; steps: Step | null };

/** A player's last piece as a number under 2^48; a state's key is the sum over its players. */
const mark = (k: number, piece: number) => {
  let h = Math.imul(piece + 2, 0x9e3779b1) ^ Math.imul(k + 1, 0x85ebca6b); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h ^= h >>> 13;
  return (Math.imul(h, 0x297a2d39) >>> 16) * 0x100000000 + (Math.imul(h ^ (h >>> 16), 0x1b873593) >>> 0);
};
/** Whether `a` is `b` with player `k` last at `piece`. */
const sameBut = (a: Int32Array, b: Int32Array, k: number, piece: number) => { for (let i = 0; i < a.length; i++) if (a[i] !== (i === k ? piece : b[i])) return false; return true; };

export function carry(tracks: SquadTracks, review: SquadReview): Carry {
  const d = cutAtMarks(tracks, review.marks), marked = new Map<number, string | null>();
  for (const m of review.marks) { const p = holds(d, m); if (p) marked.set(p.id, m.player); }
  const order = d.pieces.filter(p => !p.keeper || marked.has(p.id)).sort((p, q) => start(d, p) - start(d, q) || p.id - q.id);
  const seen = new Map<string, number>();
  for (const p of order) for (const [n, v] of Object.entries(p.votes)) seen.set(n, (seen.get(n) ?? 0) + v);
  const players = [...new Set([...[...seen].filter(([, v]) => v >= KNOWN).map(([n]) => n), ...[...marked.values()].filter((v): v is string => v !== null && v !== KEEPER)])].sort(byShirt);
  const K = players.length;
  const byId = new Map(d.pieces.map(p => [p.id, p]));
  const next = new Map<number, number>(), previous = new Map<number, number>(), crossed = new Map<number, number>();
  for (const l of d.links) { if (l.kind === "cross") crossed.set(l.a, l.b); else { next.set(l.a, l.b); previous.set(l.b, l.a); } }
  const linkOf = (a: number, b: number) => next.get(a) === b ? STAY : crossed.get(a) === b ? SWAP : null;

  /** What a piece's readings, your answer and your substitutions cost each player (index K: nobody). */
  const own = new Map<number, Float64Array>();
  for (const p of order) {
    const costs = new Float64Array(K + 1), all = total(p.votes), scale = all > MOST_LOOKS ? MOST_LOOKS / all : 1;
    for (let k = 0; k <= K; k++) {
      costs[k] = AGAINST * scale * (all - (k < K ? p.votes[players[k]] ?? 0 : 0));
      if (marked.has(p.id) && (marked.get(p.id) === null ? k !== K : players[k] !== marked.get(p.id))) costs[k] += YOURS;
      if (k < K && offThen(review.subs, players[k], start(d, p)) && !p.votes[players[k]]) costs[k] += OFF_PITCH;
    }
    costs[K] += NOBODY + Math.min(4, (p.to_s - p.from_s) / 30);
    own.set(p.id, costs);
  }
  // The readings still to come on a track, so a player is not given away just before they are read.
  const ahead = new Map<number, Float64Array>();
  const after = (id: number, k: number) => {
    const same = next.get(id), other = crossed.get(id);
    return Math.min(3, same !== undefined && ahead.has(same) ? STAY + ahead.get(same)![k] : 3, other !== undefined && ahead.has(other) ? SWAP + ahead.get(other)![k] : 3);
  };
  for (let i = order.length - 1; i >= 0; i--) {
    const id = order[i].id;
    ahead.set(id, own.get(id)!.map((c, k) => c + (k < K && next.has(id) ? after(id, k) : 0)));
  }

  const opening = order.length ? start(d, order[0]) + 3 : 0;
  const move = (from: number, p: SquadPiece): number => {
    if (from < 0) return start(d, p) <= opening ? 0.5 : START;
    const q = byId.get(from)!, wait = start(d, p) - end(d, q);
    const link = linkOf(from, p.id);
    if (link !== null && wait >= -SHARED_S) return link;
    const far = Math.hypot(p.a[0] - q.b[0], p.a[1] - q.b[1]), time = Math.max(0, wait);
    // Cuts fall a second or two apart and places are rough, so neither is ruled out, only dear.
    const twice = wait < -SHARED_S ? 1 + Math.min(20, -wait * 1.2) : 0;
    const jump = Math.max(0, far - SLACK_M - RUN_MS * time), leap = jump > 0 ? 5 + Math.min(5, jump * 0.3) : 0;
    return twice + leap + 1.5 + Math.min(2.5, 0.35 * Math.max(0, far - 1.5 * time)) + (time > GONE_S ? 1 : 0) + (next.has(from) ? 1.5 : 0);
  };

  const NONE = new Float64Array(K), onward = new Map(order.map(p => [p.id, Float64Array.from({ length: K }, (_, k) => after(p.id, k))]));
  let beam: State[] = [{ cost: 0, rank: 0, last: new Int32Array(K).fill(-1), key: 0, ahead: 0, nobody: -1, steps: null }];
  for (const p of order) {
    const grown = new Map<number, State>(), costs = own.get(p.id)!, coming = onward.get(p.id)!, until = end(d, p), steps = new Map<number, number>();
    for (const s of beam) {
      for (let k = 0; k <= K; k++) {
        const from = k < K ? s.last[k] : -1;
        let step = s.nobody >= 0 && previous.get(p.id) === s.nobody ? 0 : 0.5;
        if (k < K) { const known = steps.get(from); if (known === undefined) steps.set(from, step = move(from, p)); else step = known; }
        const cost = s.cost + costs[k] + step;
        // The one who is seen longest is the one to follow on from.
        const now = k < K && !(from >= 0 && end(d, byId.get(from)!) > until) ? p.id : from;
        let key = k < K && now !== from ? s.key - mark(k, from) + mark(k, now) : s.key, held = grown.get(key);
        // Two states of one key are the same state but for a clash, which takes the next free key.
        while (held && !sameBut(held.last, s.last, k, now)) held = grown.get(++key);
        if (held && cost >= held.cost) continue;
        const future = k < K ? s.ahead - (from >= 0 ? (onward.get(from) ?? NONE)[k] : 0) + coming[k] : s.ahead;
        let last = held?.last ?? s.last;
        if (!held && now !== from) { last = s.last.slice(); last[k] = now; }
        grown.set(key, { cost, rank: cost + future, last, key, ahead: future, nobody: k === K ? p.id : s.nobody, steps: { parent: s.steps, piece: p.id, player: k } });
      }
    }
    beam = [...grown.values()].sort((a, b) => a.rank - b.rank).slice(0, BEAM);
  }

  const chosen = new Map<number, string | null>();
  for (let s = beam.sort((a, b) => a.cost - b.cost)[0]?.steps ?? null; s; s = s.parent) chosen.set(s.piece, s.player < K ? players[s.player] : null);
  for (const p of d.pieces) if (!chosen.has(p.id)) chosen.set(p.id, p.keeper ? KEEPER : null);
  return { doc: d, players: d.pieces.some(p => chosen.get(p.id) === KEEPER) ? [KEEPER, ...players] : players, of: howSure(d, chosen, review.marks, linkOf) };
}

const byShirt = (a: string, b: string) => (Number(a) || 1000) - (Number(b) || 1000) || a.localeCompare(b);

/** Off by your latest confirmed substitution before `t` that names the player. */
function offThen(subs: SquadSub[], player: string, t: number): boolean {
  const latest = subs.filter(s => s.time_s <= t && (s.off === player || s.on === player)).sort((a, b) => b.time_s - a.time_s)[0];
  return latest?.off === player;
}

function howSure(d: SquadTracks, chosen: Map<number, string | null>, marks: SquadMark[], linkOf: (a: number, b: number) => number | null): Map<number, Carried> {
  const out = new Map<number, Carried>(), lines = new Map<string, SquadPiece[]>(), yours = new Map<number, SquadMark[]>();
  for (const m of marks) { const p = holds(d, m); if (p) yours.set(p.id, [...(yours.get(p.id) ?? []), m]); }
  for (const p of [...d.pieces].sort((a, b) => start(d, a) - start(d, b))) {
    const player = chosen.get(p.id) ?? null;
    out.set(p.id, { player, sure: player === KEEPER ? [[p.from_s, p.to_s, "read"]] : player === null && yours.has(p.id) ? [[p.from_s, p.to_s, "you"]] : [] });
    if (player !== null && player !== KEEPER) lines.set(player, [...(lines.get(player) ?? []), p]);
  }
  for (const [player, line] of lines) {
    // Stretches of one unbroken track, with the moments that say it is this player.
    const chains: SquadPiece[][] = [];
    for (const p of line) { const chain = chains.at(-1); if (chain && linkOf(chain.at(-1)!.id, p.id) !== null) chain.push(p); else chains.push([p]); }
    for (const chain of chains) {
      const known = chain.flatMap((p, i) => {
        const votes = p.votes[player] ?? 0, clear = votes >= 1.5 && votes >= 0.7 * total(p.votes);
        const w = d.windows[p.w].offset_s, times = clear ? p.reads.filter(r => String(r[1]) === player).map(r => ({ t: w + r[0], i, how: "read" as How })) : [];
        // A file without reading times (or an unreadable one): the piece's middle stands for them.
        if (clear && !times.length) times.push({ t: (start(d, p) + end(d, p)) / 2, i, how: "read" });
        return [...times, ...(yours.get(p.id) ?? []).map(m => ({ t: w + m.time_s, i, how: "you" as How }))];
      }).sort((a, b) => a.t - b.t);
      const spans: [number, number, How][] = [];
      known.forEach((k, n) => {
        spans.push([k.t - NEAR_S, k.t + NEAR_S, k.how]);
        const next = known[n + 1];
        if (next && next.t - k.t > 2 * NEAR_S && next.i - k.i <= BETWEEN_MEETINGS) spans.push([k.t + NEAR_S, next.t - NEAR_S, "between"]);
      });
      for (const p of chain) out.get(p.id)!.sure = spans.map(([a, b, how]) => [Math.max(p.from_s, a - d.windows[p.w].offset_s), Math.min(p.to_s, b - d.windows[p.w].offset_s), how] as [number, number, How]).filter(([a, b]) => b > a);
    }
  }
  return out;
}

/** What is not covered by the sure spans of a piece. */
function unsure(p: SquadPiece, c: Carried): [number, number][] {
  const out: [number, number][] = []; let from = p.from_s;
  for (const [a, b] of [...c.sure].sort((x, y) => x[0] - y[0])) { if (a > from + 0.4) out.push([from, a]); from = Math.max(from, b); }
  if (p.to_s > from + 0.4) out.push([from, p.to_s]);
  return out;
}

export type Question = { job_id: string; track: number; time_s: number; match_s: number; seconds: number; player: string | null; options: string[] };

/** The moments worth asking about, the most playing time first: each unsure run of one track. Asked at
 *  the end farthest from what is known, so an answer that agrees settles all of it (a little before it:
 *  a stretch ends where players bunch together); in the middle when
 *  both ends are known (the change is in between) or neither is. */
export function questions(c: Carry, atLeast = 8): Question[] {
  const d = c.doc, runs: { player: string | null; from: number; to: number; seconds: number; before: boolean; after: boolean; parts: [SquadPiece, number, number][] }[] = [];
  const tracks = new Map<string, SquadPiece[]>();
  for (const p of d.pieces) tracks.set(`${p.w}:${p.track}`, [...(tracks.get(`${p.w}:${p.track}`) ?? []), p]);
  for (const line of tracks.values()) {
    // The track as sure and unsure parts in order; neighbouring unsure parts of one player are one run.
    let run = null as (typeof runs)[number] | null, held = null as { player: string | null; to: number } | null;
    for (const p of line.sort((a, b) => a.from_s - b.from_s)) {
      const { player } = c.of.get(p.id)!, gaps = unsure(p, c.of.get(p.id)!); let at = p.from_s;
      if (run && (run.player !== player || p.from_s > run.to + BREAK_S)) run = null;
      const known = (to: number) => { if (run) run.after = true; run = null; held = { player, to }; };
      for (const [a, b] of gaps) {
        if (a > at + 0.4) known(a);
        if (!run) { run = { player, from: a, to: b, seconds: 0, before: !!held && held.player === player && a <= held.to + BREAK_S, after: false, parts: [] }; runs.push(run); }
        run.to = b; run.seconds += b - a; run.parts.push([p, a, b]); at = b;
      }
      if (p.to_s > at + 0.4) known(p.to_s);
    }
  }
  const sureOf = (t: number, p: SquadPiece) => new Set(d.pieces.filter(q => q.id !== p.id && start(d, q) <= t && t <= end(d, q)).filter(q => { const at = t - d.windows[q.w].offset_s; return c.of.get(q.id)!.sure.some(([a, b]) => a <= at && at <= b); }).map(q => c.of.get(q.id)!.player));
  return runs.filter(r => r.seconds >= atLeast).map(r => {
    const target = r.before === r.after ? (r.from + r.to) / 2 : r.before ? r.to - Math.min(4, r.seconds / 2) : r.from + Math.min(4, r.seconds / 2);
    const [p, from, to] = r.parts.find(([, a, b]) => a <= target && target <= b) ?? r.parts[r.before ? r.parts.length - 1 : 0];
    const time_s = Math.round(Math.max(from + 0.1, Math.min(to - 0.1, target)) * 100) / 100, match_s = d.windows[p.w].offset_s + time_s;
    const busy = sureOf(match_s, p), options = c.players.filter(k => k !== KEEPER && !busy.has(k));
    return { job_id: d.windows[p.w].job_id, track: p.track, time_s, match_s, seconds: r.seconds, player: r.player,
      options: r.player && options.includes(r.player) ? [r.player, ...options.filter(o => o !== r.player)] : options };
  }).sort((a, b) => b.seconds - a.seconds);
}

/** How much of our outfield players' tracked time the app is sure of, 0 to 1. */
export function sureShare(c: Carry): number {
  let all = 0, open = 0;
  for (const p of c.doc.pieces) if (c.of.get(p.id)!.player !== KEEPER) { all += p.to_s - p.from_s; open += unsure(p, c.of.get(p.id)!).reduce((n, [a, b]) => n + b - a, 0); }
  return all ? 1 - open / all : 0;
}

/** Each player's spells on the pitch, in match time: a gap under GONE_S is them being hidden. */
export function spells(c: Carry): Map<string, [number, number][]> {
  const d = c.doc, out = new Map<string, [number, number][]>();
  for (const p of [...d.pieces].sort((a, b) => start(d, a) - start(d, b))) {
    const player = c.of.get(p.id)?.player;
    if (!player) continue;
    const held = out.get(player) ?? out.set(player, []).get(player)!, last = held.at(-1);
    if (last && start(d, p) - last[1] < GONE_S) last[1] = Math.max(last[1], end(d, p)); else held.push([start(d, p), end(d, p)]);
  }
  return out;
}

/** Changes to confirm: one player's spell ends and another's begins at about the same time, while the
 *  film covers both sides of it (not at half-time or the ends of the recording). */
export function substitutions(c: Carry, review: SquadReview): SquadSub[] {
  const d = c.doc, on = spells(c), covered = (t: number) => d.windows.some(w => w.offset_s <= t && t <= w.offset_s + w.duration_s);
  const starts = [...on].flatMap(([player, list]) => player === KEEPER ? [] : list.filter((s, i) => !i || s[0] - list[i - 1][1] >= AWAY_S).map(s => ({ player, t: s[0] }))).filter(s => covered(s.t - GONE_S)).sort((a, b) => a.t - b.t);
  const ends = [...on].flatMap(([player, list]) => player === KEEPER ? [] : list.filter((s, i) => i + 1 === list.length || list[i + 1][0] - s[1] >= AWAY_S).map(s => ({ player, t: s[1] }))).filter(s => covered(s.t + GONE_S));
  const out: SquadSub[] = [];
  for (const s of starts) {
    const off = ends.filter(e => e.player !== s.player && Math.abs(e.t - s.t) <= CHANGE_S).sort((a, b) => Math.abs(a.t - s.t) - Math.abs(b.t - s.t))[0];
    if (!off) continue;
    ends.splice(ends.indexOf(off), 1);
    const sub = { time_s: Math.round((off.t + s.t) / 2 * 10) / 10, off: off.player, on: s.player };
    if (!review.subs.some(k => k.off === sub.off && k.on === sub.on && Math.abs(k.time_s - sub.time_s) <= CHANGE_S)) out.push(sub);
  }
  return out;
}

/** Tag numbers: the keeper 1, those who started 2 upwards by shirt, then others as they come on.
 *  Tags already in use (`review.tags`) never change; a newcomer takes the next free number. */
export function squadTags(c: Carry, review: SquadReview): Map<string, number> {
  const out = new Map<string, number>(c.players.includes(KEEPER) ? [[KEEPER, 1]] : []);
  for (const t of review.tags) if (t.player !== KEEPER) out.set(t.player, t.tag);
  const on = spells(c), first = (k: string) => on.get(k)?.[0]?.[0] ?? Infinity;
  const began = Math.min(...[...on.values()].map(s => s[0][0]));
  const rest = c.players.filter(k => !out.has(k) && first(k) < Infinity)
    .sort((a, b) => Number(first(a) > began + 60) - Number(first(b) > began + 60) || (first(a) > began + 60 ? first(a) - first(b) : 0) || byShirt(a, b));
  const used = new Set(out.values());
  let tag = 2;
  for (const k of rest) { while (used.has(tag)) tag++; out.set(k, tag); used.add(tag); }
  return out;
}

export type TagSeen = { player: string; tag: number; sure: boolean; how: How };

/** The tag a window's pitch track carries at a moment of that window. A player is shown once: while two
 *  of their stretches overlap, the one read nearest to that moment has the tag. */
export function tagIndex(c: Carry, tags: Map<string, number>): (jobId: string, track: number, t: number) => TagSeen | null {
  const d = c.doc, by = new Map<string, SquadPiece[]>(), of = new Map<string, SquadPiece[]>();
  const add = (map: Map<string, SquadPiece[]>, key: string, p: SquadPiece) => { const held = map.get(key); if (held) held.push(p); else map.set(key, [p]); };
  for (const p of d.pieces) {
    add(by, `${p.w}:${p.track}`, p);
    const player = c.of.get(p.id)?.player;
    if (player) add(of, `${p.w}:${player}`, p);
  }
  const index = new Map(d.windows.map((w, n) => [w.job_id, n]));
  // A piece starts one sample after the last one ends: the moment between belongs to the later.
  const covers = (p: SquadPiece, t: number) => p.from_s - 0.4 <= t && t <= p.to_s + 0.05;
  const read = (p: SquadPiece, t: number) => Math.min(...p.reads.map(r => Math.abs(r[0] - t)), 1000) + p.id / 1e6;
  return (jobId, track, t) => {
    const w = index.get(jobId), p = by.get(`${w}:${track}`)?.filter(q => covers(q, t)).at(-1), got = p && c.of.get(p.id);
    if (!got || got.player === null || !tags.has(got.player)) return null;
    if (of.get(`${w}:${got.player}`)!.some(q => q.track !== p.track && covers(q, t) && read(q, t) < read(p, t))) return null;
    const spans = got.sure.filter(([a, b]) => a <= t && t <= b), how = spans.find(x => x[2] !== "between")?.[2] ?? spans[0]?.[2] ?? "carried";
    return { player: got.player, tag: tags.get(got.player)!, sure: spans.length > 0, how };
  };
}
