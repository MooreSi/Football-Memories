import type { AppTag } from "./appMatch";

/* Spec 1540: who did what in a match the app analysed. The analytics name follow-cam tracks; the numbered
 * players (specs 1470 to 1500) say who a track is at a moment. Only a player the app is sure of is credited:
 * on Leamington, read by eye from the shirts, 51 of 51 such credits that could be read were right. Our side
 * only, by shirt number: nobody is named here (owner decision 033, provisional). */

/** Who a run's follow-cam track is at a moment of that run. */
export type Who = (job: string, follow: number, t: number) => { player: string; sure: boolean } | null;
export type PlayerLine = { player: string; passes: AppTag[]; received: AppTag[]; crosses: AppTag[]; finalThird: AppTag[] };
export type Coverage = { credited: number; all: number };
export type Credits = { lines: PlayerLine[]; passes: Coverage; received: Coverage; crosses: Coverage; finalThird: Coverage };
export const CREDIT_KEYS = ["passes", "received", "crosses", "finalThird"] as const;
export type CreditKey = typeof CREDIT_KEYS[number];

const rank = (player: string) => player === "gk" ? 0 : Number(player) || 1000;

export function creditPlayers(tags: AppTag[], who: Who): Credits {
  const lines = new Map<string, PlayerLine>(), none = (): Coverage => ({ credited: 0, all: 0 });
  const cover = { passes: none(), received: none(), crosses: none(), finalThird: none() };
  const sure = (tag: AppTag, track: number | null | undefined, t: number) => { const got = typeof track === "number" ? who(tag.job_id, track, t) : null; return got?.sure ? got.player : null; };
  const credit = (key: CreditKey, player: string | null, tag: AppTag) => {
    cover[key].all++;
    if (player === null) return;
    cover[key].credited++;
    const line = lines.get(player) ?? { player, passes: [], received: [], crosses: [], finalThird: [] };
    line[key].push(tag);
    lines.set(player, line);
  };
  for (const tag of tags) {
    if (tag.team !== "own") continue;
    const by = sure(tag, tag.track_id, tag.run_time_s);
    if (tag.type === "pass") {
      const to = sure(tag, tag.to_track_id, tag.run_time_s + tag.end_s - tag.time_s);
      if (by !== null && by === to) continue; // one player, his track broken: he kept the ball
      credit("passes", by, tag);
      credit("received", to, tag);
    } else if (tag.type === "cross") credit("crosses", by, tag);
    else if (tag.type === "attacking_third_entry") credit("finalThird", by, tag);
  }
  return { lines: [...lines.values()].sort((a, b) => rank(a.player) - rank(b.player) || a.player.localeCompare(b.player)), ...cover };
}
