import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Clapperboard, Play, X } from "lucide-react";
import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { analysedBase, useTrialMatches } from "../../api/analysedMatches";
import { api } from "../../api/client";
import { videoAtMatch } from "../../lib/appMatch";
import { formatClock } from "../../lib/format";
import type { OwnMatchMoments } from "../../lib/ownMoments";
import { Button } from "../ui/Button";

const NONE: Record<string, boolean> = {};
const LEAD_S = 6;
export type CheckedSaves = { answers: Record<string, boolean>; ready: boolean; answer: (key: string, right: boolean) => void; failed: boolean };
/** Which of the player's saves somebody watched, and what they said: kept with the account. */
export function useCheckedSaves(playerId: number): CheckedSaves {
  const client = useQueryClient(), key = ["saves-checked", playerId], q = useQuery({ queryKey: key, queryFn: () => api.savesChecked(playerId), retry: false });
  const save = useMutation({ mutationFn: (answers: Record<string, boolean>) => api.checkSaves(playerId, answers), onError: () => client.invalidateQueries({ queryKey: key }) });
  return { answers: q.data?.answers ?? NONE, ready: q.isSuccess, failed: save.isError, answer: (at, right) => {
    client.setQueryData<{ answers: Record<string, boolean> }>(key, old => ({ answers: { ...old?.answers, [at]: right } }));
    save.mutate({ [at]: right });
  } };
}

/** Spec 1920: the app is right about a save six times in ten, so a saves reel is made only of those somebody watched and agreed with. */
export function SavesToCheck({ matches, first, saves, cut }: { matches: OwnMatchMoments[]; first: string; saves: CheckedSaves; cut: ReadonlySet<string> }) {
  const trials = useTrialMatches().data, navigate = useNavigate(), video = useRef<HTMLVideoElement>(null), [playing, setPlaying] = useState<{ match: OwnMatchMoments; at: number }>();
  const list = matches.flatMap(match => match.moments.flatMap(m => m.k === "saves" && m.id ? [{ match, t: m.t, id: m.id, key: `${match.id}/${m.id}` }] : []));
  if (!list.length || !saves.ready) return null;
  const right = list.filter(s => saves.answers[s.key] && cut.has(s.match.id)), left = list.filter(s => saves.answers[s.key] === undefined).length;
  const watch = (s: typeof list[number]) => {
    const timeline = trials?.find(t => t.id === s.match.id)?.timeline, at = timeline ? videoAtMatch(timeline, Math.max(0, s.t - LEAD_S)) : null;
    if (at === null) return;
    setPlaying({ match: s.match, at });
    const el = video.current;
    if (el && playing?.match.id === s.match.id) { el.currentTime = at; void Promise.resolve(el.play?.()).catch(() => undefined); }
  };
  const make = () => navigate("/clips/reel/new", { state: { source: "veo", name: `${first}'s saves`,
    items: matches.map(m => ({ match_id: m.id, moment_ids: right.filter(s => s.match === m).map(s => s.id) })).filter(i => i.moment_ids.length).reverse() } });
  const filmed = (id: string) => !!trials?.find(t => t.id === id)?.timeline;
  return <section aria-label="Saves to check" className="panel min-w-0 space-y-4 p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-lg font-semibold">Saves to check</h2><p className="max-w-2xl text-xs text-fg-subtle">About six in ten are really saves. Watch each one and tick it if it is; only ticked saves go in the reel. {left ? `${left} still to check.` : "All checked."}</p></div>
      <Button variant="primary" disabled={!right.length} onClick={make}><Clapperboard size={15} aria-hidden /> Make a saves reel ({right.length})</Button>
    </div>
    {saves.failed && <p role="alert" className="text-sm text-danger">That answer was not saved. Try again.</p>}
    {playing && <video ref={video} key={playing.match.id} aria-label="Save to check" controls playsInline autoPlay src={`${analysedBase(playing.match.record)}/media/match.mp4#t=${playing.at}`} className="aspect-video w-full max-w-3xl rounded-xl bg-black" />}
    <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{list.map(s => { const said = saves.answers[s.key], called = `at ${formatClock(s.t)} vs ${s.match.opponent}`; return <li key={s.key} className={`tile flex min-w-0 items-center gap-2 p-2 ${said === false ? "opacity-60" : ""}`}>
      <button type="button" aria-label={`Watch save ${called}`} disabled={!filmed(s.match.id)} onClick={() => watch(s)} className="flex min-h-10 min-w-0 flex-1 items-center gap-2 text-left text-sm hover:text-accent disabled:opacity-50">
        <Play size={14} className="shrink-0 text-accent" aria-hidden /><span className="font-mono text-pin">{formatClock(s.t)}</span><span className="truncate">vs {s.match.opponent}</span></button>
      <button type="button" aria-pressed={said === true} aria-label={`Save ${called} is right`} onClick={() => saves.answer(s.key, true)} className={`grid size-10 shrink-0 place-items-center rounded-lg border ${said === true ? "border-ok bg-ok/15 text-ok" : "border-line text-fg-muted hover:text-fg"}`}><Check size={16} aria-hidden /></button>
      <button type="button" aria-pressed={said === false} aria-label={`Save ${called} is not a save`} onClick={() => saves.answer(s.key, false)} className={`grid size-10 shrink-0 place-items-center rounded-lg border ${said === false ? "border-danger bg-danger/15 text-danger" : "border-line text-fg-muted hover:text-fg"}`}><X size={16} aria-hidden /></button>
    </li>; })}</ul>
  </section>;
}
