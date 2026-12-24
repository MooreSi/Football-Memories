import { Overlay } from '../components/ui/Overlay';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Clapperboard, Download, Film, FolderArchive, Info, ListVideo, Play, Route, Share2, SkipBack, SkipForward, Square, StickyNote } from 'lucide-react';
import { MomentBug } from '../components/match/MomentBug';
import { type HudlMatch, type HudlMoment, hudlAgeGroups, hudlBlocked, hudlRequest, useHudlLibrary, useHudlStatus } from '../api/hudl';
import { MatchStatsPanel } from '../components/match/MatchStatsPanel';
import { earlier, hudlStatEvents } from '../lib/matchStats';
import { cohortOf, inCohort } from '../lib/teams';
import { StreamPlayer } from '../components/settings/HudlAccount';
import { Button } from '../components/ui/Button';
import { MatchScoreBox } from '../components/match/MatchScoreBox';
import { useHomeClub } from '../lib/useHomeClub';
import { formatClock } from '../lib/format';
import { advanceTagged, arrived, needsSeek, nextMoment, playFrom, taggedPlaylist, timeLeft } from '../lib/taggedPlayback';
import { showPlayer } from '../lib/showPlayer';
import { markHudlMomentWatched } from '../lib/hudlWatched';
import { HeadToHeadRecord, hudlHeadToHead } from '../components/match/MatchInsights';
import { matchScore, useScoreCorrections } from '../lib/matchScore';
import { matchGoals, useGoalEntries, matchPeriods } from '../lib/goals';
import { keepingOf } from '../lib/keeping';
import { broadcastCallAt, broadcastGraphic, kickOffOf, hudlBroadcastTags, hudlPeriods, matchClock, scoreAt } from '../lib/broadcast';
import { BroadcastOverlay, useMatchGraphics } from '../components/match/BroadcastOverlay';
import { GoalsPanel } from '../components/match/GoalsPanel';
import { QuickReels } from '../components/match/QuickReels';
import { hudlTeamStats } from '../lib/hudlTeamStats';
import { territory } from '../lib/territory';
import { MatchDrawing } from '../components/match/MatchDrawing';
import { GraphicsDownload } from '../components/match/GraphicsDownload';
import { looksLikePlayer } from '../lib/hudlPlayer';
import { momentum, phases } from '../lib/insights';
import { fixtureHome, fixtureParts } from '../lib/hudlFixture';
import { MatchSections } from '../components/match/MatchSections';
import { sameCode } from '../lib/codes';
import { playersFirst } from '../lib/codeOrder';
import { ACTIVE_ROW, FILL_CLASS } from '../components/match/statsUi';
import { useNotes, useRecordWatching, useSaveNote } from '../lib/viewerState';

export function DownloadChoice({ count, onChoose, onCancel }: { count: number; onChoose: (combined: boolean) => void; onCancel: () => void }) {
  const title = `Download ${count} ${count === 1 ? 'moment' : 'moments'}`;
  return <Overlay label={title} onClose={onCancel}>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="text-sm text-fg-muted">Clips are encoded as H.264 MP4 at the match's original resolution so they play on any phone, browser or TV.</p>
      <button type="button" className="tile flex w-full items-start gap-3 p-4 text-left hover:border-accent/60" onClick={() => onChoose(false)}>
        <FolderArchive size={20} className="mt-0.5 shrink-0 text-accent" aria-hidden />
        <span><span className="block font-semibold">Separate files</span><span className="block text-xs text-fg-muted">A ZIP with one video per moment</span></span>
      </button>
      <button type="button" className="tile flex w-full items-start gap-3 p-4 text-left hover:border-accent/60" onClick={() => onChoose(true)}>
        <Film size={20} className="mt-0.5 shrink-0 text-accent" aria-hidden />
        <span><span className="block font-semibold">One combined video</span><span className="block text-xs text-fg-muted">Every moment back to back, in match order</span></span>
      </button>
      <div className="flex justify-end"><Button variant="ghost" onClick={onCancel}>Cancel</Button></div>
  </Overlay>;
}

