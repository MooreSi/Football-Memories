import { cutPieces, KEEPER, type Carry, type Question, type SquadMark, type SquadPiece, type SquadTracks } from "./squadNumbers";

/**
 * App spec 1500: your answers teach the app what each of our players looks like in this match.
 *
 * The worker's `album` holds every usable picture of ours as a few numbers in which our players differ
 * most, made without knowing who anybody is: within one stretch of track they scatter by 1 in every
 * direction, between players by `spread`. So a player is a place among those numbers. An answer puts the
 * pictures of its stretch there; the place is as certain as the answers behind it, and a picture far
 * from every known place is nobody the app has been shown. Stretches it is then very sure of sharpen
 * the places. Everything is worked out again from the answers each time: nothing learnt is saved.
 */
export type SquadAlbum = { dims: number; step: number; spread: number[]; data: string };
export type SquadPics = { first: number; t: number[]; clear: string };

/** How far the same player's stretches lie apart: light and distance change more slowly than a stretch lasts. */
const DRIFT = 0.3;
/** Pictures this near in time are judged together; how sure that must be to be shown. */
const SPAN_S = 3, SURE = 0.6, EVERY_S = 1, LEAST = 3;
/** Evidence for another player before the player on a stretch is taken to have changed; pictures are not separate witnesses. */
const CHANGE = 6, WEIGHT = 0.5;
/** A stretch this surely one player, with this many clear pictures, teaches too. */
const SHARPEN = 0.95, ENOUGH = 8, ROUNDS = 2;
/** Log chance given to a player when the pictures look like nobody shown yet. */
const UNKNOWN = -2, LOWEST = -9;
/** A question teaches when its answer would settle at least this many seconds. */
const TEACHES_S = 45;
/** Only a stretch with this many clear pictures is asked about to teach, and only stretches this surely the same player count
 *  towards it: a short one of two players looks a little like everybody. */
const ASKED = 24, SAME = 0.8;
/** What a question in another part is worth beside one in the part you have open: changing part costs you time. */
const AWAY = 0.6;
/** An answer speaks for the pictures this near it: further along the track may have gone over to somebody else. */
const VOUCHES_S = 15;
/** Somebody you said is not one of ours. */
const NOBODY = "none";

type Points = { dims: number; spread: number[]; at: Float32Array };
const decoded = new WeakMap<SquadAlbum, Points>();
function pointsOf(album: SquadAlbum): Points {
  let held = decoded.get(album);
  if (!held) {
    const raw = atob(album.data), at = new Float32Array(raw.length);
    for (let i = 0; i < raw.length; i++) { const v = raw.charCodeAt(i); at[i] = (v > 127 ? v - 256 : v) * album.step; }
    held = { dims: album.dims, spread: album.spread, at }; decoded.set(album, held);
  }
  return held;
}

type Mean = { at: Float64Array; n: number };
function mean(points: Points, places: number[]): Mean {
  const at = new Float64Array(points.dims);
  for (const i of places) for (let d = 0; d < points.dims; d++) at[d] += points.at[i * points.dims + d];
  for (let d = 0; d < points.dims; d++) at[d] /= Math.max(1, places.length);
  return { at, n: places.length };
}
const noise = (n: number) => DRIFT + 1 / Math.max(1, n);

/** A place: where it is and how uncertain, per direction. */
type Place = { at: Float64Array; doubt: Float64Array };
/** A player: where all their pictures together put them, and where each stretch you answered does: low sun and
 *  shade, near and far can show one player in two places whose middle is neither. */
type Known = { player: string; places: Place[] };
function placeOf(points: Points, seen: Mean[]): Place {
  const at = new Float64Array(points.dims), doubt = new Float64Array(points.dims);
  for (let d = 0; d < points.dims; d++) {
    let weight = 1 / Math.max(0.05, points.spread[d]), sum = 0;
    for (const m of seen) { const w = 1 / noise(m.n); weight += w; sum += w * m.at[d]; }
    at[d] = sum / weight; doubt[d] = 1 / weight;
  }
  return { at, doubt };
}
const known = (points: Points, player: string, answers: Mean[], more: Mean[]): Known => ({ player, places: [placeOf(points, [...answers, ...more]), ...(answers.length + more.length > 1 ? answers.map(m => placeOf(points, [m])) : [])] });

/** Log chance of each player for these pictures together, the last for nobody shown yet. */
function chances(points: Points, everybody: Known[], m: Mean, unmet = 1): number[] {
  const off = noise(m.n), fit = (p: Place) => { let s = 0; for (let d = 0; d < points.dims; d++) { const v = p.doubt[d] + off; s -= 0.5 * ((m.at[d] - p.at[d]) ** 2 / v + Math.log(v)); } return s; };
  const out = everybody.map(k => Math.max(...k.places.map(fit)));
  let other = 0; for (let d = 0; d < points.dims; d++) { const v = points.spread[d] + off; other -= 0.5 * (m.at[d] ** 2 / v + Math.log(v)); }
  out.push(other + Math.log(unmet));
  const top = Math.max(...out), all = Math.log(out.reduce((n, v) => n + Math.exp(v - top), 0)) + top;
  return out.map(v => Math.max(LOWEST * 2, v - all));
}

