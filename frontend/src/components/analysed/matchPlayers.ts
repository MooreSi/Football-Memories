import { useQuery } from "@tanstack/react-query";
import type { TrialMatch } from "../../api/analysedMatches";
import { VIDEO_LAB_BASE } from "../../api/videoLabEndpoint";
import { creditPlayers, type Credits } from "../../lib/playerCredits";
import { useLabIdentity } from "../PlayerLabAccess";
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

async function lab(path: string): Promise<unknown> {
  const response = await fetch(`${VIDEO_LAB_BASE}${path}`, { credentials: "same-origin", cache: "no-store" });
  if (!response.ok) throw new Error(`${response.status}`);
  return response.json();
}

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
async function matchPlayers(match: TrialMatch): Promise<MatchPlayers | null> {
  const parts = match.record.windows.map(w => w.job_id);
  const runs = (await lab("/jobs") as Run[]).filter(r => r.state === "complete" && r.artifacts?.includes("squad_tracks.json")).sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
  let doc: SquadTracks | null = null, run = "";
  for (const r of runs) {
    const got = await lab(`/jobs/${r.id}/files/squad_tracks.json`).catch(() => null);
    if (isSquadTracks(got) && got.windows.some(w => parts.includes(w.job_id))) { doc = got; run = r.id; break; }
  }
  if (!doc) return null;
  const squad = (await lab(`/jobs/${run}/review`) as { squad?: SquadReview }).squad ?? NO_SQUAD;
  const c = await carried(doc, squad), tags = squadTags(c, squad), tagAt = tagIndex(c, tags), share = sureShare(c);
  const people = new Map<string, PitchPerson[]>();
  if (share >= ENOUGH) await Promise.all(parts.map(async id => {
    const tracks = await lab(`/jobs/${id}/files/pitch_tracks.json`);
    if (!isPitchTracks(tracks)) throw new Error("pitch tracks unreadable");
    people.set(id, steady(pitchPeople(tracks)));
  }));
  const credits = creditPlayers(match.analytics, (job, follow, t) => { const track = linkedNow(people.get(job) ?? [], t).get(follow); return track === undefined ? null : tagAt(job, track, t); });
  const seconds = new Map([...spells(c)].map(([player, on]) => [player, on.reduce((all, [a, b]) => all + b - a, 0)]));
  // A pass is its passer's moment; who received it is in the stats.
  const by = new Map(credits.lines.flatMap(l => [...l.passes, ...l.crosses, ...l.finalThird].map(t => [t.id, l.player] as const)));
  return { credits, share, learns: canTeach(doc), tags, seconds, tagAt, by };
}

const query = (match: TrialMatch | undefined, on: boolean) => ({ queryKey: ["match-players", match?.id], queryFn: () => matchPlayers(match!), enabled: on && !!match, retry: false, staleTime: 5 * 60_000 });
export const useMatchPlayers = (match: TrialMatch) => useQuery(query(match, true));
/** The same for a library page: only for whoever may open the Video Lab, whose files these are. */
export function useLibraryPlayers(match: TrialMatch | undefined) {
  const lab = useLabIdentity("video_lab");
  return useQuery(query(match, !!match && match.record.match.provider !== "hudl" && !!lab.data));
}

/** "3 · shirt 6": the app's number for a player, and the shirt it read. */
export function numberAndShirt(tags: Map<string, number>, player: string): string {
  const shirt = player === KEEPER ? "goalkeeper" : player.startsWith("x") ? "shirt not read" : `shirt ${player}`;
  return `${tags.get(player) ?? "?"} · ${shirt}`;
}
