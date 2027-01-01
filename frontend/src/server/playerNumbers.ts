import { type AnalysedRecord, isLibraryVersion, trialFrom } from "../api/analysedMatches";
import { type Files, matchPlayers } from "../components/analysed/matchPlayers";
import { isMatchMoments } from "../components/videoLab/matchMoments";
import { isSquadTracks, NO_SQUAD, type SquadReview } from "../components/videoLab/squadNumbers";
import { numbersOf, type PlayerNumbers } from "../lib/namedPlayer";
import { doubledGoals, type JoinedGoal } from "../components/videoLab/oneGoal";
import { nameKey } from "../lib/playerKey";
import { keptRatings, type KeptRatings } from "../lib/matchRatings";
import type { Saved, Settled } from "../lib/playerPositions";

/* Spec 1890: a match's player numbers, worked out on the server by the same code as the match page. This runs in
 * Node (`server/run.js`, bundled into the backend image), so nothing here or below may need a browser. */

/** What the gateway asks for: the match, its players run and your answers, and where each part's files are. */
export type Wanted = { record: AnalysedRecord; run: string; squad: SquadReview | null; squad_tracks: string;
  parts: { job_id: string; moments: string | null; analytics: string | null; tracks: string }[];
  /** Spec 2580: the positions chosen in Player Tags, by the page's player keys; none from an older gateway. */
  positions?: { positions: Saved; settled: Settled; format: number | null } };
export type SavedNumbers = PlayerNumbers & { share: number; goals: GoalLog; ratings: KeptRatings };
/** Spec 2280: the match's goals as counted, beside Veo's, for the service's log. */
export type GoalLog = { score: Score; veo: Score; joined: JoinedGoal[]; doubled: number[] };
type Score = { ours: number; theirs: number } | null;

export async function savedNumbers(wanted: Wanted, read: (path: string) => Promise<unknown>): Promise<SavedNumbers> {
  // A part whose analytics cannot be read must fail the match, never count as a part where nothing happened.
  const part = (job: string) => { const found = wanted.parts.find(p => p.job_id === job); if (!found) throw new Error("a part has no files"); return found; };
  const optional = async <T,>(path: string | null, ok: (v: unknown) => v is T): Promise<T | null> => { const value = path === null ? null : await read(path); return ok(value) ? value : null; };
  const parts = wanted.record.windows.map(w => part(w.job_id));
  const [files, versions] = await Promise.all([Promise.all(parts.map(p => optional(p.moments, isMatchMoments))), Promise.all(parts.map(p => optional(p.analytics, isLibraryVersion)))]);
  const from: Files = {
    players: async () => { const doc = await read(wanted.squad_tracks); if (!isSquadTracks(doc)) throw new Error("players unreadable"); return { run: wanted.run, doc, squad: wanted.squad ?? NO_SQUAD }; },
    pitch: (_, job) => read(part(job).tracks),
  };
  const match = trialFrom(wanted.record, files, versions), found = await matchPlayers(match, from);
  if (!found) throw new Error("no players");
  const held = wanted.positions, players = [...found.tags.keys()];
  const mine = <T,>(all: Record<string, T> | undefined) => Object.fromEntries(players.flatMap(p => all?.[nameKey(p, found.run)] ? [[p, all[nameKey(p, found.run)]]] : [])) as Record<string, T>;
  return { ...numbersOf(found), share: found.share,
    ratings: keptRatings(found, match.analytics, players, mine(held?.positions), mine(held?.settled), held?.format ?? null),
    goals: { score: match.score ?? null, veo: wanted.record.match.score ?? null, joined: match.joined ?? [], doubled: doubledGoals(match.analytics) } };
}
