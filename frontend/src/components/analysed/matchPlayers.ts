import { useQuery } from "@tanstack/react-query";
import { analysedBase, recordKickOff, type TrialMatch } from "../../api/analysedMatches";
import { VIDEO_LAB_BASE } from "../../api/videoLabEndpoint";
import { type AppTag, windowAt } from "../../lib/appMatch";
import { nameKey } from "../../lib/matchPlayerNames";
import { assistId, chanceId, shotOf } from "../../lib/leadUp";
import { creditPlayers, type Credits, type Who } from "../../lib/playerCredits";
import { attacksRight, forwards, matchMovement, type Movement, type MovementPart } from "../../lib/playerMovement";
import { carry, isSquadTracks, KEEPER, NO_SQUAD, oursIndex, spells, squadTags, sureShare, tagIndex, type Carry, type SquadReview, type SquadTracks, type TagSeen } from "../videoLab/squadNumbers";
import { numberPlayers } from "../videoLab/squadAuto";
import { canTeach } from "../videoLab/squadTeach";
import { steady } from "../videoLab/steady";
import { isPitchTracks, pitchPeople, type PitchPerson } from "../videoLab/veoPitch";
import { filmOf } from "../videoLab/filmReads";
import { settleFilm } from "../videoLab/filmSettle";
import { withSides } from "../videoLab/filmSides";
import { handedOver, momentIn, numbersInPicture, stretchAt, strikerAt, wornAt } from "../videoLab/filmPeople";
import { readOnFilm, type Film } from "../videoLab/followNumbers";
import { shirtsOf } from "../videoLab/matchMoments";
import { carriedToShot, namedAtShot, readAsStruck, sureSoon, whoByPerson, whoFollowed, whoOnFilm } from "./whoFollowed";

/* Specs 1540 and 1600: a match's numbered players and what each did, for Player Lab and the library. */

type Run = { id: string; state: string; created_at?: string; artifacts?: string[] };
/** Too little of the match is known by player to count anything for them. */
export const ENOUGH = 0.2;
export type MatchPlayers = { credits: Credits; share: number; learns: boolean; /** The app's number for each player. */ tags: Map<string, number>;
  /** Seconds on the pitch, in the parts analysed. */ seconds: Map<string, number>;
  /** Who a whole-pitch track of a part is at a moment of it. */ tagAt: (job: string, track: number, t: number) => TagSeen | null;
  /** Whether it is one of ours then, numbered or not. */ oursAt: (job: string, track: number, t: number) => boolean;
  /** Spec 1750: our shirts read on the people of a part's match video; none for a part not read that way. */ filmAt?: (job: string) => Film | undefined;
  /** Who a person of a part's match video is at a moment of it, as the credits take it (spec 1870). */ whoAt?: Who;
  /** The player each credited moment belongs to, by the moment's id. */ by: Map<string, string>;
  /** Spec 1630: the match players run, which the app's own numbers (not the shirts) belong to. */ run: string;
  /** How far, how fast and where, while followed. */ movement: Map<string, Movement>;
  /** Our shots whose shooter is known, where he stood, on a pitch we attack to the right on. */ spots: ShotSpot[];
  /** Passes from one known player to another. */ links: PassLink[];
  /** Spec 2550: when the app saw each player on the pitch, in match time. */ spells?: Map<string, [number, number][]>;
  /** Spec 2550: where each player was during a stretch of the match (match time), for positions. */ where?: (from: number, to: number) => Map<string, Movement>;
  /** Spec 2550: the first kick-off and the end of what was analysed, in match time. */ kickOff?: number; end?: number };
export type ShotSpot = { tag: AppTag; player: string; at: [number, number]; result: "goal" | "target" | "off" };
export type PassLink = { from: string; to: string; passes: AppTag[] };

export async function read(url: string): Promise<unknown> {
  const response = await fetch(url, { credentials: "same-origin", cache: "no-store" });
  if (!response.ok) throw new Error(`${response.status}`);
  return response.json();
}

const lab = (path: string) => read(`${VIDEO_LAB_BASE}${path}`);
export type Found = { run: string; doc: SquadTracks; squad: SquadReview };
/** Where a match's players are read from: their newest run, and each part's whole-pitch tracks. */
export type Files = { players: (match: TrialMatch) => Promise<Found | null>; pitch: (match: TrialMatch, job: string) => Promise<unknown> };