/** The likeliest place at each picture of a stretch when a change of player costs CHANGE. */
function steady(rows: number[][]): number[] {
  const K = rows[0].length, came: number[][] = []; let cost: number[] = new Array(K).fill(0);
  for (const row of rows) {
    const best = cost.indexOf(Math.min(...cost)), limit = cost[best] + CHANGE;
    came.push(cost.map((c, k) => c > limit ? best : k));
    cost = cost.map((c, k) => Math.min(c, limit) - WEIGHT * Math.max(LOWEST, row[k]));
  }
  const path = [cost.indexOf(Math.min(...cost))];
  for (let i = rows.length - 1; i > 0; i--) path.push(came[i][path[path.length - 1]]);
  return path.reverse();
}

const picturesOf = (p: SquadPiece) => (p.pics?.t ?? []).map((_, i) => p.pics!.first + i);
const clearOf = (p: SquadPiece) => picturesOf(p).filter((_, i) => p.pics!.clear[i] === "1");

/** Shirt numbers this well read, and this much agreed, say whose pictures a stretch holds, as an answer does. */
const READ = 2.5, AGREED = 0.85;
const readAs = (p: SquadPiece) => { const all = Object.values(p.votes).reduce((n, v) => n + v, 0), top = Object.entries(p.votes).sort((a, b) => b[1] - a[1])[0]; return top && top[1] >= READ && top[1] >= AGREED * all ? top[0] : null; };
/** Whether answers can teach this match: it has the pictures. */
export const canTeach = (d: SquadTracks) => !!d.album;

/** The tracks with what your answers teach on them, as if shirt numbers had: `looks` and `seen` on each piece. */
export function teach(tracks: SquadTracks, marks: SquadMark[]): SquadTracks {
  if (!canTeach(tracks)) return tracks;
  const points = pointsOf(tracks.album!), outfield = tracks.pieces.filter(p => !p.keeper && p.pics?.t.length);
  // Your answers: each picture of an answered stretch belongs to the answer nearest in time.
  const shown = new Map<string, Mean[]>(), answered = new Set<number>();
  for (const p of outfield) {
    const own = marks.filter(m => m.job_id === tracks.windows[p.w].job_id && m.track === p.track && p.from_s <= m.time_s && m.time_s <= p.to_s);
    const read = own.length ? null : readAs(p), sharp = read ? clearOf(p) : [];
    if (read && sharp.length >= LEAST) { answered.add(p.id); const m = mean(points, sharp), held = shown.get(read); if (held) held.push(m); else shown.set(read, [m]); }
    if (!own.length) continue;
    answered.add(p.id);
    const said = new Map<string, number[]>(), nearest = (t: number) => own.reduce((a, b) => Math.abs(b.time_s - t) < Math.abs(a.time_s - t) ? b : a), by = (t: number) => Math.abs(nearest(t).time_s - t) <= VOUCHES_S;
    const clear = p.pics!.t.some((t, i) => p.pics!.clear[i] === "1" && by(t));
    p.pics!.t.forEach((t, i) => {
      if (!by(t) || (clear && p.pics!.clear[i] !== "1")) return;
      const near = nearest(t), key = near.player ?? `${NOBODY}${p.id}`;
      const held = said.get(key); if (held) held.push(p.pics!.first + i); else said.set(key, [p.pics!.first + i]);
    });
    for (const [player, places] of said) { const held = shown.get(player), m = mean(points, places); if (held) held.push(m); else shown.set(player, [m]); }
  }
  const players = [...shown.keys()].filter(k => !k.startsWith(NOBODY) && k !== KEEPER), unmet = Math.max(1, tracks.outfield - players.length);
  if (!shown.size) return tracks;
  let places = [...shown].map(([player, answers]) => known(points, player, answers, []));
  const stretch = new Map(outfield.map(p => { const c = clearOf(p); return [p.id, c.length >= ENOUGH ? mean(points, c) : null]; }));
  for (let round = 0; round < ROUNDS; round++) {
    const more = new Map([...shown.keys()].map(k => [k, [] as Mean[]]));
    for (const p of outfield) {
      const m = answered.has(p.id) ? null : stretch.get(p.id);
      if (!m) continue;
      const c = chances(points, places, m, unmet), k = c.indexOf(Math.max(...c));
      if (k < places.length && Math.exp(c[k]) >= SHARPEN) more.get(places[k].player)!.push(m);
    }
    places = [...shown].map(([player, answers]) => known(points, player, answers, more.get(player)!));
  }
  const none = places.map(p => p.player.startsWith(NOBODY) || p.player === KEEPER), keeping = (p: SquadPiece) => tracks.pieces.filter(q => q.keeper && q.w === p.w && q.from_s < p.to_s && p.from_s < q.to_s);

  const cuts = new Map<number, number[]>();
  for (const p of outfield) {
    if (p.pics!.t.length < 8) continue;
    const path = steady(picturesOf(p).map(i => chances(points, places, mean(points, [i]), unmet))), at: number[] = [];
    for (let i = 1; i < path.length; i++) if (path[i] !== path[i - 1]) at.push((p.pics!.t[i - 1] + p.pics!.t[i]) / 2);
    if (at.length) cuts.set(p.id, at);
  }
  const d = cutPieces(tracks, cuts);
  return { ...d, looks: players, pieces: d.pieces.map(p => {
    if (p.keeper || !p.pics?.t.length) return p;
    const t = p.pics.t, all = picturesOf(p), sum = new Array(places.length + 1).fill(0), seen: SquadPiece["seen"] = [];
    let last = -Infinity, a = 0, b = 0;
    t.forEach(now => {
      while (now - t[a] > SPAN_S) a++;
      while (b < t.length && t[b] - now <= SPAN_S) b++;
      const c = chances(points, places, mean(points, all.slice(a, b)), unmet);
      c.forEach((v, k) => { sum[k] += Math.max(LOWEST, v); });
      if (b - a < LEAST || now - last < EVERY_S - 0.1) return;
      last = now;
      const k = c.indexOf(Math.max(...c));
      if (k < places.length && !none[k] && Math.exp(c[k]) >= SURE) seen.push([now, places[k].player, Math.round(Math.exp(c[k]) * 100) / 100]);
    });
    // A track of ours that looks like our goalkeeper all along is them, unless they are somewhere else then.
    const gk = places.findIndex(q => q.player === KEEPER);
    if (gk >= 0 && t.length >= LEAST && sum[gk] / t.length > Math.log(SURE) && !keeping(p).length) return { ...p, keeper: true };
    const looks: Record<string, number> = {}; let nobody = UNKNOWN;
    places.forEach((q, k) => { const v = sum[k] / t.length; if (none[k]) nobody = Math.max(nobody, v); else looks[q.player] = v; });
    const best = Math.max(...Object.values(looks), LOWEST), other = sum[places.length] / t.length;
    // More like nobody shown yet than like anybody: they keep their order, but no better than a stranger's chance.
    if (other > best) for (const k of Object.keys(looks)) looks[k] -= Math.max(0, best - UNKNOWN);
    return { ...p, looks: { ...looks, [NOBODY]: nobody }, views: t.length, seen };
  }) };
}

