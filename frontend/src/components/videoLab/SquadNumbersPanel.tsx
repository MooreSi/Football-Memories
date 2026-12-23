import { useEffect, useMemo, useState } from "react";
import { Button } from "../ui/Button";
import { SquadFilm } from "./SquadFilm";
import type { Review } from "./labTypes";
import { carry, isSquadTracks, KEEPER, NO_SQUAD, questions, spells, squadTags, substitutions, sureShare, tagIndex, type SquadReview, type SquadSub, type SquadTracks } from "./squadNumbers";
import { useJobFile } from "./useLabData";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
type Props = { job: { id: string; artifacts?: string[] }; review: Review | null; update: (change: (r: Review) => Review) => void };
/** Who is being asked about: one track at one moment of one window. */
type Moment = { job_id: string; track: number; time_s: number };

/**
 * App spec 1470 (trial): our players numbered across a whole match, the goalkeeper 1. The app carries
 * each number on the tracks and the shirt numbers it could read; where it lost somebody it asks, the
 * most playing time first, and works everything out again from your answer.
 */
export function SquadNumbersPanel({ job, review, update }: Props) {
  const has = !!job.artifacts?.includes("squad_tracks.json");
  const tracks = useJobFile(job.id, "squad_tracks.json", has, isSquadTracks);
  if (!has || !review) return null;
  if (tracks.isError) return <section className="panel p-3" aria-label="Numbered players"><p role="alert" className="text-sm text-warn">The numbered players could not be loaded.</p></section>;
  return tracks.data ? <Numbered tracks={tracks.data} review={review} update={update} /> : null;
}

