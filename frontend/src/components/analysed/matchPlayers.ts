import { useQuery } from "@tanstack/react-query";
import { analysedBase, type TrialMatch } from "../../api/analysedMatches";
import { VIDEO_LAB_BASE } from "../../api/videoLabEndpoint";
import { creditPlayers, type Credits } from "../../lib/playerCredits";
import { carry, isSquadTracks, KEEPER, NO_SQUAD, spells, squadTags, sureShare, tagIndex, type Carry, type SquadReview, type SquadTracks, type TagSeen } from "../videoLab/squadNumbers";
import { numberPlayers } from "../videoLab/squadAuto";
import { canTeach } from "../videoLab/squadTeach";
import { steady } from "../videoLab/steady";
import { isPitchTracks, linkedNow, pitchPeople, type PitchPerson } from "../videoLab/veoPitch";

/* Specs 1540 and 1600: a match's numbered players and what each did, for Player Lab and the library. */

type Run = { id: string; state: string; created_at?: string; artifacts?: string[] };
/** Too little of the match is known by player to count anything for them. */
export const ENOUGH = 0.2;
export type MatchPlayers = { credits: Credits; share: number; learns: boolean; /** The app's number for each player. */ tags: Map<string, number>;
  /** Seconds on the pitch, in the parts analysed. */ seconds: Map<string, number>;
  /** Who a whole-pitch track of a part is at a moment of it. */ tagAt: (job: string, track: number, t: number) => TagSeen | null;
  /** The player each credited moment belongs to, by the moment's id. */ by: Map<string, string> };

async function read(url: string): Promise<unknown> {
  const response = await fetch(url, { credentials: "same-origin", cache: "no-store" });
  if (!response.ok) throw new Error(`${response.status}`);
  return response.json();
}

const lab = (path: string) => read(`${VIDEO_LAB_BASE}${path}`);
type Found = { doc: SquadTracks; squad: SquadReview };
/** Where a match's players are read from: their newest run, and each part's whole-pitch tracks. */
type Files = { players: (match: TrialMatch) => Promise<Found | null>; pitch: (match: TrialMatch, job: string) => Promise<unknown> };

/** The owner's own runs, for Player Lab. */
const LAB_FILES: Files = {
  players: async match => {
    const parts = match.record.windows.map(w => w.job_id);
    const runs = (await lab("/jobs") as Run[]).filter(r => r.state === "complete" && r.artifacts?.includes("squad_tracks.json")).sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
    for (const r of runs) {
      const doc = await lab(`/jobs/${r.id}/files/squad_tracks.json`).catch(() => null);
      if (isSquadTracks(doc) && doc.windows.some(w => parts.includes(w.job_id))) return { doc, squad: (await lab(`/jobs/${r.id}/review`) as { squad?: SquadReview }).squad ?? NO_SQUAD };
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
    return isSquadTracks(doc) ? { doc, squad: squad ?? NO_SQUAD } : null;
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
async function matchPlayers(match: TrialMatch, files: Files): Promise<MatchPlayers | null> {
  const found = await files.players(match);
  if (!found) return null;
  const { doc, squad } = found, parts = match.record.windows.map(w => w.job_id);
  const c = await carried(doc, squad), tags = squadTags(c, squad), tagAt = tagIndex(c, tags), share = sureShare(c);
  const people = new Map<string, PitchPerson[]>();
  if (share >= ENOUGH) await Promise.all(parts.map(async id => {
    const tracks = await files.pitch(match, id);
    if (!isPitchTracks(tracks)) throw new Error("pitch tracks unreadable");
    people.set(id, steady(pitchPeople(tracks)));
  }));
  const credits = creditPlayers(match.analytics, (job, follow, t) => { const track = linkedNow(people.get(job) ?? [], t).get(follow); return track === undefined ? null : tagAt(job, track, t); });
  const seconds = new Map([...spells(c)].map(([player, on]) => [player, on.reduce((all, [a, b]) => all + b - a, 0)]));
  // A pass is its passer's moment; who received it is in the stats.
  const by = new Map(credits.lines.flatMap(l => [...l.passes, ...l.crosses, ...l.finalThird].map(t => [t.id, l.player] as const)));
  return { credits, share, learns: canTeach(doc), tags, seconds, tagAt, by };
}

const query = (match: TrialMatch | undefined, from: "lab" | "shared") => ({ queryKey: ["match-players", from, match?.id], queryFn: () => matchPlayers(match!, from === "lab" ? LAB_FILES : SHARED_FILES), enabled: !!match, retry: false, staleTime: 5 * 60_000 });
export const useMatchPlayers = (match: TrialMatch) => useQuery(query(match, "lab"));
/** The same for a library page: for whoever can see the match. */
export const useLibraryPlayers = (match: TrialMatch | undefined) => useQuery(query(match?.record.match.provider === "hudl" ? undefined : match, "shared"));

/** "3 · shirt 6": the app's number for a player, and the shirt it read. */
export function numberAndShirt(tags: Map<string, number>, player: string): string {
  const shirt = player === KEEPER ? "goalkeeper" : player.startsWith("x") ? "shirt not read" : `shirt ${player}`;
  return `${tags.get(player) ?? "?"} · ${shirt}`;
}
