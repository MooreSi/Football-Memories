import { ScanSearch } from "lucide-react";
import { type AnalysisRequest, useAskForAnalysis, useMyRequests } from "../../api/analysisRequests";
import { Button } from "../ui/Button";

const SAID: Record<AnalysisRequest["state"], string> = {
  asked: "Asked. You will see it here when it is answered.", approved: "Approved. It is waiting for its turn.", declined: "Not this time.",
  analysing: "Being analysed now.", finishing: "Analysed. It is being checked and put together.", ready: "Ready.",
};

/** Spec 1940: on a Veo match nobody has analysed, ask for it; then where that has got to. */
export function AskForAnalysis({ matchId }: { matchId: string }) {
  const mine = useMyRequests(), { ask, withdraw } = useAskForAnalysis();
  if (!mine.data || !Array.isArray(mine.data.requests)) return null;
  const request = mine.data.requests.find(r => r.match_id === matchId), error = ask.error ?? withdraw.error;
  if (!request && !mine.data.may_ask) return null;
  return <section aria-label="Analysis" className="panel flex flex-wrap items-center gap-3 p-4">
    <ScanSearch size={18} className="shrink-0 text-accent" aria-hidden />
    <div className="mr-auto min-w-0 flex-1 basis-60"><h2 className="text-sm font-semibold">{request ? "Match analysis" : "Want this match analysed?"}</h2>
      <p role="status" className="text-xs text-fg-muted">{request ? `${SAID[request.state]}${request.state === "analysing" && request.parts ? ` Part ${Math.max(1, request.part ?? 1)} of ${request.parts}.` : ""}`
        : "The app follows every player and counts passes, shots and more. It takes some hours, and each match is approved first."}</p>
      {error && <p role="alert" className="mt-1 text-xs text-danger">{error.message}</p>}</div>
    {!request && <Button variant="primary" disabled={ask.isPending} onClick={() => ask.mutate(matchId)}>{ask.isPending ? "Asking…" : "Analyse this match"}</Button>}
    {request?.state === "asked" && <Button variant="ghost" disabled={withdraw.isPending} onClick={() => withdraw.mutate(request.id)}>Cancel request</Button>}
  </section>;
}
