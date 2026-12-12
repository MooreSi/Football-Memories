import { matchTitle } from "../relatedRuns";

/** A Video Lab run as the jobs list gives it (gateway `job_view`). */
export type Run = {
  id: string; match_title?: string; sample_id?: string; state: string; progress?: number; mode?: string; parent_job_id?: string;
  created_at?: string; artifacts?: string[]; summary?: { source_sha256?: string };
};

const KIND: Record<string, string> = { "team-enrichment": "shirt colours", "review-preparation": "player grouping", "moment-refinement": "refined moments", "camera-tracking": "pitch rebuild", "shirt-numbers": "shirt numbers", "match-identities": "players across the match" };

/**
 * A finished run's name in the Training tab's pickers: the Analysis tab's naming (a derived run takes
 * its match's title); a name shared by several finished runs gets the run id and its kind.
 */
export function runTitle(run: Run, finished: Run[], all: Run[]): string {
  const nameOf = (r: Run) => matchTitle(r, all) ?? finished.find(p => p.id === r.parent_job_id)?.match_title ?? `Run ${r.id.slice(0, 8)}`;
  return finished.filter(o => nameOf(o) === nameOf(run)).length > 1
    ? [nameOf(run), run.id.slice(0, 8), ...(run.mode && KIND[run.mode] ? [KIND[run.mode]] : [])].join(" · ") : nameOf(run);
}
