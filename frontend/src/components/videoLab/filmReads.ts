import { filmPeople } from "./filmPeople";
import { filmLooks } from "./filmSides";
import type { Film } from "./followNumbers";
import type { SquadTracks } from "./squadNumbers";

/** Spec 1750: the shirts of our players read on the people of one part's match video, by person there.
 *  `tags`: the tag each player carries. Nothing for a part the players run did not read that way. */
export function filmOf(doc: SquadTracks, job: string, tags: Map<string, number>): Film | undefined {
  const w = doc.windows.findIndex(x => x.job_id === job), kept = doc.film?.find(f => f.w === w);
  if (!kept) return undefined;
  const follow = kept.fields.indexOf("follow"), t = kept.fields.indexOf("t"), number = kept.fields.indexOf("number");
  if (follow < 0 || t < 0 || number < 0) return undefined;
  const reads = new Map<number, [number, string][]>();
  for (const row of kept.reads) {
    const player = String(row[number]);
    if (!tags.has(player)) continue;
    const line = reads.get(row[follow]);
    if (line) line.push([row[t], player]); else reads.set(row[follow], [[row[t], player]]);
  }
  return { reads, who: filmPeople(kept), looks: filmLooks(kept), pitch: doc.pitch, tagOf: player => tags.has(player) ? { player, tag: tags.get(player)!, sure: true, how: "read" } : null };
}
