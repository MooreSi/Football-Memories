import { UNKNOWN } from "./squadTeach";
import { KEEPER, KEEP_S, spoken, type Carried, type SquadPiece, type SquadTracks } from "./squadNumbers";

/**
 * App spec 1700: a number stays on its track until another is seen for sure.
 *
 * `carry` finds the likeliest player for every piece of track, but where nothing was read a guess can fall on somebody
 * else and back again, while the player plainly has not changed. So a guess never takes a number away: between two
 * sightings of one player the track is theirs, and between two players it changes once, where that fits best. A track
 * nobody was seen on goes to whoever it looks like among those who are not somewhere else at the time.
 *
 * App spec 1710: so does the part of a track where its own player is surely somewhere else. Following went over to
 * somebody whose shirt was never read, and their build, hair and boots say who.
 */

/** Seconds a piece is sure for to be a sighting; a longer gap than SAME_TRACK_S in a track may have changed player unseen. */
const SIGHTING_S = 1, SAME_TRACK_S = 1.5;
/** Between two players the change goes where it was already put, unless another place fits better by more than this. */
const MOVED = 0.01;
/** What a second beside the same player elsewhere costs, less when that one is a guess too; more of the time than CLASH, and it is nobody. */
const TWICE = 0.5, GUESSED = 0.5, CLASH = 0.5, ROUNDS = 3;
/** The share of a piece its player is seen for sure on another track, from which the piece is somebody else's. */
const ELSEWHERE = 0.5;

/** Looks more like somebody known not to be ours than like any player: a coach by the line, or your answer. */
const stranger = (p: SquadPiece) => { const { none = UNKNOWN, ...players } = p.looks ?? {}; return none > UNKNOWN && none > Math.max(...Object.values(players)); };

/** Pictures that show whether somebody looks like one of the players at all. */
const VIEWS = 6;
/** Looks more like nobody shown yet than like any player, over a whole track: often their goalkeeper, in a kit near ours. */
function unlike(line: SquadPiece[], players: string[]): boolean {
  const shown = line.filter(p => p.looks && p.views), views = shown.reduce((n, p) => n + p.views!, 0);
  return views >= VIEWS && shown.reduce((n, p) => n + p.views! * Math.max(...players.map(k => p.looks![k] ?? UNKNOWN)), 0) <= UNKNOWN * views;
}

