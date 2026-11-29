import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { PrepareGrouping } from "../TeamSetup";
import { RunPeople } from "./RunPeople";
import { runTitle, type Run } from "./runs";

const VIEWS = "track_appearance.json";

/**
 * Spec 890: Set up teams in the Training tab. Pick a run and say who individual people are (players,
 * keepers, referee, sideline); the labels are that run's review, the ones the Analysis tab uses.
 */
export function TeamTraining({ runs, selected, onSelect }: { runs: Run[]; selected: string | null; onSelect: (id: string) => void }) {
  const cache = useQueryClient();
  const [preparing, setPreparing] = useState<string | null>(null);
  const finished = runs.filter(r => r.state === "complete");
  const withViews = finished.filter(r => r.artifacts?.includes(VIEWS));
  const named = selected ? runs.find(r => r.id === selected) : undefined;
  // A run named in the link that is not listed (deleted, or not made yet) falls back to the newest with player views.
  const chosen = named ?? (selected && selected === preparing ? undefined : withViews[0]);
  const options = chosen && chosen.state === "complete" && !withViews.includes(chosen) ? [...withViews, chosen] : withViews;
  const queued = (id: string) => { setPreparing(id); onSelect(id); void cache.invalidateQueries({ queryKey: ["video-lab-jobs"] }); };
  const sha = chosen?.summary?.source_sha256;

  return <section className="panel space-y-4 p-4" aria-label="Set up teams">
    <div className="space-y-1">
      <h2 className="font-semibold">Set up teams</h2>
      <p className="text-sm text-fg-muted">Pick out individual people and say who they are: your players and keeper, the opponents, the referee, and people on the sideline. Each label teaches the lab this match's kits and looks, and your team's kit carries to later matches.</p>
    </div>
    {options.length > 0 && <label className="block text-sm">Match run
      <select className="mt-1 block w-full max-w-xl rounded-lg border border-line bg-ink-900 p-1.5" value={chosen?.state === "complete" ? chosen.id : ""} onChange={e => onSelect(e.target.value)}>
        {!(chosen?.state === "complete") && <option value="" disabled>Choose a run</option>}
        {options.map(r => <option key={r.id} value={r.id}>{runTitle(r, finished, runs)}</option>)}
      </select></label>}
    {!chosen ? (selected && selected === preparing
      ? <p role="status" className="text-sm text-fg-muted">Preparing player views. The run appears here when it is ready.</p>
      : <p className="text-sm text-fg-muted">No finished run has player pictures yet. Analyse a match in the Analysis tab first.</p>)
      : chosen.state !== "complete"
        ? <p role="status" className="text-sm text-fg-muted">{chosen.state === "failed" ? "This run did not finish." : `Preparing player views · ${Math.round((chosen.progress ?? 0) * 100)}%. You can label as soon as it finishes.`}</p>
        : chosen.artifacts?.includes(VIEWS)
          ? <RunPeople key={chosen.id} job={chosen} runs={runs} />
          : sha
            ? <PrepareGrouping plain jobId={chosen.id} sourceHash={sha} onQueued={queued} />
            : <p className="text-sm text-fg-muted">This run has no player pictures and cannot prepare them.</p>}
  </section>;
}
