import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Mic, Play } from "lucide-react";
import { type Commentary, type CommentaryPassage, type CommentaryState, getCommentary, writeCommentary } from "../../api/commentary";
import { type CommentaryFacts, hasFacts } from "../../lib/commentaryFacts";
import { OURS, THEIRS } from "../../lib/teamColours";
import { Button } from "../ui/Button";
import { Card, StatsHeader } from "./statsUi";

const KIND: Record<CommentaryPassage["kind"], string> = { goal: "Goal", attempt: "Attempt", penalty: "Penalty", corner: "Corner", save: "Save" };

/** Spec 1560: the match told in words, written by Claude from the numbers on the other tabs and
 *  kept with the library. Spec 1590: written by itself (useCommentaryKeeper), or when pressed. */
export function CommentaryPanel({ matchId, facts, onSeek, pollMs = 3000 }: { matchId: string; facts: CommentaryFacts; onSeek: (t: number) => void; pollMs?: number }) {
  const qc = useQueryClient();
  const key = ["commentary", matchId];
  const query = useQuery({ queryKey: key, queryFn: () => getCommentary(matchId), retry: false,
    refetchInterval: q => q.state.data?.state === "writing" ? pollMs : false });
  const write = useMutation({
    mutationFn: () => writeCommentary(matchId, facts, Boolean(data?.commentary)),
    onSuccess: () => {
      qc.setQueryData<CommentaryState>(key, old => old && { ...old, state: "writing", error: null });
      return qc.invalidateQueries({ queryKey: key });
    },
  });
  const data = query.data, writing = write.isPending || data?.state === "writing", text = data?.commentary;
  const error = query.isError && !data ? query.error.message : write.error?.message ?? (writing ? null : data?.error);
  const can = data?.available && hasFacts(facts);
  return <section aria-label="AI Commentary" className="panel min-w-0 space-y-6 p-4 sm:p-5">
    <StatsHeader icon={<Mic size={18} className="text-accent" aria-hidden />} title="AI Commentary" sub="The match told from its tags and numbers">
      {can && <Button variant={text ? "subtle" : "primary"} className="min-h-11" disabled={writing || data.left_today < 1} onClick={() => write.mutate()}>
        {writing ? "Writing..." : text ? "Write again" : "Write commentary"}</Button>}
    </StatsHeader>
    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    {writing && <p role="status" className="text-sm text-fg-muted">Writing the commentary. It usually takes a minute or two, and carries on if you leave this page.</p>}
    {can && !writing && data.left_today < 1 && <p className="text-sm text-fg-muted">Today's commentaries are used up. More can be written tomorrow.</p>}
    {data && !data.available && <p className="rounded-xl border border-line p-4 text-sm text-fg-muted">Writing commentaries is not switched on yet.</p>}
    {data?.available && !hasFacts(facts) && <p className="rounded-xl border border-line p-4 text-sm text-fg-muted">This match has nothing tagged to write about.</p>}
    {can && !text && !writing && !error && <p className="rounded-xl border border-line p-4 text-sm text-fg-muted">No commentary yet. New matches get one by themselves while the app is open, or press Write commentary to have it now. Claude writes it from this match's highlights, team numbers{facts.players.length > 0 ? " and player stats" : ""}.</p>}
    {text && <Told text={text} onSeek={onSeek} />}
    {(can || text) && <p className="text-xs text-fg-subtle">
      Written by AI from what was tagged, so check it against the video.{(text?.source ?? facts.source) === "app" && " This match's moments are the model's suggestions, not a person's tags."} Player
      and team names are swapped for codes before anything is sent, and put back here.</p>}
  </section>;
}

function Told({ text, onSeek }: { text: Commentary; onSeek: (t: number) => void }) {
  return <>
    <div className="max-w-3xl space-y-2">
      <h3 className="text-2xl font-bold tracking-tight">{text.headline}</h3>
      <p className="leading-relaxed text-fg-muted">{text.summary}</p>
    </div>
    {text.passages.length > 0 && <Card title="Highlights" sub="Click a time to watch it">
      <ol aria-label="Highlights" className="space-y-5">
        {text.passages.map((p, i) => <li key={i} className="grid gap-x-5 gap-y-1.5 border-l-2 pl-4 sm:grid-cols-[8.5rem_minmax(0,1fr)]" style={{ borderColor: p.side === "ours" ? OURS : THEIRS }}>
          <div className="flex items-center gap-3 sm:block">
            {p.time_s !== null && <button type="button" onClick={() => onSeek(p.time_s!)} aria-label={`Watch ${p.clock ?? KIND[p.kind]}`}
              className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-accent tabular-nums hover:underline sm:min-h-0"><Play size={13} aria-hidden />{p.clock ?? "Watch"}</button>}
            <p className={`text-[11px] tracking-wider uppercase ${p.kind === "goal" ? "font-bold text-fg" : "text-fg-subtle"}`}>{KIND[p.kind]}</p>
          </div>
          <p className={`max-w-prose leading-relaxed ${p.kind === "goal" ? "font-medium" : "text-fg-muted"}`}>{p.text}</p>
        </li>)}
      </ol>
    </Card>}
    {(text.numbers || text.players.length > 0) && <div className={`grid gap-5 ${text.numbers && text.players.length ? "lg:grid-cols-2" : ""}`}>
      {text.numbers && <Card title="The numbers" sub="From Match Stats"><p className="max-w-prose leading-relaxed text-fg-muted">{text.numbers}</p></Card>}
      {text.players.length > 0 && <Card title="Players" sub="From Player Stats">
        <dl className="space-y-3">{text.players.map(p => <div key={p.name}><dt className="font-semibold">{p.name}</dt><dd className="max-w-prose text-sm leading-relaxed text-fg-muted">{p.text}</dd></div>)}</dl>
      </Card>}
    </div>}
  </>;
}