/** The owner's own runs, for Player Lab. */
const LAB_FILES: Files = {
  players: async match => {
    const parts = match.record.windows.map(w => w.job_id);
    const runs = (await lab("/jobs") as Run[]).filter(r => r.state === "complete" && r.artifacts?.includes("squad_tracks.json")).sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
    for (const r of runs) {
      const doc = await lab(`/jobs/${r.id}/files/squad_tracks.json`).catch(() => null);
      if (isSquadTracks(doc) && doc.windows.some(w => parts.includes(w.job_id))) return { run: r.id, doc, squad: (await lab(`/jobs/${r.id}/review`) as { squad?: SquadReview }).squad ?? NO_SQUAD };
    }
    return null;
  },
  pitch: (_, job) => lab(`/jobs/${job}/files/pitch_tracks.json`),
};
/** Spec 1620: through the match itself, for everybody it is shared with. */
const SHARED_FILES: Files = {
  players: async match => {
    const base = `${analysedBase(match.record.id)}/players`, { run, squad } = await read(base) as { run: string | null; squad: SquadReview | null };
    if (!run) return null;
    const doc = await read(`${base}/squad_tracks.json`);
    return isSquadTracks(doc) ? { run, doc, squad: squad ?? NO_SQUAD } : null;
  },
  pitch: (match, job) => read(`${analysedBase(match.record.id)}/jobs/${job}/files/pitch_tracks.json`),
};

function carried(doc: SquadTracks, squad: SquadReview): Promise<Carry> {
  if (typeof Worker === "undefined") return Promise.resolve(carry(numberPlayers(doc, squad.marks), squad));
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./playersWorker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<Carry>) => { resolve(e.data); worker.terminate(); };
    worker.onerror = () => { reject(new Error("The players could not be told apart.")); worker.terminate(); };
    worker.postMessage({ doc, squad });
  });
}

