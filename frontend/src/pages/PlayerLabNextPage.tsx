import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { ArrowDownRight, ArrowUpRight, Clapperboard, Download, FlaskConical, Info, Play, Upload } from "lucide-react";
import { api } from "../api/client";
import { useHudlLibrary } from "../api/hudl";
import { useGoalEntries } from "../lib/goals";
import { useScoreCorrections } from "../lib/matchScore";
import { looksLikePlayer } from "../lib/hudlPlayer";
import { fixtureParts } from "../lib/hudlFixture";
import { sameCode } from "../lib/codes";
import { aggregateCells, clipHref, compareWindows, LAB_METRICS, type LabBook, labRows, SOURCE_LABELS, type LabRow } from "../lib/playerLab";
import { labRole, type LabRole, mainSquad, teammatesBySharedMatches, trendGood } from "../lib/playerLabTrends";
import { defaultGroup, groupsFor, type LabGroupKey, roleRows, roleSplit } from "../lib/playerLabLayout";
import { validateBook } from "../lib/playerLabBook";
import { downloadLabFile, exportLabPng, labReviewSvg } from "../lib/playerLabExport";
import { useLabNotebook } from "../lib/useLabNotebook";
import { LAB_CARD, LAB_TILE, LabChart, labComparisons, LabCompare, labNumber, LabRecent } from "../components/player/PlayerLabCharts";
import { LabGoals, LabMatchEditor } from "../components/player/PlayerLabNotebook";
import { ACTIVE_ROW, GradientBar } from "../components/match/statsUi";
import { OURS, THEIRS } from "../lib/teamColours";
import { PlayerAvatar } from "../components/player/PlayerAvatar";
import { Button } from "../components/ui/Button";
import { Spinner } from "../components/ui/Spinner";

/** Owner request 2026-12-04: an admin-only preview of the tidied Player Lab, beside the
 *  current one, so the owner can choose what goes live. Same data, stores and notebook as
 *  /player-lab; only the layout differs. Reference 04-07 (Match stats look): section tabs,
 *  headline tiles with recent form, gradient charts. */