function Numbered({ tracks, review, update }: { tracks: SquadTracks; review: Review; update: Props["update"] }) {
  const squad = review.squad ?? NO_SQUAD;
  const carried = useMemo(() => carry(tracks, squad), [tracks, squad]);
  const tags = useMemo(() => squadTags(carried, squad), [carried, squad]);
  const tagAt = useMemo(() => tagIndex(carried, tags), [carried, tags]);
  const asked = useMemo(() => questions(carried), [carried]);
  const changes = useMemo(() => substitutions(carried, squad), [carried, squad]);
  const on = useMemo(() => spells(carried), [carried]);
  const [shirts, setShirts] = useState(false), [skipped, setSkipped] = useState<string[]>([]), [picked, setPicked] = useState<Moment | null>(null);
  const [window, setWindow] = useState(tracks.windows[0].job_id), [seek, setSeek] = useState<{ t: number; play: boolean; n: number }>({ t: 0, play: false, n: 0 });

  const keyOf = (m: Moment) => `${m.job_id}:${m.track}:${m.time_s}`;
  const next = asked.find(q => !skipped.includes(keyOf(q)));
  // The film goes where the question is: at the start, and after each answer or "Can't tell".
  const nextKey = next ? keyOf(next) : "";
  useEffect(() => {
    if (next) { setWindow(next.job_id); setSeek(s => ({ t: next.time_s, play: false, n: s.n + 1 })); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nextKey]);
  // Your own pick on the film comes first; it can be anybody, sure or not.
  const asking = picked ? { ...picked, match_s: tracks.windows.find(w => w.job_id === picked.job_id)!.offset_s + picked.time_s, seconds: null, player: tagAt(picked.job_id, picked.track, picked.time_s)?.player ?? null, options: carried.players.filter(p => p !== KEEPER) } : next ? { ...next } : null;
  const name = (player: string) => player === KEEPER ? "1 (goalkeeper)" : `${tags.get(player) ?? "new"}${player.startsWith("x") ? "" : ` (shirt ${player})`}`;
  const share = sureShare(carried), read = tracks.windows.some(w => w.read !== false);
  const start = tracks.windows[0].offset_s, end = Math.max(...tracks.windows.map(w => w.offset_s + w.duration_s)), span = Math.max(1, end - start);

  const save = (change: (s: SquadReview) => SquadReview) => update(r => {
    const before = r.squad ?? NO_SQUAD;
    // The tags in use are kept, so an answer never renumbers anybody you already know by their tag.
    return { ...r, squad: change({ ...before, tags: [...tags].map(([player, tag]) => ({ player, tag })) }) };
  });
  const say = (m: Moment, player: string | null) => { save(s => ({ ...s, marks: [...s.marks.filter(k => keyOf(k) !== keyOf(m)), { job_id: m.job_id, track: m.track, time_s: m.time_s, player }] })); setPicked(null); };
  const undo = () => save(s => ({ ...s, marks: s.marks.slice(0, -1) }));
  const confirm = (sub: SquadSub) => save(s => ({ ...s, subs: [...s.subs, sub] }));
  const watch = (job_id: string, t: number, play = true) => { setWindow(job_id); setSeek(s => ({ t: Math.max(0, t), play, n: s.n + 1 })); };
  const watchMatch = (match: number, lead = 0) => { const w = [...tracks.windows].reverse().find(x => x.offset_s <= match) ?? tracks.windows[0]; watch(w.job_id, Math.min(match - w.offset_s, w.duration_s) - lead); };
  const added = `x${1 + Math.max(0, ...carried.players.filter(p => p.startsWith("x")).map(p => Number(p.slice(1))))}`;

  return <section className="panel space-y-3 p-3" aria-label="Numbered players">
    <div className="flex flex-wrap items-center gap-2">
      <h2 className="font-semibold">Numbered players</h2><span className="rounded bg-ink-700 px-1.5 text-xs text-fg-muted">Trial</span>
      <p className="min-w-0 flex-1 basis-60 text-sm text-fg-muted">The app is sure of {Math.round(share * 100)}% of our outfield time. A dashed ring means it is carrying a number it is not sure of.</p>
      <div role="group" aria-label="Show" className="flex gap-1">
        <Button className="px-2 py-1 text-xs" variant={shirts ? undefined : "primary"} aria-pressed={!shirts} onClick={() => setShirts(false)}>Tags from 1</Button>
        <Button className="px-2 py-1 text-xs" variant={shirts ? "primary" : undefined} aria-pressed={shirts} onClick={() => setShirts(true)}>Shirt numbers</Button>
      </div>
    </div>
    {!read && <p className="text-sm text-warn">Shirt numbers could not be read on this match: the trial's reader only knows our orange kit as it looked against Leamington. You can still say who somebody is by clicking them.</p>}
    <SquadFilm jobId={window} seek={seek} tagAt={tagAt} shirts={shirts} asked={asking && asking.job_id === window ? asking : null} onPick={(track, time_s) => setPicked({ job_id: window, track, time_s: Math.round(time_s * 100) / 100 })} />
    {tracks.windows.length > 1 && <div role="group" aria-label="Part of the match" className="flex flex-wrap gap-1">{tracks.windows.map(w => <Button key={w.job_id} className="px-2 py-1 text-xs" variant={w.job_id === window ? "primary" : undefined} aria-pressed={w.job_id === window} onClick={() => watch(w.job_id, 0, false)}>{clock(w.offset_s)} to {clock(w.offset_s + w.duration_s)}</Button>)}</div>}

    {asking && <div role="group" aria-label="Who is this?" className="tile space-y-2 border border-line p-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="min-w-0 flex-1 basis-60 text-sm"><strong>Who is this?</strong> <span className="text-pin">{clock(asking.match_s)}</span>{asking.seconds !== null ? <>. The app has been unsure for {clock(asking.seconds)}{asking.player ? `, carrying ${name(asking.player)}` : ""}.</> : <>. {asking.player ? `Tagged ${name(asking.player)}.` : "No tag here."}</>}</p>
        <Button className="px-2 py-1 text-xs" onClick={() => watch(asking.job_id, asking.time_s - 4)}>Play the moment</Button>
        {picked ? <Button className="px-2 py-1 text-xs" onClick={() => setPicked(null)}>Back to the list</Button> : <Button className="px-2 py-1 text-xs" onClick={() => setSkipped(s => [...s, keyOf(asking)])}>Can't tell</Button>}
      </div>
      <div className="flex flex-wrap gap-2">
        {asking.options.map(p => <Button key={p} variant={p === asking.player ? "primary" : undefined} onClick={() => say(asking, p)}>{name(p)}{p === asking.player ? ", as tagged" : ""}</Button>)}
        <Button onClick={() => say(asking, added)}>Another player of ours</Button>
        <Button onClick={() => say(asking, null)}>Not one of ours</Button>
      </div>
    </div>}
    <p className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
      <span>{asked.length ? `${asked.length} unsure stretches left, the longest first.` : "Nothing left to ask."} {squad.marks.length} answered.</span>
      {skipped.length > 0 && <button type="button" className="underline hover:text-accent" onClick={() => setSkipped([])}>Ask the {skipped.length} skipped again</button>}
      {squad.marks.length > 0 && <Button className="px-2 py-1 text-xs" onClick={undo}>Undo last answer</Button>}
    </p>

    {(changes.length > 0 || squad.subs.length > 0) && <div aria-label="Substitutions" role="group" className="space-y-1">
      <h3 className="text-sm font-semibold">Substitutions</h3>
      {squad.subs.map((s, i) => <p key={`s${i}`} className="flex flex-wrap items-center gap-2 text-sm"><span className="text-ok">{clock(s.time_s)}: {name(s.off)} off, {name(s.on)} on</span><Button className="px-2 py-1 text-xs" onClick={() => save(x => ({ ...x, subs: x.subs.filter((_, k) => k !== i) }))}>Remove</Button></p>)}
      {changes.map(s => <p key={`${s.time_s}${s.off}${s.on}`} className="flex flex-wrap items-center gap-2 text-sm"><span>{clock(s.time_s)}: {name(s.off)} off, {name(s.on)} on?</span>
        <Button className="px-2 py-1 text-xs" onClick={() => watchMatch(s.time_s, 5)}>Watch</Button><Button className="px-2 py-1 text-xs" onClick={() => confirm(s)}>Confirm</Button></p>)}
    </div>}

    <table className="w-full text-sm"><thead><tr className="text-left text-xs text-fg-muted"><th className="w-32 font-normal">Player</th><th className="w-16 font-normal">Seen</th><th className="font-normal">On the pitch</th></tr></thead><tbody>
      {[...tags].sort((a, b) => a[1] - b[1]).map(([player]) => <tr key={player} className="border-t border-line">
        <td className="py-1">{name(player)}</td><td>{Math.round((on.get(player) ?? []).reduce((n, [a, b]) => n + b - a, 0) / 60)} min</td>
        <td><div className="relative h-4 rounded bg-ink-900">{(on.get(player) ?? []).map(([a, b]) => <button key={a} type="button" aria-label={`${name(player)} from ${clock(a)} to ${clock(b)}: watch`} title={`${clock(a)} to ${clock(b)}`} className="absolute top-0 h-4 rounded-sm bg-accent/60 hover:bg-accent" style={{ left: `${(a - start) / span * 100}%`, width: `${Math.max(0.4, (b - a) / span * 100)}%` }} onClick={() => watchMatch(a)} />)}</div></td></tr>)}
    </tbody></table>
    <p className="text-xs text-fg-muted">Click anybody on the film to say who they are. A gap in a bar can be a substitution or the app losing them. These numbers stay on this page: no statistic uses them.</p>
  </section>;
}
