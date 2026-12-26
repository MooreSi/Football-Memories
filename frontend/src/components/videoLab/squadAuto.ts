import { clearOf, mean, type Points } from "./squadAlbum";
import { lightless } from "./squadLight";
import type { SquadMark, SquadPiece, SquadTracks } from "./squadNumbers";
import { NOBODY, teach } from "./squadTeach";

/**
 * App spec 1550: who is who among our outfield players, worked out with nobody asked.
 *
 * Stretches of track whose pictures lie together are one player (`squadTeach` explains the numbers a picture
 * is). They are joined two at a time, always the two likeliest to be one player, and never two who were on the
 * pitch together. A player then takes the shirt number most of the readings on all their stretches agree on;
 * where none can be read they are "x1", "x2"... and are shown by an automatic number all the same.
 * Which stretches go together does not depend on your answers, so an answer never renumbers anybody else.
 * Measured with the answers and shirt numbers held back: every one of 106 checked stretches of the
 * Birmingham match, and 327 of 336 of Leamington's, was in a group of that player's own.
 */

/** How far one player's stretches lie apart in a match, beside the scatter inside a stretch: light, distance; and where
 *  the light has been taken out (`squadLight`). */
const DRIFT = 2.5, LEVEL = 1.5;
/** Clear pictures a stretch needs to say who it is. */
const LEAST = 8;
/** Two tracks of one player may overlap this long, and by this share of the shorter. */
const TWICE_S = 2, TWICE = 0.03;
/** Readings that say a group's number, and the share of all its readings that needs, or a smaller one when it is
 *  this many times the next number: misreads scatter. A number is somebody's only with MAKES readings in the match. */
const READ = 3, AGREED = 0.6, LEADS = 0.4, AHEAD = 2.5, MAKES = 15;
/** Two groups read as one number may overlap by this share: some of a stretch can be somebody else's. */
const SHARED = 0.15;
/** A player is seen for at least this much of the film: less is a scrap `teach` may still place. */
const SEEN = 0.05, SEEN_S = 45;
/** Where numbers are read, somebody without one needs this much: a smaller group is mostly a known player seen badly.
 *  Less when they were seen while the player they look like was somewhere else. */
const SEEN_BLANK = 0.12, SEEN_APART = 0.08;
/** Readings, and their share, that can make a second player of a group; and how seldom, for that, its stretches may
 *  change from one number to the other through the match: a substitute comes on once or twice, a misread comes and goes. */
const SECOND = 15, SECOND_SHARE = 0.12, CHANGES = 0.3;
/** A group without a number that known players' numbers were read on, READ times and at this share of how often theirs
 *  are, is those players in one light. */
const THEIRS = 0.1;
/** Read once as a player who is hardly ever on with them (this share of the time: tracks swap) is enough to be that
 *  player, when somebody else would be made of it. */
const GLIMPSED = 0.5, BESIDE = 0.2;
/** A number no group got is a player's all the same when this many stretches say it clearly, by readings and their share,
 *  with this many readings between them, and it is read in the match at least this share of a usual player's. */
const CLEARLY = 5, CLEAR_READ = 1.5, CLEAR_AGREED = 0.75, CLEAR_READS = 8, USUAL = 0.15;
/** Somebody this much of their time within EDGE_M of the edge of the pitch, or past it, does not play: a coach by
 *  the line. Ours by a line were there 0.76 to 1 of the time, and no player seen for five minutes over 0.34. */
const EDGE_M = 2, EDGE = 0.6;
/** Readings a match needs, and per 100 clear pictures, before a player without one means anything. */
const MATCH_READS = 30, SHOWN = 2;

type Group = { pieces: number[]; seconds: number; pictures: number; votes: Map<string, number>; span: [number, number][] };
const overlap = (a: [number, number][], b: [number, number][]) => a.reduce((n, [f, t]) => n + b.reduce((m, [g, u]) => m + Math.max(0, Math.min(t, u) - Math.max(f, g)), 0), 0);

