import { type AnalysedRecord, isLibraryVersion, trialFrom } from "../api/analysedMatches";
import { type Files, matchPlayers } from "../components/analysed/matchPlayers";
import { isMatchMoments } from "../components/videoLab/matchMoments";
import { isSquadTracks, NO_SQUAD, type SquadReview } from "../components/videoLab/squadNumbers";
import { numbersOf, type PlayerNumbers } from "../lib/namedPlayer";

/* Spec 1890: a match's player numbers, worked out on the server by the same code as the match page. This runs in
 * Node (`server/run.js`, bundled into the backend image), so nothing here or below may need a browser. */

/** What the gateway asks for: the match, its players run and your answers, and where each part's files are. */
export type Wanted = { record: AnalysedRecord; run: string; squad: SquadReview | null; squad_tracks: string;
  parts: { job_id: string; moments: string | null; analytics: string | null; tracks: string }[] };
export type SavedNumbers = PlayerNumbers & { share: number };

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
  const found = await matchPlayers(trialFrom(wanted.record, files, versions), from);
  if (!found) throw new Error("no players");
  return { ...numbersOf(found), share: found.share };
}
