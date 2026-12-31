import { filmPeople } from "./filmPeople";
import { filmLooks } from "./filmSides";
import type { Film } from "./followNumbers";
import type { SquadTracks } from "./squadNumbers";

/** How sure the reader must be of a shirt for it to say a change of number was put too early (spec 2250). */
const SURE = 0.8;

/** Spec 1750: the shirts of our players read on the people of one part's match video, by person there.
 *  `tags`: the tag each player carries. Nothing for a part the players run did not read that way. */
export function filmOf(doc: SquadTracks, job: string, tags: Map<string, number>): Film | undefined {
  const w = doc.windows.findIndex(x => x.job_id === job), kept = doc.film?.find(f => f.w === w);
  if (!kept) return undefined;
  const follow = kept.fields.indexOf("follow"), t = kept.fields.indexOf("t"), number = kept.fields.indexOf("number"), p = kept.fields.indexOf("p");
  if (follow < 0 || t < 0 || number < 0) return undefined;
  const reads: Film["reads"] = new Map(), sure: Film["reads"] = new Map();
  for (const row of kept.reads) {
    const player = String(row[number]);
    if (!tags.has(player)) continue;
    for (const those of p >= 0 && row[p] >= SURE ? [reads, sure] : [reads]) {
      const line = those.get(row[follow]);
      if (line) line.push([row[t], player]); else those.set(row[follow], [[row[t], player]]);
    }
  }
  return { reads, sure, who: filmPeople(kept), looks: filmLooks(kept), shooters: filmShooters(kept), pitch: doc.pitch, tagOf: player => tags.has(player) ? { player, tag: tags.get(player)!, sure: true, how: "read" } : null };
}

/** Spec 2560: who had each shot, as the worker wrote it; undefined for a run made before it did. */
function filmShooters({ shooters }: NonNullable<SquadTracks["film"]>[number]): Film["shooters"] {
  const [t, follow, number, chance] = ["t", "follow", "number", "chance"].map(f => shooters?.fields?.indexOf(f) ?? -1);
  if (!shooters || !Number.isFinite(shooters.sure) || [t, follow, number, chance].some(i => i < 0)) return undefined;
  return { sure: shooters.sure, rows: shooters.rows.map(r => ({ t: r[t], follow: r[follow], number: String(r[number]), chance: r[chance] })) };
}