/** What a stretch's readings say of each number, as log chances: a reading is right RIGHT of the time and otherwise any
 *  other number. More than CAP on one stretch are no more witnesses, for they share their light and angle, and TRUST keeps
 *  them light beside the pictures: enough to part two who look nearly alike (dark sleeves in shade), and too little to
 *  part one player by misreads (0.2 did). */
const NUMBERS = 25, RIGHT = 0.75, CAP = 10, TRUST = 0.15;
function shirtChances(votes: Record<string, number>): number[] {
  const total = Object.values(votes).reduce((n, v) => n + v, 0), scale = total ? TRUST * Math.min(1, CAP / total) : 0, odd = Math.log((1 - RIGHT) / 6);
  return Array.from({ length: NUMBERS }, (_, k) => { const own = votes[k + 1] ?? 0; return scale * (own * Math.log(RIGHT) + (total - own) * odd); });
}
/** Log chance of readings that are all of one player, whoever that is. */
const evidence = (r: number[]) => { const top = Math.max(...r); return top + Math.log(r.reduce((n, v) => n + Math.exp(v - top), 0) / r.length); };

/** The stretches that show one player, the most seen first. */
export function groupStretches(d: SquadTracks, points: Points): SquadPiece[][] {
  const all = d.pieces.filter(p => !p.keeper && p.pics && clearOf(p).length >= LEAST), n = all.length, D = points.dims, B = points.spread.map(v => Math.max(0.02, v));
  if (!n) return [];
  // Each group as sums: weight and weighted place per direction, how well one player explains it, its time.
  const W = new Float64Array(n), S = new Float64Array(n * D), fit = new Float64Array(n), sec = new Float64Array(n), live = new Array<boolean>(n).fill(true), of = all.map((_, i) => [i]);
  const from = all.map(p => d.windows[p.w].offset_s + p.from_s), to = all.map(p => d.windows[p.w].offset_s + p.to_s), X = new Float64Array(n * n);
  // Shirt readings too: how much likelier they are on one player than on any, for each number.
  const R = all.map(p => shirtChances(p.votes)), said = R.map(evidence);
  const alone = (i: number) => { let s = 0; for (let k = 0; k < D; k++) s += -0.5 * Math.log1p(B[k] * W[i]) + 0.5 * S[i * D + k] ** 2 / (W[i] + 1 / B[k]); return s; };
  all.forEach((p, i) => { const m = mean(points, clearOf(p)); W[i] = 1 / ((points.light ? LEVEL : DRIFT) + (points.light ?? 1) / m.n); for (let k = 0; k < D; k++) S[i * D + k] = m.at[k] * W[i]; fit[i] = alone(i); sec[i] = to[i] - from[i]; });
  for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) X[i * n + j] = X[j * n + i] = Math.max(0, Math.min(to[i], to[j]) - Math.max(from[i], from[j]));
  const gain = (i: number, j: number) => {
    if (X[i * n + j] > TWICE_S + TWICE * Math.min(sec[i], sec[j])) return -Infinity;
    let s = -fit[i] - fit[j] - X[i * n + j] + evidence(R[i].map((v, k) => v + R[j][k])) - said[i] - said[j]; const w = W[i] + W[j];
    for (let k = 0; k < D; k++) s += -0.5 * Math.log1p(B[k] * w) + 0.5 * (S[i * D + k] + S[j * D + k]) ** 2 / (w + 1 / B[k]);
    return s;
  };
  // Each group's best partner is kept, and worked out again only when it could have changed.
  const best = new Int32Array(n).fill(-1), most = new Float64Array(n).fill(-Infinity);
  const seek = (i: number) => { best[i] = -1; most[i] = -Infinity; for (let j = 0; j < n; j++) if (j !== i && live[j]) { const g = gain(i, j); if (g > most[i]) { most[i] = g; best[i] = j; } } };
  for (let i = 0; i < n; i++) seek(i);
  for (;;) {
    let a = -1;
    for (let i = 0; i < n; i++) if (live[i] && (a < 0 || most[i] > most[a])) a = i;
    if (a < 0 || most[a] <= 0) break;
    const b = best[a];
    W[a] += W[b]; for (let k = 0; k < D; k++) S[a * D + k] += S[b * D + k];
    fit[a] = alone(a); R[a] = R[a].map((v, k) => v + R[b][k]); said[a] = evidence(R[a]); sec[a] += sec[b]; of[a].push(...of[b]); live[b] = false;
    for (let j = 0; j < n; j++) { X[a * n + j] += X[b * n + j]; X[j * n + a] = X[a * n + j]; }
    seek(a);
    for (let j = 0; j < n; j++) if (live[j] && j !== a) {
      if (best[j] === a || best[j] === b) seek(j);
      else { const g = gain(j, a); if (g > most[j]) { most[j] = g; best[j] = a; } }
    }
  }
  return of.map((g, i) => ({ g, i })).filter(({ i }) => live[i]).sort((x, y) => sec[y.i] - sec[x.i] || x.i - y.i).map(({ g }) => g.map(i => all[i]));
}