function downloadLabel(filename?: string, kind?: string): string {
  if (filename?.endsWith('.zip')) return 'Download moments ZIP';
  if (kind==='moments'||filename?.startsWith('hudl-moments-')) return 'Download combined moments video';
  return 'Download original-quality MP4';
}

export function HudlMatchPage() {
  const id = useParams().id!;
  const [params] = useSearchParams();
  const t = Number(params.get('t'));
  return <HudlMatchView key={id} id={id} initialCode={params.get('player') || ''} initialMoment={params.get('moment') || undefined} initialTime={Number.isFinite(t) && t > 0 ? t : undefined} initialPhases={params.get('phases') === '1'} />;
}

/** One Hudl match: stream, tagged moments by player/code, Play Tagged and downloads.
 *  Used by the match page and, with a match picker above it, by Clips. */
export function HudlMatchView({ id, initialCode = '', initialMoment, initialTime, initialPhases = false, embedded = false }: { id: string; initialCode?: string; initialMoment?: string; initialTime?: number; initialPhases?: boolean; embedded?: boolean }) {
  const library = useHudlLibrary();
  const status = useHudlStatus();
  const qc = useQueryClient();
  const navigate = useNavigate();
  // Owner request 2026-11-15: several codes at once; `code` is the one when only one is picked.
  const [picked, setPicked] = useState<string[]>(initialCode ? [initialCode] : []);
  const code = picked.length === 1 ? picked[0] : '';
  const [selected, setSelected] = useState<string[]>([]);
  const [help, setHelp] = useState(false);
  // Spec 230: "Continue watching" links carry ?t= (seconds) to resume where the owner stopped.
  const [seek, setSeek] = useState<{ time: number; nonce: number } | undefined>(initialTime && !initialMoment ? { time: initialTime, nonce: 1 } : undefined);
  const [now, setNow] = useState(0);
  const [focus, setFocus] = useState<HudlMoment>();
  const [phasesOnly, setPhasesOnly] = useState(initialPhases);
  const [drawing, setDrawing] = useState(false);
  const notes = useNotes(id);
  const saveNote = useSaveNote();
  const [asking, setAsking] = useState(false);
  // `landed: false` after Next/Previous in the queue: until the video reaches that moment its
  // time is still the old position, which must not count as the moment ending.
  const [queue, setQueue] = useState<{ list: HudlMoment[]; index: number; landed?: boolean }>();
  const started = useRef(false);
  const linked = useRef(false);
  const action = useMutation({
    mutationFn: (body: unknown) => hudlRequest('/account/action', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hudl-account'] }),
  });
  const match = library.data?.find(m => m.id === id);
  const record = useRecordWatching(id, match?.duration_s);
  const club = useHomeClub();
  const corrections = useScoreCorrections();
  const goalEntries = useGoalEntries();
  const [graphics, toggleGraphics] = useMatchGraphics();
  const own = status.data?.match_id === id;
  const blocked = hudlBlocked(status.data);
  useEffect(() => {
    if (match && status.data && !started.current && !blocked) {
      started.current = true;
      if (!own || !status.data.stream_url) action.mutate({ action: 'stream', match_id: id });
    }
  }, [match, status.data, blocked]);
  useEffect(() => { if (own && !blocked) void qc.invalidateQueries({ queryKey: ['hudl-library'] }); }, [status.data?.state, blocked, own, qc]);

  const moments = match?.moments || [];
  const strapTags = useMemo(() => hudlBroadcastTags(moments, club), [moments, club]);
  // Owner request 4 December 2026: the graphics' clock runs from each period's kick-off tag.
  const periods = useMemo(() => hudlPeriods(moments), [moments]);
  useEffect(() => {
    const target = moments.find(m => m.id === initialMoment);
    if (target && !linked.current) {
      linked.current = true;
      setQueue({ list: [target], index: 0 });
      setSeek({ time: target.time_s, nonce: Date.now() });
    }
  }, [moments, initialMoment]);
  // Owner request 2026-11-27: players at the top of the rail, then the other moments, A to Z.
  const grouped = playersFirst(moments.map(m => m.category)), codes = [...grouped.players, ...grouped.moments];
  // Spec 230: our possessions that ended in a chance or goal; with a player chosen, only his.
  const phaseList = phases(moments, club, code && looksLikePlayer(code) ? code : undefined);
  const phaseOf = new Map(phaseList.map(p => [p.moment.id, p]));
  const filtered = phasesOnly ? phaseList.map(p => p.moment) : moments.filter(m => !picked.length || picked.some(c => sameCode(m.category, c)));
  const noted = new Map((notes.data ?? []).map(n => [n.moment_id, n]));
  const chosen = selected.length ? selected : filtered.map(m => m.id);
  const busy = blocked || action.isPending;
  const streamUrl = own ? status.data?.stream_url : undefined;

  const playTagged = () => {
    const list = taggedPlaylist(moments.filter(m => chosen.includes(m.id)));
    if (!list.length) return;
    setQueue({ list, index: 0 });
    setSeek({ time: list[0].time_s, nonce: Date.now() });
  };
  const onTime = (time: number) => {
    setNow(time);
    record(time);
    if (!queue) return;
    if (queue.landed === false) {
      if (!arrived(queue.list[queue.index], time)) return;
      setQueue({ ...queue, landed: true });
    }
    const next = advanceTagged(queue.list, queue.index, time);
    if (next === null) setQueue(undefined);
    else if (next !== queue.index) {
      setQueue({ list: queue.list, index: next });
      if (needsSeek(queue.list[next], time)) setSeek({ time: queue.list[next].time_s, nonce: Date.now() });
    }
  };
  const download = (combined: boolean) => {
    setAsking(false);
    action.mutate({ action: 'clips', match_id: id, moment_ids: chosen, combined });
  };
  const current = queue?.list[queue.index];
  useEffect(() => { if (current) { markHudlMomentWatched(current.id); setFocus(current); } }, [current]);
  const noteTarget = focus ?? current;
  // The moment outlined in green: the one Play Tagged is on, or the one last clicked.
  const active = current ?? focus;
  const watch = (m: HudlMoment) => { setQueue(undefined); setFocus(m); markHudlMomentWatched(m.id); setSeek({ time: m.time_s, nonce: Date.now() }); };
  // Owner request 2026-12-03: a clicked moment plays at once and carries on through the
  // moments after it (the ticked ones if it is ticked, else those shown).
  const player = useRef<HTMLDivElement>(null);
  // Owner request 4 December 2026: a code or player picked in the rail or the dropdown plays
  // its moments at once, from the first (with several picked, all of theirs); none picked stops.
  const pick = (c: string) => play(picked.some(x => sameCode(x, c)) ? picked.filter(x => !sameCode(x, c)) : [...picked, c]);
  // ALL MOMENTS (rail) and "All tagged moments" (dropdown) play every tagged moment from the first.
  const playAll = () => run([], moments);
  const play = (next: string[]) => run(next, moments.filter(m => next.some(x => sameCode(m.category, x))));
  const run = (next: string[], from: HudlMoment[]) => {
    setPicked(next);
    setSelected([]);
    if (!streamUrl) return;
    const list = taggedPlaylist(from);
    if (!list.length) { setQueue(undefined); return; }
    setQueue({ list, index: 0 });
    setFocus(list[0]);
    setSeek({ time: list[0].time_s, nonce: Date.now() });
    showPlayer(player.current);
  };
  const start = (m: HudlMoment) => {
    setQueue({ list: playFrom(m, moments.filter(x => selected.includes(x.id)), filtered), index: 0 });
    setFocus(m);
    setSeek({ time: m.time_s, nonce: Date.now() });
    showPlayer(player.current);
  };
  // Owner request 2026-11-13: skip to the next/previous tagged moment of the codes shown,
  // by button, N / B (same keys on Mac and Windows) or the keyboard's media keys.
  const list = useRef<HTMLUListElement>(null);
  const skip = (dir: 1 | -1) => {
    // Owner report 2026-11-17: during Play Tagged, Next/Previous move within the queue and
    // playback carries on from there, instead of ending the queue and running the match on.
    // Past either end of the queue they step through the moments shown, as without one.
    const queued = queue?.list[queue.index + dir];
    const m = queued ?? nextMoment(filtered, now, dir, active && filtered.some(x => x.id === active.id) ? active.id : undefined);
    if (!m) return;
    // A tile clicked earlier keeps keyboard focus, and the browser then draws its focus
    // ring there as well as the green outline on the new moment: let it go.
    const held = document.activeElement;
    if (held instanceof HTMLElement && list.current?.contains(held)) held.blur();
    if (queue && queued) {
      setQueue({ list: queue.list, index: queue.index + dir, landed: false });
      setSeek({ time: m.time_s, nonce: Date.now() });
    } else watch(m);
    // Keep the new moment in sight inside the list without scrolling the page.
    requestAnimationFrame(() => {
      const box = list.current, tile = box?.querySelector<HTMLElement>(`li[data-moment="${CSS.escape(m.id)}"]`);
      if (!box || !tile) return;
      const top = tile.offsetTop - box.offsetTop, bottom = top + tile.offsetHeight;
      if (top < box.scrollTop) box.scrollTop = top - 8;
      else if (bottom > box.scrollTop + box.clientHeight) box.scrollTop = bottom - box.clientHeight + 8;
    });
  };
  const skipRef = useRef(skip);
  skipRef.current = skip;
  useEffect(() => {
    if (drawing || !streamUrl) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target;
      if (e.metaKey || e.ctrlKey || e.altKey || (el instanceof HTMLElement && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable))) return;
      if (e.key.toLowerCase() === 'n') skipRef.current(1);
      if (e.key.toLowerCase() === 'b') skipRef.current(-1);
    };
    window.addEventListener('keydown', onKey);
    const media = typeof navigator !== 'undefined' ? navigator.mediaSession : undefined;
    try { media?.setActionHandler('nexttrack', () => skipRef.current(1)); media?.setActionHandler('previoustrack', () => skipRef.current(-1)); } catch { /* not supported */ }
    return () => {
      window.removeEventListener('keydown', onKey);
      try { media?.setActionHandler('nexttrack', null); media?.setActionHandler('previoustrack', null); } catch { /* not supported */ }
    };
  }, [drawing, streamUrl]);

  if (!match) return <div className="panel p-6"><Link to="/">← Library</Link><p className="mt-4">{library.isPending ? 'Loading cached match…' : 'This match is not cached. Refresh Hudl from Library.'}</p></div>;
  const seekTo = (time: number) => { setQueue(undefined); setFocus(undefined); setSeek({ time, nonce: Date.now() }); };
  const theirs = fixtureParts(match.title, club)?.opponent ?? 'Opposition';
  // Owner report 4 December 2026: with no club set, the title's home side ("NL"), not "Us".
  const ours = fixtureHome(match.title, club) || 'Us';
  const h2h = hudlHeadToHead(library.data, corrections.data, match, club);
  const teamRows = hudlTeamStats(moments, club);
  // Owner request 3 December 2026: broadcast graphics; the score at the playhead from the goals.
  const matchTotals = matchGoals(match, club, goalEntries.data?.[id]), goals = matchTotals.goals;
  const call = broadcastCallAt({ hudl: strapTags }, now, kickOffOf(periods)), scoreNow = scoreAt(goals, now), clock = matchClock(now, periods);
  const overlay = <BroadcastOverlay ours={ours} theirs={theirs} score={scoreNow} fullTime={scoreAt(goals, Number.POSITIVE_INFINITY)}
    final={matchScore(match, club, corrections.data)} clock={clock} call={call} graphics={graphics} />;
  const graphic = graphics ? broadcastGraphic(ours, theirs, scoreNow, clock, call) : undefined;
  // Owner request 13 December 2026 (mockup B): a compact panel of broadcast bugs, matching the
  // Veo panel; the help text folds behind "How this works".
  const downloadName = `Download ${selected.length ? 'selected moments' : picked.length ? 'player / code moments' : 'all moments'}`;
  const momentLabel = (m: HudlMoment) => phaseOf.has(m.id) ? `${phaseOf.get(m.id)!.outcome === 'goal' ? 'Goal' : 'Chance'}: ${phaseOf.get(m.id)!.steps.join(' → ')}` : m.category;
  const momentsPanel = <section className="panel space-y-3 p-4" aria-label="Hudl tagged moments">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold">Tagged moments & players</h2>
          <span className="mr-auto text-xs text-fg-subtle">{filtered.length} shown{selected.length ? ` · ${selected.length} ticked` : ''}
            {selected.length > 0 && <> · <button type="button" className="text-accent underline" onClick={() => setSelected([])}>Clear ticks</button></>}</span>
          <button type="button" className="rounded-lg p-2 text-fg-muted hover:bg-white/5 hover:text-fg" aria-expanded={help} onClick={() => setHelp(v => !v)} title="How this works"><Info size={16} aria-hidden /><span className="sr-only">How this works</span></button>
          {phaseList.length > 0 && <Button className="py-1.5" aria-pressed={phasesOnly} variant={phasesOnly ? 'primary' : 'subtle'} onClick={() => { setPhasesOnly(v => !v); setSelected([]); }}><Route size={15} /> Attacks ending in a chance ({phaseList.length})</Button>}
          {chosen.length > 0 && <Button variant="primary" className="py-1.5" disabled={!streamUrl} title={streamUrl ? undefined : 'Available once the stream is ready'} onClick={playTagged}><Play size={15} /> Play Tagged ({chosen.length})</Button>}
          <Button className="px-2.5 py-1.5" disabled={busy || !chosen.length} title={downloadName} onClick={() => setAsking(true)}><Download size={15} aria-hidden /><span className="sr-only">{downloadName}</span></Button>
          <Button className="px-2.5 py-1.5" disabled={!chosen.length || match.tag_status === 'unsynced'} title="Make Highlight Reel" onClick={() => navigate('/clips/reel/new', { state: { name: picked.length ? `${picked.join(' + ')} highlights` : undefined, items: [{ match_id: id, moment_ids: chosen }] } })}><Clapperboard size={15} aria-hidden /><span className="sr-only">Make Highlight Reel</span></Button>
        </div>
        <label className="block text-xs text-fg-muted lg:hidden">Tagged code / player<select className="field mt-1" aria-label="Tagged code / player" value={codes.find(c => sameCode(c, code)) ?? code} onChange={e => (e.target.value ? play([e.target.value]) : playAll())}><option value="">All tagged moments</option>{codes.map(c => <option key={c}>{c}</option>)}</select></label>
        {moments.length > 0 && <p className="text-xs text-pin">Tags cached locally · No full-match download required</p>}
        {help && <p className="text-xs text-fg-muted">{filtered.length} tagged ranges. Play Tagged plays each chosen moment back to back. Click one to watch it; N and B step through them. Downloads fetch only the selected moments, keep the original resolution and are encoded as H.264 for easy playback.</p>}
        {code && <Link to={`/player/hudl/${encodeURIComponent(code)}`}><Button className="py-1.5">See every match tagged “{code}”</Button></Link>}
        {match.tag_status === 'unsynced' && <p role="note" className="rounded-xl border border-warn/20 bg-warn/5 p-4 text-sm text-fg-muted">Hudl has not marked this tag timeline as synced. You can still stream or download the full match. Tagged moment and player downloads are unavailable until verified timings are available.</p>}
        {!moments.length && match.tag_status !== 'unsynced' && <p className="text-sm text-fg-muted">Tags load and cache when you open this match, independently of full-match downloads. Videos without supported tags can still stream.</p>}
        <ul ref={list} aria-label="Hudl moments" className="grid max-h-[540px] grid-cols-1 gap-1.5 overflow-y-auto min-[420px]:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">{filtered.map(m => <MomentBug key={m.id} id={m.id} time={formatClock(m.time_s)} label={momentLabel(m)} active={active?.id === m.id} onPlay={() => start(m)}
          checkLabel={`Select ${m.category} at ${formatClock(m.time_s)}`} checked={selected.includes(m.id)} onCheck={on => setSelected(s => on ? [...s, m.id] : s.filter(x => x !== m.id))}
          detail={noted.get(m.id)?.text ? <span className="truncate text-fg-muted">{noted.get(m.id)!.text}</span> : undefined}
          extra={noted.has(m.id) ? <StickyNote size={13} aria-label="Has a note" className="text-pin" /> : undefined} />)}</ul>
      </section>;
  return <div className="analysis-workspace">
    <aside className="analysis-rail moments-rail panel flex flex-col overflow-hidden">
      <div className="space-y-2 border-b border-line p-4">{!embedded && <Link to="/" className="text-sm text-fg-muted">← LIBRARY</Link>}<h2 className="text-sm font-semibold">{match.title}</h2><p className="text-xs text-fg-subtle">{match.age_group} · {moments.length} moments</p></div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <button className={`flex w-full items-center justify-between px-4 py-3 text-xs ${!picked.length ? ACTIVE_ROW : 'text-fg-muted hover:bg-white/5'}`} aria-pressed={!picked.length} onClick={playAll}>ALL MOMENTS <span>{moments.length}</span></button>
        {([['Players', grouped.players], ['Moments', grouped.moments]] as const).filter(([, list]) => list.length).map(([heading, list]) => <div key={heading} role="group" aria-label={heading}>
          <p className="border-t border-line px-4 pt-3 pb-1 text-[10px] font-semibold tracking-[0.18em] text-fg-subtle uppercase">{heading}</p>
          {list.map(c => <button key={c} className={`flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs ${picked.some(x => sameCode(x, c)) ? ACTIVE_ROW : 'text-fg-muted hover:bg-white/5'}`} aria-pressed={picked.some(x => sameCode(x, c))} onClick={() => pick(c)}><span className="truncate">{c}</span><span>{moments.filter(m => m.category === c).length}</span></button>)}
        </div>)}
      </div>
    </aside>
    <div className="analysis-stage min-w-0 space-y-5">
      <header className="flex flex-wrap items-center gap-4">
        <div className="mr-auto">{!embedded && <Link to="/" className="text-sm text-fg-muted">← Library</Link>}<p className={`screen-eyebrow ${embedded ? '' : 'mt-4'}`}>{match.age_group} · HUDL MATCH</p><h1 className={embedded ? "sr-only" : "text-2xl font-semibold"}>{match.title}</h1><p className="mt-2 text-sm text-fg-muted">Highest available source quality · Original-resolution offline copies</p></div>
        {!embedded && <MatchScoreBox match={match} club={club} />}
        {!embedded && <Link to={`/report/match/${encodeURIComponent(id)}`}><Button><Share2 size={16} /> Share report</Button></Link>}
        <Button variant="primary" disabled={busy} onClick={() => action.mutate({ action: 'download', match_id: id })}><Download size={16} /> Download full match</Button>
      </header>
      <div ref={player}>{streamUrl ? <MatchDrawing matchId={id} title={match.title} notes={notes.data} target={noteTarget} now={now} saving={saveNote.isPending}
        error={saveNote.isError ? saveNote.error.message : undefined} onSave={(note, done) => saveNote.mutate(note, { onSuccess: done })}
        onGoTo={time => { setQueue(undefined); setSeek({ time, nonce: Date.now() }); }} onEditing={setDrawing}
        overlay={overlay} graphics={{ on: graphics, onToggle: toggleGraphics }} graphic={graphic}
        download={<GraphicsDownload matchId={id} title={match.title} input={() => ({ duration: match.duration_s ?? 0, ours, theirs, goals, tags: { hudl: strapTags }, halves: periods, notes: notes.data })} />}
        controls={filtered.length > 0 && <span className="flex items-center gap-1">
          <Button variant="ghost" aria-label="Previous tagged moment (B)" title="Previous tagged moment (B)" onClick={() => skip(-1)}><SkipBack size={15} /></Button>
          <Button aria-label="Next tagged moment (N)" title="Next tagged moment (N, or the media next key)" onClick={() => skip(1)}><SkipForward size={15} className="text-accent" /> Next moment</Button>
        </span>}>
        <StreamPlayer url={streamUrl} seek={seek} onTime={onTime} poster={match.thumbnail_url} />
      </MatchDrawing> : <div className="panel grid aspect-video place-items-center"><div className="space-y-3 text-center"><p>{own ? status.data?.message : 'Preparing highest-quality stream…'}</p>{!busy && <Button onClick={() => action.mutate({ action: 'stream', match_id: id })}>Stream highest quality</Button>}</div></div>}</div>
      {current && <div role="status" aria-label="Tagged playback" className="panel flex flex-wrap items-center gap-3 p-3 text-sm">
        <ListVideo size={16} className="text-accent" aria-hidden />
        <span className="mr-auto">Playing tagged moment {queue!.index + 1} of {queue!.list.length} · <span className="text-pin">{formatClock(current.time_s)}</span> {current.category}</span>
        <Button variant="ghost" aria-label="Stop tagged playback" onClick={() => setQueue(undefined)}><Square size={14} /> Stop</Button>
      </div>}
      {own && status.data?.progress && <div className="panel space-y-2 p-4">
        <div className="flex flex-wrap justify-between gap-2 text-sm"><span>Step {status.data.progress.step} of {status.data.progress.steps}: {status.data.progress.label}</span><span className="text-fg-muted">{Math.round(status.data.progress.fraction * 100)}% · {timeLeft(status.data.progress.eta_s)}</span></div>
        <div role="progressbar" aria-label="Download progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(status.data.progress.fraction * 100)} className="h-2 overflow-hidden rounded-full bg-white/10">
          <div className={`h-full rounded-full ${FILL_CLASS} transition-[width] duration-500`} style={{ width: `${Math.max(2, status.data.progress.fraction * 100)}%` }} />
        </div>
      </div>}
      {own && <p role="status" className={`text-sm ${status.data?.state === 'error' ? 'text-danger' : 'text-fg-muted'}`}>{status.data?.message}</p>}
      {action.isError && <p role="alert" className="text-danger">{action.error.message}</p>}
      {own && status.data?.download_url && <div className="panel flex flex-wrap items-center gap-4 p-4"><a className="font-semibold text-accent underline" href={status.data.download_url}>{downloadLabel(status.data.filename,status.data.download_kind)}</a>{status.data.download_kind!=='moments' && !status.data.filename?.startsWith('hudl-moments-') && !status.data.filename?.endsWith('.zip') && <Link to="/import" className="text-sm text-fg-muted underline">{match.tag_status === 'unsynced' ? 'Import offline match' : 'Import offline match and tags'}</Link>}<Button onClick={() => action.mutate({ action: 'stream', match_id: id })} disabled={busy}>Resume stream</Button></div>}
      {embedded ? momentsPanel : <MatchSections match={match} club={club} rows={teamRows} flow={momentum(moments, club, match.duration_s)}
        ours={ours} theirs={theirs} now={now} onSeek={seekTo}
        moments={<><QuickReels match={match} club={club} />{momentsPanel}</>}
        matchStats={teamRows.length ? <MatchStatsPanel rows={teamRows} events={hudlStatEvents(moments, club)} duration={match.duration_s ?? 0}
          halves={matchPeriods(moments)} saves={matchTotals.saves} keeping={keepingOf(matchTotals)}
          ours={ours} theirs={theirs} previous={earlierRows(library.data, match, club)} onSeek={seekTo} source="Hudl"
          territory={territory(moments, club)} /> : null}
        goals={<GoalsPanel match={match} club={club} onSeek={seekTo} ours={ours} theirs={theirs} />}
        commentary={{ matchId: match.id, source: 'hudl', events: hudlStatEvents(moments, club), halves: matchPeriods(moments), periods, score: matchScore(match, club, corrections.data), ageGroup: match.age_group, opponent: theirs }}
        record={h2h && <div className="panel p-5"><HeadToHeadRecord record={h2h.record} current={match.id} allLink={h2h.allLink} /></div>} />}
    </div>
    {asking && <DownloadChoice count={chosen.length} onChoose={download} onCancel={() => setAsking(false)} />}
  </div>;
}

/** Owner request 2026-11-26: the team stats of this team's earlier tagged matches, for
 *  Match stats' recent form. Same cohort as the head-to-head (a team moves up an age
 *  group each season). */
function earlierRows(library: HudlMatch[] | undefined, match: HudlMatch, club: string | null) {
  const team = cohortOf(hudlAgeGroups(match)[0] ?? '', match.season_label);
  const pool = (library ?? []).filter(m => m.id !== match.id && (team === null || inCohort(m, team)));
  const rows = pool.map(m => ({ title: m.title, rows: hudlTeamStats(m.moments ?? [], club) })).filter(m => m.rows.length);
  return earlier(rows, match.title, m => m.title).map(m => m.rows);
}