/** Log odds that two stretches are one player, from their mean looks. */
function alike(points: Points, a: Mean, b: Mean): number {
  let s = 0; const na = noise(a.n), nb = noise(b.n);
  for (let d = 0; d < points.dims; d++) {
    const B = points.spread[d], va = B + na, vb = B + nb, det = va * vb - B * B, x = a.at[d], y = b.at[d];
    s += -0.5 * ((vb * x * x - 2 * B * x * y + va * y * y) / det + Math.log(det)) + 0.5 * (x * x / va + Math.log(va) + y * y / vb + Math.log(vb));
  }
  return s;
}

/** The questions whose answers teach the most, the most first: somebody in plain view who looks like much of
 *  the match the app is not sure of. Each one takes what it would settle out of the ones after it. `here`: the
 *  part you have open, asked in first when it teaches nearly as much. */
export function lessons(c: Carry, unsureOf: (p: SquadPiece) => number, answered: (p: SquadPiece) => boolean, here?: string): Question[] {
  const d = c.doc;
  if (!d.album) return [];
  const points = pointsOf(d.album), open = d.pieces.filter(p => !p.keeper && p.pics).map(p => ({ p, left: unsureOf(p), m: mean(points, picturesOf(p)), clear: clearOf(p).length })).filter(x => x.left > 0.5 && x.m.n >= LEAST);
  const asks = open.filter(x => x.clear >= ASKED && x.p.plain?.length && !answered(x.p));
  const same = asks.map(a => Float32Array.from(open, o => { const same = a.p === o.p ? 1 : 1 / (1 + Math.exp(-alike(points, a.m, o.m))); return same >= SAME ? same : 0; }));
  const left = Float64Array.from(open, o => o.left), out: Question[] = [], worth = asks.map(a => !here || d.windows[a.p.w].job_id === here ? 1 : AWAY);
  for (;;) {
    let best = -1, most = 0, top = 0;
    same.forEach((row, i) => { let gain = 0; for (let k = 0; k < row.length; k++) gain += row[k] * left[k]; if (gain > TEACHES_S && gain * worth[i] > top) { top = gain * worth[i]; most = gain; best = i; } });
    if (best < 0) return out;
    const { p } = asks[best], middle = (p.from_s + p.to_s) / 2, time_s = p.plain!.reduce((a, b) => Math.abs(b - middle) < Math.abs(a - middle) ? b : a), player = c.of.get(p.id)?.player ?? null, options = c.players.filter(k => k !== KEEPER);
    out.push({ job_id: d.windows[p.w].job_id, track: p.track, time_s, match_s: d.windows[p.w].offset_s + time_s, seconds: unsureOf(p), player, teaches: most, options: player && options.includes(player) ? [player, ...options.filter(o => o !== player)] : options });
    same[best].forEach((v, k) => { left[k] *= 1 - v; });
  }
}