/** The newest match players run made from this match's parts, and who did what by it; null when there is none. */
export async function matchPlayers(match: TrialMatch, files: Files): Promise<MatchPlayers | null> {
  const found = await files.players(match);
  if (!found) return null;
  const { run, doc, squad } = found, parts = match.record.windows.map(w => w.job_id);
  const c = await carried(doc, squad), tags = squadTags(c, squad), tagAt = tagIndex(c, tags), share = sureShare(c);
  const people = new Map<string, PitchPerson[]>(), sizes = new Map<string, MovementPart["size"]>();
  if (share >= ENOUGH) await Promise.all(parts.map(async id => {
    const tracks = await files.pitch(match, id);
    if (!isPitchTracks(tracks)) throw new Error("pitch tracks unreadable");
    people.set(id, steady(pitchPeople(tracks))); sizes.set(id, tracks.pitch ?? doc.pitch);
  }));
  // Spec 1750: somebody whose own shirt was read on the match video is that player, whatever track the link is on.
  const oursAt = oursIndex(c.doc), films = new Map<string, Film | undefined>(), shown = new Map<string, (t: number) => Map<number, TagSeen>>();
  const filmAt = (job: string) => { if (!films.has(job)) films.set(job, withSides(settleFilm(filmOf(doc, job, tags), people.get(job) ?? [], (track, t) => tagAt(job, track, t)), people.get(job) ?? [], (track, t) => oursAt(job, track, t))); return films.get(job); };
  const onFilm = (job: string) => { let at = shown.get(job); if (!at) { at = numbersInPicture(people.get(job) ?? [], (track, t) => tagAt(job, track, t), (track, t) => oursAt(job, track, t), filmAt(job)); shown.set(job, at); } return at; };
  const followed = (job: string, follow: number, t: number) => {
    const linked = whoFollowed(people.get(job) ?? [], follow, t, (track, at) => tagAt(job, track, at)), film = filmAt(job);
    if (film?.who) {
      const person = strikerAt(film.who, follow, t), at = person ? momentIn(person, t) : t;
      const either = handedOver(film.who, follow, t);
      if (either) return linked && { track: linked.track, who: linked.who && either.includes(linked.who.player) ? linked.who : null };
      const struck = person && person.number >= 0 ? readAsStruck(film, follow, t) : null;
      if (struck) return { track: linked?.track ?? null, who: struck };
      const by = whoByPerson(linked, follow, onFilm(job)(at), person, other => wornAt(film, other, at));
      return by && { track: by.track, who: sureSoon(by.who, follow, at, person, onFilm(job)) };
    }
    return film ? whoOnFilm(linked, follow, onFilm(job)(t), person => readOnFilm(film, person)) : linked;
  };
  const who: Who = (job, follow, t) => followed(job, follow, t)?.who ?? null;
  // Spec 2430: the run's own person for a look, named or not, so a pass is known to have reached whoever shot.
  const person = (job: string, follow: number, t: number) => { const film = filmAt(job), s = film?.who ? stretchAt(film.who, follow, t) : null; return s ? String(s.person) : null; };
  // Spec 2540: at a shot, the shirt read on film by eye if there is one, else who he surely was as he came to it; spec 2560: else who the trained weights say.
  const shots = new Set(match.analytics.filter(t => t.type === "shot").map(t => `${t.job_id} ${t.run_time_s}`)), shirts = new Map(match.windows.map(w => [w.window.job_id, shirtsOf(w.file)]));
  const worn = (job: string, t: number) => (player: string, but: number | null) => [...onFilm(job)(t)].some(([other, tag]) => other !== but && tag.player === player && wornAt(filmAt(job), other, t));
  const credited: Who = (job, follow, t) => {
    const at = who(job, follow, t);
    if (!shots.has(`${job} ${t}`)) return at;
    const shirt = shirts.get(job)?.(t);
    return shirt ? { player: shirt, sure: true } : at?.sure ? at : carriedToShot(s => followed(job, follow, s)?.who ?? null, t) ?? namedAtShot(filmAt(job), follow, t, worn(job, t)) ?? at;
  };
  const credits = creditPlayers(match.analytics, credited, person), windows = match.record.windows, kickOff = recordKickOff(match.record) ?? 0;
  const pitch: MovementPart[] = windows.flatMap(w => people.has(w.job_id) ? [{ job: w.job_id, people: people.get(w.job_id)!, size: sizes.get(w.job_id)!,
    counts: (t: number) => w.offset_s + t >= kickOff && windowAt(windows, w.offset_s + t) === w }] : []);
  const right = new Map(pitch.map(p => [p.job, attacksRight(p, tagAt)]));
  const spots = credits.lines.flatMap(l => { const scored = new Set(l.goals.map(g => shotOf(g, l.shots)));
    return l.shots.flatMap((tag): ShotSpot[] => {
      const part = pitch.find(p => p.job === tag.job_id), way = right.get(tag.job_id), track = part && followed(tag.job_id, tag.track_id!, tag.run_time_s)?.track;
      const samples = part?.people.find(p => p.id === track)?.samples, at = samples?.reduce((a, b) => Math.abs(b.t - tag.run_time_s) < Math.abs(a.t - tag.run_time_s) ? b : a);
      return !part || !at || way == null ? [] : [{ tag, player: l.player, at: forwards(at.x, at.y, part, way), result: scored.has(tag) ? "goal" : l.onTarget.includes(tag) ? "target" : "off" }];
    }); }).sort((a, b) => a.tag.time_s - b.tag.time_s);
  const receiver = new Map(credits.lines.flatMap(l => l.received.map(t => [t.id, l.player] as const))), joined = new Map<string, PassLink>();
  for (const l of credits.lines) for (const t of l.passes) {
    const to = receiver.get(t.id);
    if (!to) continue;
    const link = joined.get(`${l.player}>${to}`) ?? { from: l.player, to, passes: [] };
    link.passes.push(t); joined.set(`${l.player}>${to}`, link);
  }
  const on = spells(c), seconds = new Map([...on].map(([player, sp]) => [player, sp.reduce((all, [a, b]) => all + b - a, 0)]));
  const offset = new Map(windows.map(w => [w.job_id, w.offset_s]));
  const where = (from: number, to: number) => matchMovement(pitch.map(p => ({ ...p, counts: (t: number) => { const at = (offset.get(p.job) ?? 0) + t; return at >= from && at < to && p.counts(t); } })), tagAt);
  const end = Math.max(0, ...windows.map(w => w.offset_s + w.duration_s));
  // A pass is its passer's moment; who received it is in the stats.
  const by = new Map(credits.lines.flatMap(l => [...l.passes, ...l.crosses, ...l.finalThird, ...l.shots, ...l.goals, ...l.saves, ...l.won].map(t => [t.id, l.player] as const)
    .concat(l.chances.map(t => [chanceId(t), l.player] as const), l.assists.map(t => [assistId(t), l.player] as const))));
  return { credits, share, learns: canTeach(doc), tags, seconds, tagAt, oursAt, filmAt, whoAt: who, by, run, movement: matchMovement(pitch, tagAt), spots, links: [...joined.values()], spells: on, where, kickOff, end };
}

const query = (match: TrialMatch | undefined, from: "lab" | "shared") => ({ queryKey: ["match-players", from, match?.id], queryFn: () => matchPlayers(match!, from === "lab" ? LAB_FILES : SHARED_FILES), enabled: !!match, retry: false, staleTime: 5 * 60_000 });
export const useMatchPlayers = (match: TrialMatch) => useQuery(query(match, "lab"));
/** The same for a library page: for whoever can see the match. */
export const libraryPlayersQuery = (match: TrialMatch | undefined) => query(match?.record.match.provider === "hudl" ? undefined : match, "shared");
export const useLibraryPlayers = (match: TrialMatch | undefined) => useQuery(libraryPlayersQuery(match));

/** "3 · shirt 6": the app's number for a player, the name you gave him if you did, and the shirt it read. */
export function numberAndShirt(found: Pick<MatchPlayers, "tags" | "run">, player: string, names: Record<string, string> = {}): string {
  return [found.tags.get(player) ?? "?", names[nameKey(player, found.run)], shirtOf(player)].filter(Boolean).join(" · ");
}
export const shirtOf = (player: string): string => player === KEEPER ? "goalkeeper" : player.startsWith("x") ? "shirt not read" : `shirt ${player}`;