const winner = (votes: Map<string, number>): { number: string; votes: number } | null => {
  const total = [...votes.values()].reduce((n, v) => n + v, 0), [top, next] = [...votes].sort((a, b) => b[1] - a[1]);
  return top && top[1] >= READ && (top[1] >= AGREED * total || (top[1] >= LEADS * total && top[1] >= AHEAD * (next?.[1] ?? 0))) ? { number: top[0], votes: top[1] } : null;
};

/** A group that is one player and then the like-looking one who came on for them, as two: stretches with no
 *  reading of their own are left for `teach` to place. */
function substitutes(pieces: SquadPiece[], votes: Map<string, number>, at: (p: SquadPiece) => number): SquadPiece[][] {
  const total = [...votes.values()].reduce((n, v) => n + v, 0), names = [...votes].filter(([, v]) => v >= SECOND && v >= SECOND_SHARE * total).map(([n]) => n);
  if (names.length < 2) return [pieces];
  const read = [...pieces].sort((a, b) => at(a) - at(b)).flatMap(p => { const own = winner(new Map(Object.entries(p.votes))); return own && names.includes(own.number) ? [{ p, number: own.number }] : []; });
  const parts = names.map(n => read.filter(r => r.number === n).map(r => r.p)).filter(part => part.length > 1);
  const changes = read.filter((r, i) => i > 0 && r.number !== read[i - 1].number).length;
  return parts.length > 1 && changes <= CHANGES * (read.length - 1) ? parts : [pieces];
}

/** Piece id to player for every stretch of a player found: "8", "x1" where no number was read, or NOBODY for
 *  somebody who is not one of our players. */