/** `chosen` is changed in place. `cost`: how badly a piece fits a player. */
export function keepNumbers(d: SquadTracks, chosen: Map<number, string | null>, yours: Map<number, string | null>, held: Map<number, Carried>, cost: (p: SquadPiece, player: string) => number, players: string[]) {
  const from = (p: SquadPiece) => d.windows[p.w].offset_s + p.from_s, to = (p: SquadPiece) => d.windows[p.w].offset_s + p.to_s, secs = (line: SquadPiece[]) => line.reduce((n, p) => n + p.to_s - p.from_s, 0);
  const tracks = new Map<string, SquadPiece[]>(), unseen: SquadPiece[][] = [];
  for (const p of d.pieces) if (!p.keeper && chosen.get(p.id) !== KEEPER) { const k = `${p.w}:${p.track}`, line = tracks.get(k); if (line) line.push(p); else tracks.set(k, [p]); }
  for (const all of tracks.values()) {
    const lines: SquadPiece[][] = [];
    for (const p of all.sort((a, b) => a.from_s - b.from_s)) { const line = lines.at(-1); if (line && p.from_s - line.at(-1)!.to_s <= SAME_TRACK_S) line.push(p); else lines.push([p]); }
    for (const line of lines) {
      const at = line.flatMap((p, i) => yours.has(p.id) || (chosen.get(p.id) !== null && held.get(p.id)!.sure.reduce((n, [a, b]) => n + b - a, 0) >= SIGHTING_S) ? [i] : []);
      if (!at.length) { if (secs(line.filter(stranger)) * 2 <= secs(line)) unseen.push(line); continue; }
      const put = (first: number, end: number, player: string | null) => { for (let i = first; i < end; i++) chosen.set(line[i].id, player); }, who = (i: number) => chosen.get(line[i].id)!;
      // Before the first sighting and after the last: as far as anything is seen there, or for KEEP_S.
      const first = at[0], last = at.at(-1)!, reaches = (i: number, gap: number) => spoken(line[i]) || gap <= KEEP_S;
      for (let i = first - 1; i >= 0 && reaches(i, line[first].from_s - (line[i].from_s + line[i].to_s) / 2); i--) put(i, i + 1, who(first));
      for (let i = last + 1; i < line.length && reaches(i, (line[i].from_s + line[i].to_s) / 2 - line[last].to_s); i++) put(i, i + 1, who(last));
      for (let n = 0; n + 1 < at.length; n++) {
        const [i, j] = [at[n], at[n + 1]], a = who(i), b = who(j);
        if (a === b) { put(i + 1, j, a); continue; }
        if (a === null || b === null) continue;
        let best = i + 1, least = Infinity;
        for (let cut = i + 1; cut <= j; cut++) { let c = 0; for (let k = i + 1; k < j; k++) { const as = k < cut ? a : b; c += cost(line[k], as) + (who(k) === as ? 0 : MOVED); } if (c < least) { least = c; best = cut; } }
        put(i + 1, best, a); put(best, j, b);
      }
    }
  }
  // Where a track's player is surely somewhere else, that part goes with the tracks nobody was seen on.
  const placing = new Set(unseen.flat().map(p => p.id)), surely = new Map<string, [number, number, SquadPiece][]>(players.map(k => [k, []]));
  const sureOf = (p: SquadPiece, player: string) => { const h = held.get(p.id)!; return h.player === player ? h.sure : []; };
  for (const p of d.pieces) { const k = chosen.get(p.id); if (k && !p.keeper) for (const [a, b] of sureOf(p, k)) surely.get(k)?.push([d.windows[p.w].offset_s + a, d.windows[p.w].offset_s + b, p]); }
  const elsewhere = (p: SquadPiece) => {
    const k = chosen.get(p.id); if (!k || yours.has(p.id) || placing.has(p.id) || sureOf(p, k).reduce((n, [a, b]) => n + b - a, 0) >= SIGHTING_S) return false;
    return (surely.get(k) ?? []).reduce((n, [a, b, q]) => n + (q.w === p.w && q.track === p.track ? 0 : Math.max(0, Math.min(b, to(p)) - Math.max(a, from(p)))), 0) > ELSEWHERE * (p.to_s - p.from_s);
  };
  const apart: SquadPiece[][] = [];
  for (const line of tracks.values()) { let going = false; for (const p of line) { const gone = elsewhere(p); if (gone && going) apart.at(-1)!.push(p); else if (gone) apart.push([p]); going = gone; } }
  unseen.push(...apart);
  const guessed = new Set(unseen.flat().map(p => p.id)), on = new Map<string, [number, number, number][]>(players.map(k => [k, []]));
  for (const line of unseen) { // One player for the whole of it first: the best of those `carry` saw on it.
    const best = [...new Set(line.flatMap(p => chosen.get(p.id) ?? []))].map(k => [k, line.reduce((n, p) => n + cost(p, k), 0)] as const).sort((a, b) => a[1] - b[1])[0];
    if (best) for (const p of line) chosen.set(p.id, best[0]);
  }
  for (const p of d.pieces) { const k = chosen.get(p.id); if (k) on.get(k)?.push([from(p), to(p), p.id]); }
  unseen.sort((a, b) => secs(b) - secs(a));
  for (let round = 0; round < ROUNDS; round++) for (const line of unseen) {
    const own = new Set(line.map(p => p.id)); let best: string | null = null, least = Infinity, clash = 0;
    for (const k of players) {
      let both = 0; for (const p of line) for (const [a, b, id] of on.get(k)!) if (!own.has(id)) both += Math.max(0, Math.min(b, to(p)) - Math.max(a, from(p))) * (guessed.has(id) ? GUESSED : 1);
      const c = line.reduce((n, p) => n + cost(p, k), 0) + TWICE * both; if (c < least) { least = c; best = k; clash = both; }
    }
    if (clash > CLASH * secs(line) || unlike(line, players)) best = null;
    for (const k of players) on.set(k, on.get(k)!.filter(x => !own.has(x[2])));
    for (const p of line) { chosen.set(p.id, best); if (best) on.get(best)!.push([from(p), to(p), p.id]); }
  }
}
