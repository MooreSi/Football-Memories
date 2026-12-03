import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Button } from "../ui/Button";
import type { BallPoint } from "./ball";
import { batchOf, missedBallMoments } from "./missedBall";
import { getJson, send, type Training, type TrainingRequest } from "./training/trainingApi";

const STATE: Record<TrainingRequest["state"], string> = { queued: "Waiting for the worker", running: "Cutting frames", complete: "Frames ready", failed: "Failed" };
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * Spec 970: under the Lab's video. Sends the moments the ball path has no ball at to the worker, which
 * cuts those frames of the run into a set for the Label frames page. The run itself is only read.
 */
export function MissedBallPanel({ jobId, ball, onClose }: { jobId: string; ball: BallPoint[]; onClose: () => void }) {
  const cache = useQueryClient();
  const training = useQuery({ queryKey: ["ball-training"], queryFn: () => getJson<Training>("/training"),
    refetchInterval: q => q.state.data?.requests.some(r => r.state === "queued" || r.state === "running") ? 3000 : false });
  const moments = useMemo(() => missedBallMoments(ball), [ball]);
  const mine = (training.data?.requests ?? []).filter(r => r.kind === "ball-frames" && r.job_id === jobId);
  const sent = mine.filter(r => r.state !== "failed").length;
  const next = batchOf(moments, sent);
  const cut = useMutation({ mutationFn: () => send("POST", "/training/ball-frames", { job_id: jobId, times: next }, "The frames could not be asked for. Try again when the worker is connected."),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["ball-training"] }) });
  const waiting = mine.some(r => r.state === "queued" || r.state === "running");
  const error = cut.error ?? training.error;
  return <section className="panel space-y-2 p-3" aria-label="Mark missed balls">
    <h2 className="font-semibold">Mark missed balls</h2>
    {moments.length
      ? <p className="text-sm text-fg-muted">The lab has no ball at {plural(moments.length, "moment")} of this clip. Cut those frames, then draw a box round the ball on each one where you can see it. Your boxes are what the ball detector is next trained on. Nothing in this run changes.</p>
      : <p className="text-sm text-fg-muted">This clip has no stretch of a second and a half without a ball on the lab's path, so there is nothing to cut.</p>}
    {moments.length > 0 && training.data && !next.length && <p className="text-sm text-fg-muted">Every moment without a ball has been sent.</p>}
    {mine.length > 0 && <ul className="space-y-1 text-sm" aria-label="Frames asked for">{mine.map(r => <li key={r.id} className="flex flex-wrap items-center gap-2">
      <span>{r.created_at ? `${new Date(r.created_at).toLocaleString()} · ` : ""}{STATE[r.state]}{r.state === "failed" ? `: ${r.error ?? "The request could not be run."}` : ""}</span>
      {r.state === "complete" && r.set_id && <Link className="text-accent underline" to={`/video-lab/labels?set=${r.set_id}`}>Label these frames</Link>}</li>)}</ul>}
    {error && <p role="alert" className="text-sm text-warn">{error.message}</p>}
    <div className="flex flex-wrap gap-2">
      {training.data && next.length > 0 && <Button variant="primary" disabled={cut.isPending || waiting} onClick={() => cut.mutate()}>{sent ? `Cut the next ${plural(next.length, "frame")}` : `Cut ${plural(next.length, "frame")} to label`}</Button>}
      <Button onClick={onClose}>Close</Button>
    </div>
  </section>;
}