type Tab = "overview" | "matches" | "development" | "season";
const TABS: { key: Tab; label: string }[] = [{ key: "overview", label: "Overview" }, { key: "matches", label: "Matches" }, { key: "development", label: "Development" }, { key: "season", label: "Season" }];
const info = (key: string) => LAB_METRICS.find(m => m.key === key)!;
const agesOf = (r: LabRow) => (r.match.age_groups?.length ? r.match.age_groups : [r.match.age_group]);
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
const dayMonth = (date: string) => date ? new Date(`${date}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "Undated";
const recorded = (rows: LabRow[], key: string) => rows.some(r => r.stats[key]?.value != null);

function resultPill(score: LabRow["score"]) {
  if (!score) return { text: "Score —", style: "bg-white/5 text-fg-muted" };
  const r = score.ours > score.theirs ? "W" : score.ours < score.theirs ? "L" : "D";
  return { text: `${r} ${score.ours}–${score.theirs}`, style: r === "W" ? "bg-emerald-500/20 text-ok" : r === "L" ? "bg-rose-500/20 text-danger" : "bg-white/10 text-fg" };
}

/** Reference 07 headline tile: big number, coverage, recent form. Selecting it charts the metric. */
function Headline({ rows, metric, on, onPick }: { rows: LabRow[]; metric: string; on: boolean; onPick: () => void }) {
  const m = info(metric), known = rows.filter(r => r.stats[metric].value !== null);
  const windows = compareWindows(rows, metric), change = windows?.change ?? null, good = change !== null && trendGood(metric, change);
  // The tile names any softer evidence in its total, so involvement never reads as the player's own actions.
  const kinds = new Set(known.map(r => r.stats[metric].source));
  const soft = kinds.has("overlap") ? "includes team-tag involvement" : kinds.has("estimated") || kinds.has("likely") ? "includes estimates" : "";
  return <button type="button" onClick={onPick} aria-pressed={on}
    className={`relative min-w-0 overflow-hidden rounded-[1.25rem] border bg-ink-850 p-4 text-left transition hover:border-accent/50 ${on ? "border-accent/60 shadow-[0_0_30px_-12px_rgb(34_211_238/0.7)]" : "border-line"}`}>
    <span className="block truncate text-sm font-medium text-fg-muted">{m.label}</span>
    <span className="mt-2 block text-4xl font-bold tracking-tight tabular-nums">{labNumber(aggregateCells(known.map(r => r.stats[metric]), m.percent), m.percent)}</span>
    <span className="mt-1 block truncate text-[11px] text-fg-subtle">{known.length}/{rows.length} recorded{soft ? ` · ${soft}` : ""}</span>
    <span className="mt-3 flex items-center justify-between gap-2 text-xs"><span className="text-fg-subtle">Recent form</span>
      {change === null ? <span className="text-fg-subtle" title="Needs ten dated matches recorded the same way">—</span>
        : <span className="inline-flex items-center gap-1 font-semibold tabular-nums" style={{ color: good ? OURS : THEIRS }}>
          {change >= 0 ? <ArrowUpRight size={13} aria-hidden /> : <ArrowDownRight size={13} aria-hidden />}{change > 0 ? "+" : ""}{labNumber(change)}{m.percent ? " pts" : "%"}</span>}</span>
  </button>;
}

function MatchRow({ row, name, metric, club, book, save, keeper }: { row: LabRow; name: string; metric: string; club: string | null; book: LabBook; save: (next: LabBook) => boolean; keeper: boolean }) {
  const c = row.stats[metric], m = info(metric), res = resultPill(row.score), timed = c.clips.filter(x => x.time_s !== null);
  return <details className="group rounded-2xl border border-line bg-ink-850 open:border-accent/40">
    <summary className="grid cursor-pointer grid-cols-[4rem_1fr_auto] items-center gap-3 p-3 sm:grid-cols-[4rem_1fr_6rem_6rem_auto]">
      <span className="text-xs text-fg-muted">{dayMonth(row.date)}</span>
      <span className="min-w-0 truncate text-sm font-semibold" title={row.match.title}>vs {fixtureParts(row.match.title, club)?.opponent || row.match.title}</span>
      <span className={`hidden justify-self-start rounded-full px-2 py-1 text-xs font-semibold sm:inline ${res.style}`}>{res.text}</span>
      <span className="hidden text-xs text-fg-subtle sm:inline">{row.minutes !== null ? `${row.minutes} min` : row.estimatedMinutes !== null ? `≈${row.estimatedMinutes} min` : "min —"}</span>
      <span className="text-right"><span className="text-lg font-bold tabular-nums">{labNumber(c.value, m.percent)}</span><span className="block text-[10px] text-fg-subtle">{m.label}</span></span>
    </summary>
    <div className="space-y-4 border-t border-line p-3">
      <div><p className="text-xs text-fg-muted">{SOURCE_LABELS[c.source]}</p>
        {timed.length ? <div className="mt-2 flex flex-wrap gap-2">{timed.slice(0, 20).map(x => <Link key={x.id} to={clipHref(row, name, x)} className="inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1 text-xs text-accent"><Play size={12} aria-hidden />{clock(x.time_s!)}</Link>)}</div>
          : <p className="mt-2 text-xs text-fg-subtle">No timed moments behind this value.</p>}
        {timed.length > 20 && <p className="mt-2 text-xs text-fg-subtle">First 20 moments shown.</p>}
        <Link className="mt-2 inline-flex items-center gap-1 text-xs text-accent" to={clipHref(row, name)}>Open the match footage <ArrowUpRight size={12} aria-hidden /></Link></div>
      <LabMatchEditor key={`${name}-${row.match.id}`} row={row} name={name} book={book} save={save} keeper={keeper} />
    </div>
  </details>;
}

export default function PlayerLabNextPage({ account }: { account: string }) {
  const library = useHudlLibrary(), entries = useGoalEntries(), scores = useScoreCorrections();
  const prefs = useQuery({ queryKey: ["preferences"], queryFn: api.preferences });
  const primary = prefs.data?.primary_player_id;
  const profile = useQuery({ queryKey: ["player", primary], enabled: !!primary, queryFn: () => api.player(primary!) });
  const notebook = useLabNotebook(account), { book, save } = notebook;
  const [player, setPlayer] = useState(""), [season, setSeason] = useState(""), [age, setAge] = useState(""), [roleChoice, setRole] = useState<LabRole | "">("");
  const [groupChoice, setGroup] = useState<LabGroupKey | "">(""), [picked, setMetric] = useState(""), [tab, setTab] = useState<Tab>("overview"), [other, setOther] = useState(""), [message, setMessage] = useState("");
  const navigate = useNavigate();

  const names = useMemo(() => [...new Set([profile.data?.display_name ?? "", ...(library.data ?? []).flatMap(m => (m.moments ?? []).filter(t => looksLikePlayer(t.category)).map(t => t.category)), ...book.records.map(r => r.player)].filter(Boolean))].sort((a, b) => a.localeCompare(b)), [library.data, profile.data, book.records]);
  const name = player || profile.data?.display_name || names[0] || "";
  const isPrimary = !!profile.data && sameCode(profile.data.display_name, name), position = isPrimary ? profile.data!.position : null, club = profile.data?.club_name ?? null;
  const allRows = useMemo(() => labRows(library.data ?? [], name, position, club, book, entries.data ?? {}, scores.data ?? {}), [library.data, name, position, club, book, entries.data, scores.data]);
  const seasons = [...new Set(allRows.map(r => r.season))].sort().reverse(), chosenSeason = season || seasons[0] || "";
  const ages = [...new Set(allRows.filter(r => r.season === chosenSeason).flatMap(agesOf))].filter((a): a is string => Boolean(a)).sort();
  const chosenAge = age || mainSquad(allRows, chosenSeason) || ages[0] || "";
  const selection = allRows.filter(r => r.season === chosenSeason && agesOf(r).includes(chosenAge));
  const detected = labRole(selection, position), role = roleChoice || detected, keeper = role === "keeper", split = roleSplit(selection);
  // Recommendation (2026-12-04): a player who rotates into goal gets keeper numbers from games in goal, outfield numbers from the rest.
  const rows = roleRows(selection, role);
  const groups = groupsFor(role);
  const preferred = groups.find(g => g.key === defaultGroup(role, position)) ?? groups[0];
  // The position's group first; when it has nothing recorded, the first group that has.
  const group = groups.find(g => g.key === groupChoice) ?? (preferred.metrics.some(k => recorded(rows, k)) ? preferred : groups.find(g => g.metrics.some(k => recorded(rows, k)))) ?? preferred;
  const tiles = group.metrics.filter(k => recorded(rows, k)), missing = group.metrics.filter(k => !recorded(rows, k));
  const metric = (tiles.includes(picked) && picked) || tiles[0] || group.metrics[0], metricInfo = info(metric);
  const known = rows.filter(r => r.stats[metric].value !== null), sources = [...new Set(known.map(r => r.stats[metric].source))];
  const otherRows = useMemo(() => other ? labRows(library.data ?? [], other, null, club, book, entries.data ?? {}, scores.data ?? {}) : [], [other, library.data, club, book, entries.data, scores.data]);
  const roleKeys = groups.flatMap(g => g.metrics);
  const comparisons = other ? labComparisons(rows, otherRows, metric, roleKeys) : [];
  const teammates = useMemo(() => teammatesBySharedMatches(rows, names, name), [rows, names, name]);
  const scope = `${chosenSeason || "No season"} · ${chosenAge || "No age group"}`;
  const careerRows = roleRows(allRows, role);
  // Keepers count clean sheets toward a milestone; saves where no clean sheet can be worked out (no score).
  const careerKey = !keeper ? "goals" : recorded(careerRows, "cleanSheets") ? "cleanSheets" : "saves";
  const career = aggregateCells(careerRows.map(r => r.stats[careerKey]));
  const next = [5, 10, 25, 50, 100, 250, 500, 1000].find(n => n > (career ?? 0)) ?? Math.ceil(((career ?? 0) + 1) / 1000) * 1000;
  const candidates = rows.flatMap(r => (r.match.moments ?? []).filter(c => sameCode(c.category, name)).map(c => ({ row: r, clip: c, key: JSON.stringify([r.match.id, c.id]) })));
  const scopedPicks = candidates.filter(c => book.picks.includes(c.key));
  const reviewKeys = [...new Set([...tiles.slice(0, 5), metric])];

  function resetFor(nextPlayer: string) { setPlayer(nextPlayer); setSeason(""); setAge(""); setRole(""); setGroup(""); setMetric(""); setOther(""); }
  async function importBook(file: File) {
    try {
      if (file.size > 5_000_000) throw new Error("Notebook files must be smaller than 5 MB.");
      const imported = validateBook(JSON.parse(await file.text()));
      // Merge by stable identity, as the current lab does; imported entries replace only matching records.
      const records = [...book.records.filter(r => !imported.records.some(x => x.match === r.match && sameCode(x.player, r.player))), ...imported.records];
      const goals = [...book.goals.filter(g => !imported.goals.some(x => x.id === g.id)), ...imported.goals];
      if (save({ ...book, records, goals, picks: [...new Set([...book.picks, ...imported.picks])] })) setMessage("Notebook imported and merged with this browser’s draft.");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Notebook could not be imported."); }
  }
  function reel() {
    const items: { match_id: string; moment_ids: string[] }[] = [];
    for (const c of scopedPicks) { const g = items.find(i => i.match_id === c.row.match.id); if (g) g.moment_ids.push(c.clip.id); else items.push({ match_id: c.row.match.id, moment_ids: [c.clip.id] }); }
    navigate("/clips/reel/new", { state: { items, name: `${name} · ${scope}` } });
  }

  if (library.isPending) return <Spinner label="Loading cached player metadata" />;
  if (library.isError) return <div className="panel space-y-3 p-6"><h1 className="text-xl font-semibold">Player Lab</h1><p role="alert" className="text-warn">Player metadata is unavailable. Check your Hudl connection and permission.</p><Button onClick={() => void library.refetch()}>Retry library</Button></div>;

  return <div className="min-w-0 space-y-5">
    <header className={`${LAB_CARD} space-y-5`}>
      <div className="flex flex-wrap items-center gap-4">
        <div className="rounded-full p-[3px]" style={{ background: "linear-gradient(135deg, #7c5cff, #22d3ee)" }}><div className="rounded-full bg-ink-900 p-0.5"><PlayerAvatar name={name || "Player"} photoUrl={isPrimary ? profile.data?.photo_url ?? null : null} size="md" /></div></div>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.2em] text-accent uppercase"><FlaskConical size={14} aria-hidden />Player Lab · new layout</p>
          <h1 className="truncate text-2xl font-semibold sm:text-3xl">{name || "Choose your player"}</h1>
          <p className="mt-1 text-xs text-fg-muted">{position || "Position not set"} · {club || "Club not set"} · {rows.length} appearances{split.keeper && split.outfield ? ` · in goal ${split.keeper}, outfield ${split.outfield}` : ""}</p>
        </div>
        <div className="w-full min-w-0 sm:w-56">
          <p className="flex justify-between text-xs text-fg-muted"><span>Career {info(careerKey).label.toLowerCase()}</span><span className="tabular-nums"><b className="text-fg">{labNumber(career)}</b> / {next}</span></p>
          <div role="progressbar" aria-label="Next career milestone" aria-valuemin={0} aria-valuemax={next} aria-valuenow={career ?? 0} className="mt-2 flex"><GradientBar value={career ?? 0} max={next} glow /></div>
        </div>
        <Link to="/player-lab" className="rounded-full border border-line px-3 py-2 text-xs text-fg-muted hover:border-accent hover:text-accent">Current layout</Link>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <label className="text-xs text-fg-muted">Player<select className="field mt-1 w-full" value={name} onChange={e => resetFor(e.target.value)}>{names.map(n => <option key={n}>{n}</option>)}</select></label>
        <label className="text-xs text-fg-muted">Season<select className="field mt-1 w-full" value={chosenSeason} onChange={e => { setSeason(e.target.value); setAge(""); }}>{seasons.map(s => <option key={s}>{s}</option>)}</select></label>
        <label className="text-xs text-fg-muted">Age group / squad<select className="field mt-1 w-full" value={chosenAge} onChange={e => setAge(e.target.value)}>{ages.map(a => <option key={a} value={a}>{a} · {allRows.filter(r => r.season === chosenSeason && agesOf(r).includes(a)).length} matches</option>)}</select></label>
        <label className="text-xs text-fg-muted">Role<select className="field mt-1 w-full" value={roleChoice} onChange={e => { setRole(e.target.value as LabRole | ""); setGroup(""); setMetric(""); }}>
          <option value="">Auto · {detected === "keeper" ? "Goalkeeper" : "Outfield"}</option>
          <option value="outfield">Outfield · {split.outfield} games</option>
          <option value="keeper">Goalkeeper · {split.keeper} games</option></select></label>
      </div>
    </header>

    <div role="tablist" aria-label="Player Lab sections" className="flex gap-1 overflow-x-auto rounded-2xl border border-line bg-ink-850 p-1">
      {TABS.map(t => <button key={t.key} type="button" role="tab" id={`lab-tab-${t.key}`} aria-controls="lab-panel" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
        className={`shrink-0 rounded-xl px-4 py-2 text-sm font-medium ${tab === t.key ? ACTIVE_ROW : "text-fg-muted hover:text-fg"}`}>{t.label}</button>)}
    </div>
    {(message || notebook.error) && <p role="status" className="rounded-xl border border-warn/30 p-3 text-sm text-warn">{notebook.error || message}</p>}
    {(entries.isError || scores.isError || prefs.isError || profile.isError) && <p role="alert" className="text-sm text-warn">Some saved assignments, score corrections or profile details are unavailable. Treat this review as incomplete.</p>}

    <div role="tabpanel" id="lab-panel" aria-labelledby={`lab-tab-${tab}`} className="min-w-0 space-y-5">
      {!rows.length ? <section className={`${LAB_CARD} space-y-2`}><h2 className="text-lg font-semibold">No recorded appearances in this selection</h2><p className="text-sm text-fg-muted">Choose a player, season and age group with named Hudl tags. Veo supplies no named player statistics.</p></section> : <>
        {tab === "overview" && <>
          <section aria-label="Player headlines" className="space-y-3">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Metric group">
              {groups.map(g => <button key={g.key} type="button" aria-pressed={g.key === group.key} onClick={() => { setGroup(g.key); setMetric(""); }}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${g.key === group.key ? `${ACTIVE_ROW} border-transparent` : "border-line text-fg-muted hover:border-accent/50"}`}>{g.label}</button>)}
            </div>
            {tiles.length ? <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{tiles.map(k => <Headline key={k} rows={rows} metric={k} on={k === metric} onPick={() => setMetric(k)} />)}</div>
              : <p className={`${LAB_TILE} text-sm text-fg-muted`}>Nothing in {group.label.toLowerCase()} is recorded for this selection.</p>}
            {missing.length > 0 && <p className="text-xs text-fg-subtle">Not recorded here: {missing.map(k => info(k).label).join(", ")}.</p>}
          </section>
          <p className="text-xs text-fg-muted">Charting <b className="text-fg">{metricInfo.label}</b> · {known.length} of {rows.length} appearances recorded · {sources.map(s => SOURCE_LABELS[s]).join(" · ") || "Not recorded"}</p>
          <LabChart rows={rows} metric={metric} name={name} percent={metricInfo.percent} />
          <LabRecent rows={rows} metric={metric} name={name} club={club} keeper={keeper} scope={scope} />
          <LabCompare name={name} other={other} teammates={teammates} list={comparisons} onPick={setOther} />
        </>}

        {tab === "matches" && <section aria-label="Matches" className="space-y-3">
          <p className="text-xs text-fg-muted">Newest first, showing {metricInfo.label.toLowerCase()}. Open a match for its moments and to record positions, minutes, attempts and notes.</p>
          {rows.map(r => <MatchRow key={r.match.id} row={r} name={name} metric={metric} club={club} book={book} save={save} keeper={keeper} />)}
        </section>}

        {tab === "development" && <>
          <LabGoals key={name} name={name} rows={allRows} book={book} save={save} />
          <section aria-label="Notebook" className={`${LAB_CARD} flex flex-wrap items-center justify-between gap-3`}>
            <p className="max-w-xl text-xs text-fg-muted">Goals, notes and match records are saved in this browser for your admin account, shared with the current layout. Export a copy to keep it.</p>
            <div className="flex flex-wrap gap-2"><Button variant="ghost" onClick={() => downloadLabFile(new Blob([JSON.stringify(book, null, 2)], { type: "application/json" }), "football-memories-player-lab.json")}><Download size={14} aria-hidden />Export notebook</Button>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm hover:border-accent focus-within:ring-2 focus-within:ring-accent"><Upload size={14} aria-hidden />Import notebook<input className="sr-only" aria-label="Import lab notebook" type="file" accept="application/json,.json" onChange={e => { const f = e.target.files?.[0]; if (f) void importBook(f); e.target.value = ""; }} /></label></div>
          </section>
        </>}

        {tab === "season" && <section aria-label="Season review" className={`${LAB_CARD} space-y-5`}>
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-[11px] font-semibold tracking-widest text-accent uppercase">Your season, preserved</p><h2 className="mt-1 text-xl font-semibold">{name} · {scope}</h2><p className="mt-1 text-sm text-fg-muted">{rows.length} appearances · {group.label}</p></div>
            <Button variant="subtle" disabled={entries.isError || scores.isError || entries.isPending || scores.isPending} onClick={() => void exportLabPng(labReviewSvg(name, scope, rows, reviewKeys)).catch(e => setMessage(e.message))}><Download size={14} aria-hidden />Save season card PNG</Button></div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">{reviewKeys.map(k => { const m = info(k); return <div key={k} className={LAB_TILE}><p className="text-xs text-fg-muted">{m.label}</p><p className="mt-2 text-3xl font-bold tabular-nums">{labNumber(aggregateCells(rows.map(r => r.stats[k]), m.percent), m.percent)}</p><p className="mt-1 text-[11px] text-fg-subtle">{rows.filter(r => r.stats[k].value !== null).length}/{rows.length} matches</p></div>; })}</div>
          <details><summary className="cursor-pointer text-sm font-semibold text-accent">Choose season film moments ({scopedPicks.length} selected)</summary>
            <div className="mt-3 max-h-72 space-y-2 overflow-y-auto">{rows.map(r => <details className="rounded-xl border border-line bg-white/[0.02] p-3" key={r.match.id}><summary className="cursor-pointer text-sm">{r.match.title}</summary>
              <div className="mt-2 flex flex-wrap gap-2">{candidates.filter(c => c.row.match.id === r.match.id).map(c => <label className="inline-flex items-center gap-2 rounded-lg border border-line p-2 text-xs" key={c.key}><input type="checkbox" checked={book.picks.includes(c.key)} onChange={() => save({ ...book, picks: book.picks.includes(c.key) ? book.picks.filter(k => k !== c.key) : [...book.picks, c.key] })} /><Link className="text-accent" to={clipHref(r, name, c.clip)}>{clock(c.clip.time_s)}</Link></label>)}</div></details>)}</div></details>
          <Button variant="primary" disabled={!scopedPicks.length} onClick={reel}><Clapperboard size={15} aria-hidden />Make season film · {scopedPicks.length} moments</Button>
        </section>}
      </>}
    </div>

    <details className={`${LAB_CARD} text-xs text-fg-muted`}>
      <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-fg"><Info size={15} className="text-accent" aria-hidden />About this data</summary>
      <ul className="mt-3 list-disc space-y-1.5 pl-5">
        <li>Every value names its source: individual action, saved or likely assignment, estimated keeper assignment, team-tag involvement or your own lab record. A dash means unrecorded; 0 means a recorded zero.</li>
        <li>Totals describe the records available. Coaching styles and tagging coverage change between matches.</li>
        <li>Recent form compares the last five dated matches with the five before, only when all ten are recorded the same way. Goals conceded, fouls conceded, possession lost and offsides are better when lower.</li>
        <li>In goal means a keeper position or a keeper record for that match. Keeper numbers come from games in goal, outfield numbers from the rest.</li>
        <li>Teammate comparisons use shared fixtures recorded the same way, per 30 confirmed minutes where both have them. They compare recorded activity, not ability.</li>
        <li>Not available from tags: heatmaps and shot maps (need pitch positions), distance and speed (need tracking), xG (needs shot context). No skill rating is inferred and nothing is sent to an external AI service.</li>
        <li>Lab records stay in this browser and never change the app’s saved statistics.</li>
      </ul>
    </details>
  </div>;
}
