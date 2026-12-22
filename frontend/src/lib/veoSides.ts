import type { AnalysedRecord } from "../api/analysedMatches";
import type { VeoHighlight, VeoMatch } from "../api/veo";
import type { VeoTags } from "../components/videoLab/labTypes";
import type { VeoSide, VeoTeamData, VeoTeamEvent } from "./veoTeamSplit";

/* Veo sometimes has the two teams the wrong way round for a whole match (Easington). The
 * published record says so (`veo_sides_swapped`, checked against the real result) and holds the
 * corrected figures, but Veo's library keeps sending its own. Turned round here, where the library is
 * read, so the library card, the match page, stats and reports all agree with the analysed match. */

const OTHER: Record<VeoSide, VeoSide> = { own: "opponent", opponent: "own" };
const turnPairs = (pairs: VeoTeamData["stats"]) =>
  Object.fromEntries(Object.entries(pairs).map(([k, p]) => [k, { own: p.opponent, opponent: p.own }]));

/** Veo's live events still name the other team from the record's corrected ones. */
function stillWrong(live: VeoTeamEvent[], corrected: VeoTeamEvent[]): boolean {
  const key = (e: VeoTeamEvent) => `${e.type}|${Math.round(e.time_s)}`;
  const right = new Map(corrected.map(e => [key(e), e.side]));
  let lean = 0;
  for (const e of live) {
    const side = right.get(key(e));
    if (e.side && side) lean += e.side === side ? -1 : 1;
  }
  return lean > 0;
}

/** The moment under its real team. Its id stays: the helper finds the clip to download by it. */
function turnMoment(m: VeoHighlight): VeoHighlight {
  if (!m.side) return m;
  const side = OTHER[m.side];
  return { ...m, side, category: m.category.replace(/^(OUR|OPPONENT)\b/, side === "own" ? "OUR" : "OPPONENT") };
}

export function withCorrectedSides(matches: VeoMatch[], records: AnalysedRecord[] | undefined): VeoMatch[] {
  const swapped = new Map((records ?? []).filter(r => r.match.veo_sides_swapped).map(r => [r.veo_match_id, r.match]));
  if (!swapped.size) return matches;
  return matches.map(m => {
    const real = swapped.get(m.id), data = m.team_data;
    if (!real || !data || !stillWrong(data.events ?? [], real.team_data?.events ?? [])) return m;
    return {
      ...m, veo_sides_swapped: true, score: real.score ?? m.score,
      veo_score: real.score ? { ours: real.score.theirs, theirs: real.score.ours } : m.veo_score,
      team_data: { ...data, stats: turnPairs(data.stats ?? {}), ...(data.totals ? { totals: turnPairs(data.totals) } : {}),
        events: data.events.map(e => e.side ? { ...e, side: OTHER[e.side] } : e) },
      team_moments: m.team_moments?.map(turnMoment),
    };
  });
}

/** A run's own copy of Veo's events (`veo_tags.json`), turned round when its published match had the
 *  teams reversed. The file is Veo's as it came; the Lab reads restarts and their teams from it. */
export function runTagsSided(tags: VeoTags | undefined, records: AnalysedRecord[] | undefined, jobId: string): VeoTags | undefined {
  if (!tags || !records?.some(r => r.match.veo_sides_swapped && r.windows.some(w => w.job_id === jobId))) return tags;
  return { ...tags, events: tags.events.map(e => e.side === "own" || e.side === "opponent" ? { ...e, side: OTHER[e.side] } : e) };
}