export function autoPlayers(d: SquadTracks, marks: SquadMark[], points = d.album && lightless(d)): Map<number, string> {
  const out = new Map<number, string>();
  if (!points) return out;
  const votesOf = (pieces: SquadPiece[]) => { const votes = new Map<string, number>(); for (const p of pieces) for (const [n, v] of Object.entries(p.votes)) votes.set(n, (votes.get(n) ?? 0) + v); return votes; };
  const spanOf = (pieces: SquadPiece[]) => pieces.map((p): [number, number] => [d.windows[p.w].offset_s + p.from_s, d.windows[p.w].offset_s + p.to_s]);
  const groupOf = (pieces: SquadPiece[]): Group => ({ pieces: pieces.map(p => p.id), seconds: pieces.reduce((n, p) => n + p.to_s - p.from_s, 0), pictures: pieces.reduce((n, p) => n + clearOf(p).length, 0), votes: votesOf(pieces), span: spanOf(pieces) });
  const film = d.windows.reduce((n, w) => n + w.duration_s, 0), groups = groupStretches(d, points).flatMap(g => substitutes(g, votesOf(g), p => d.windows[p.w].offset_s + p.from_s)).map(groupOf);
  const enough = Math.max(SEEN_S, SEEN * film), readOf = (g: Group) => [...g.votes.values()].reduce((n, v) => n + v, 0);
  const edge = ([x, y]: [number, number]) => Math.min(x, d.pitch.length_m - x, y, d.pitch.width_m - y) < EDGE_M ? 0.5 : 0;
  const byTheLine = (g: Group) => g.pieces.reduce((n, id) => { const p = d.pieces[id]; return n + (p.to_s - p.from_s) * (edge(p.a) + edge(p.b)); }, 0) >= EDGE * g.seconds;
  // Numbers first. One number may be several groups (sun, shade), but never two people on the pitch together: it goes
  // to the best read of the groups that can all be one player.
  const player = new Map<Group, string>(), wanting = new Map<string, Group[]>(), shown = new Set<Group>(), won = new Map(groups.map(g => [g, byTheLine(g) ? null : winner(g.votes)]));
  for (const g of [...groups].sort((x, y) => (won.get(y)?.votes ?? 0) - (won.get(x)?.votes ?? 0))) { const n = won.get(g)?.number; if (n) wanting.set(n, [...wanting.get(n) ?? [], g]); }
  for (const [number, held] of wanting) {
    const fits = (set: Group[], g: Group) => set.every(h => overlap(h.span, g.span) <= TWICE_S + SHARED * Math.min(g.seconds, h.seconds)), worth = (set: Group[]) => set.reduce((n, g) => n + won.get(g)!.votes, 0);
    const chosen = held.map(first => held.reduce((set, g) => g === first || !fits(set, g) ? set : [...set, g], [first])).reduce((a, b) => worth(b) > worth(a) ? b : a);
    if (chosen.reduce((n, g) => n + g.seconds, 0) < enough || worth(chosen) < MAKES) continue;
    for (const g of chosen) player.set(g, number);
    // Another group read as this number mixes them with somebody: its stretches are theirs where the number was read
    // and they were nowhere else, and the other's while they were. The rest is left for `teach`.
    for (const g of held) if (!chosen.includes(g)) {
      const parts = g.pieces.map(id => { const p = d.pieces[id]; return { p, both: chosen.reduce((n, h) => n + overlap(h.span, spanOf([p])), 0) > TWICE_S, read: winner(new Map(Object.entries(p.votes)))?.number === number }; });
      groups.splice(groups.indexOf(g), 1);
      for (const [own, pieces] of [[true, parts.filter(x => !x.both && x.read)], [false, parts.filter(x => x.both)]] as const) {
        if (!pieces.length) continue;
        const part = groupOf(pieces.map(x => x.p)); groups.push(part);
        if (own) player.set(part, number); else shown.add(part);
      }
    }
  }
  // In low light a player can look like a team-mate from start to end, and only their number tells: those stretches are
  // taken out of the groups the pictures put them in.
  const everything = votesOf(d.pieces.filter(p => !p.keeper)), got = new Set(player.values()), often = [...got].map(n => everything.get(n) ?? 0).sort((a, b) => a - b), usual = often[often.length >> 1] ?? Infinity, clearly = new Map<string, SquadPiece[]>();
  for (const p of d.pieces) {
    const [top] = Object.entries(p.votes).sort((a, b) => b[1] - a[1]);
    if (!p.keeper && top && !got.has(top[0]) && top[1] >= CLEAR_READ && top[1] >= CLEAR_AGREED * Object.values(p.votes).reduce((n, v) => n + v, 0)) clearly.set(top[0], [...clearly.get(top[0]) ?? [], p]);
  }
  for (const [number, own] of clearly) {
    if (own.length < CLEARLY || own.reduce((n, p) => n + p.votes[number], 0) < CLEAR_READS || (everything.get(number) ?? 0) < USUAL * usual) continue;
    const ids = new Set(own.map(p => p.id));
    for (const g of [...groups]) if (g.pieces.some(id => ids.has(id))) {
      const rest = groupOf(g.pieces.filter(id => !ids.has(id)).map(id => d.pieces[id])), was = player.get(g);
      groups.splice(groups.indexOf(g), 1); player.delete(g);
      if (rest.pieces.length) { groups.push(rest); if (was) player.set(rest, was); if (shown.has(g)) shown.add(rest); }
    }
    const theirs = groupOf(own); groups.push(theirs); player.set(theirs, number);
  }
  const known = [...player.keys()], reads = known.reduce((n, g) => n + readOf(g), 0), numbersShow = reads >= MATCH_READS && reads / known.reduce((n, g) => n + g.pictures, 1) * 100 >= SHOWN;
  const numbers = new Set(player.values()), read = reads / known.reduce((n, g) => n + g.pictures, 1);
  const taken = new Set(marks.flatMap(m => m.player?.startsWith("x") ? [m.player] : []));
  let next = 1;
  for (const g of [...groups].sort((a, b) => Math.min(...a.span.map(s => s[0])) - Math.min(...b.span.map(s => s[0])) || a.pieces[0] - b.pieces[0])) {
    if (!player.has(g) && byTheLine(g)) { player.set(g, NOBODY); continue; }
    const theirs = [...g.votes].reduce((n, [k, v]) => n + (numbers.has(k) ? v : 0), 0);
    if (!player.has(g) && numbersShow && theirs >= READ && theirs >= THEIRS * read * g.pictures) continue;
    if (player.has(g) || g.seconds < (numbersShow ? Math.max(enough, (shown.has(g) ? SEEN_APART : SEEN_BLANK) * film) : enough)) continue;
    if (numbersShow) { // Two lights part one player in two: whoever is never on with somebody read here is them, not somebody new.
      const apart = (n: string) => { const own = [...player].filter(([, k]) => k === n).map(([h]) => h); return own.reduce((s, h) => s + overlap(h.span, g.span), 0) <= TWICE_S + BESIDE * Math.min(g.seconds, own.reduce((s, h) => s + h.seconds, 0)); };
      const [first, second] = [...g.votes].filter(([n, v]) => v >= GLIMPSED && numbers.has(n) && apart(n)).sort((a, b) => b[1] - a[1]);
      if (first && first[1] > (second?.[1] ?? 0)) { player.set(g, first[0]); continue; }
    }
    while (taken.has(`x${next}`)) next++;
    player.set(g, `x${next++}`);
  }
  // What you said of one stretch goes for the whole player, when your answers on them agree.
  for (const [g, was] of player) {
    const said = new Set(marks.filter(m => g.pieces.some(id => { const p = d.pieces[id]; return d.windows[p.w].job_id === m.job_id && p.track === m.track && p.from_s <= m.time_s && m.time_s <= p.to_s; })).map(m => m.player));
    const now = said.size === 1 ? [...said][0] : was;
    if (now !== "gk") for (const id of g.pieces) out.set(id, now ?? NOBODY);
  }
  return out;
}

/** The tracks with everybody numbered: the players found here, then your answers and `teach` for the rest.
 *  A shirt number read on a stretch counts only when it is a player's: a misread makes nobody. */
export function numberPlayers(d: SquadTracks, marks: SquadMark[]): SquadTracks {
  const points = d.album && lightless(d), auto = autoPlayers(d, marks, points);
  if (!auto.size) return teach(d, marks, undefined, points);
  const players = new Set([...[...auto.values()].filter(k => k !== NOBODY), ...marks.flatMap(m => m.player ?? [])]);
  const pieces = d.pieces.map((p): SquadPiece => {
    if (p.keeper || !Object.keys(p.votes).length) return p;
    const own = auto.get(p.id), counts = (n: string) => players.has(n) && (own === undefined || own === n);
    return { ...p, said: p.reads.filter(r => players.has(String(r[1]))), votes: Object.fromEntries(Object.entries(p.votes).filter(([n]) => counts(n))), reads: p.reads.filter(r => counts(String(r[1]))) };
  });
  return teach({ ...d, pieces }, marks, auto, points);
}
