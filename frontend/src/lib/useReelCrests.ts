import { useEffect, useState } from "react";
import { type Crests, loadCrest } from "./reelCards";
import { calledIn, type TeamNames } from "./reelTeams";

/** Every crest a reel draws, by the name it is drawn under. Spec 1850: a team given a fuller name in the studio has
 *  that name's crest, or its own when there is none for what was typed. `source`: the name each crest was found under. */
export function useReelCrests(teams: string[], names: TeamNames): { crests: Crests; source: (shown: string) => string } {
  const [found, setFound] = useState<{ crests: Crests; from: Record<string, string> }>({ crests: {}, from: {} });
  const called = calledIn(names), key = JSON.stringify([...new Set(teams)].map(t => [t, called(t)]));
  useEffect(() => {
    const wanted = JSON.parse(key) as [string, string][];
    let live = true;
    // A name being typed is looked up once the typing stops.
    const timer = setTimeout(() => {
      void Promise.all(wanted.map(async ([team, shown]) => {
        const own = await loadCrest(shown);
        return own || shown === team ? { shown, from: shown, crest: own } : { shown, from: team, crest: await loadCrest(team) };
      })).then(all => { if (live) setFound({ crests: Object.fromEntries(all.map(c => [c.shown, c.crest])), from: Object.fromEntries(all.map(c => [c.shown, c.from])) }); });
    }, wanted.some(([team, shown]) => team !== shown) ? 600 : 0);
    return () => { live = false; clearTimeout(timer); };
  }, [key]);
  return { crests: found.crests, source: shown => found.from[shown] ?? shown };
}
