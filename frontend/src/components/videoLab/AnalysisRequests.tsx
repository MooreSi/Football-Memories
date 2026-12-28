import { useQueryClient, useQuery, useMutation } from "@tanstack/react-query";
import { type AskedRequest, useAllRequests, useAnswerRequest } from "../../api/analysisRequests";
import { useVeoLibrary } from "../../api/veo";
import { formatDate } from "../../lib/format";
import { Button } from "../ui/Button";
import { wholeMatchPlan } from "./matchIdentities";
import { WHOLE_ACTIVE, WHOLE_KEY, wholeRequest } from "./wholeMatch";

const SAID: Record<AskedRequest["state"], string> = { asked: "Waiting for your answer", approved: "Approved, not started", declined: "Not this time", analysing: "Being analysed", finishing: "Analysed, to be published", ready: "In their library" };

/** Spec 1940: the matches families asked for. Approving starts the whole match here when the lab is free; otherwise it waits, approved. */
export function AnalysisRequests() {
  const all = useAllRequests(), library = useVeoLibrary().data, answer = useAnswerRequest(), client = useQueryClient();
  const whole = useQuery({ queryKey: WHOLE_KEY, queryFn: () => wholeRequest("/whole-match"), enabled: !!all.data?.length, retry: false });
  const start = useMutation({ mutationFn: async (r: AskedRequest) => {
    if (r.state !== "approved") await answer.mutateAsync({ id: r.id, answer: "approved" });
    const match = library?.find(m => m.id === r.match_id), windows = match?.available ? wholeMatchPlan(match.duration_s, match.halves) : [];
    if (match && windows.length && !WHOLE_ACTIVE.includes(whole.data?.phase ?? "")) await wholeRequest("/whole-match", { match_id: r.match_id, title: match.title, windows });
  }, onSettled: () => { for (const queryKey of [WHOLE_KEY, ["analysis-requests-all"]]) void client.invalidateQueries({ queryKey }); } });
  const open = (all.data ?? []).filter(r => r.state !== "ready" && r.state !== "declined"), busy = start.isPending || answer.isPending, running = WHOLE_ACTIVE.includes(whole.data?.phase ?? "");
  if (!open.length) return null;
  const error = start.error ?? answer.error;
  return <section aria-label="Matches families asked for" className="panel space-y-3 p-4">
    <h2 className="font-semibold">Matches families asked for</h2>
    <ul className="divide-y divide-line">{open.map(r => { const match = library?.find(m => m.id === r.match_id), can = !!match?.available && wholeMatchPlan(match.duration_s, match.halves).length > 0;
      return <li key={r.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
        <div className="mr-auto min-w-0 flex-1 basis-60"><p className="truncate text-sm font-medium">{r.title}</p>
          <p className="text-xs text-fg-muted">{r.asked_by} · {formatDate(r.asked_at.slice(0, 10))} · {SAID[r.state]}{r.state === "analysing" && r.parts ? `, part ${Math.max(1, r.part ?? 1)} of ${r.parts}` : ""}</p>
          {library && !can && ["asked", "approved"].includes(r.state) && <p className="text-xs text-warn">Not in your own Veo list with its video, so it cannot be analysed here. Add its shared link in Settings, Connections.</p>}</div>
        {r.state === "asked" && <><Button variant="primary" disabled={busy || !can} onClick={() => start.mutate(r)}>{running ? "Approve" : "Approve and analyse"}</Button>
          <Button variant="ghost" disabled={busy} onClick={() => answer.mutate({ id: r.id, answer: "declined" })}>Not this time</Button></>}
        {r.state === "approved" && <Button variant="primary" disabled={busy || !can || running} title={running ? "Another whole match is being analysed" : undefined} onClick={() => start.mutate(r)}>Analyse now</Button>}
      </li>; })}</ul>
    {error && <p role="alert" className="text-sm text-danger">{error.message}</p>}
  </section>;
}
