import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { ArrowUpRight, BarChart3, Clapperboard, Download, FlaskConical, Play, ShieldCheck, Sparkles, Trophy, Upload } from "lucide-react";
import { api } from "../api/client";
import { useHudlLibrary } from "../api/hudl";
import { useGoalEntries } from "../lib/goals";
import { useScoreCorrections } from "../lib/matchScore";
import { looksLikePlayer } from "../lib/hudlPlayer";
import { sameCode } from "../lib/codes";
import { aggregateCells, clipHref, LAB_METRICS, labRows, SOURCE_LABELS, type LabRow } from "../lib/playerLab";
import { bestRow, labRole, type LabRole, lowerIsBetter, mainSquad, roleMetrics, teammatesBySharedMatches } from "../lib/playerLabTrends";
import { validateBook } from "../lib/playerLabBook";
import { downloadLabFile, exportLabPng, labReviewSvg } from "../lib/playerLabExport";
import { useLabNotebook } from "../lib/useLabNotebook";
import { LAB_CARD, LAB_TILE, LabChart, labComparisons, LabCompare, LabCoverage, labNumber, LabRecent } from "../components/player/PlayerLabCharts";
import { GradientBar, OURS_FILL } from "../components/match/statsUi";
import { OURS } from "../lib/teamColours";
import { PlayerAvatar } from "../components/player/PlayerAvatar";
import { LabGoals, LabMatchEditor } from "../components/player/PlayerLabNotebook";
import { Button } from "../components/ui/Button";
import { Spinner } from "../components/ui/Spinner";
import { PlayerLabNextLink } from "../components/PlayerLabAccess";
const matchesAge=(row:LabRow,age:string)=>(row.match.age_groups?.length?row.match.age_groups:[row.match.age_group]).includes(age);
function Evidence({row,metric,name}:{row:LabRow;metric:string;name:string}){
 const stat=row.stats[metric];
 return <details className="rounded-xl border border-line bg-white/[0.02] p-3"><summary className="cursor-pointer text-sm"><span className="font-semibold">{row.match.title}</span><span className="ml-2 text-accent">{labNumber(stat.value,LAB_METRICS.find(m=>m.key===metric)?.percent)}</span><span className="mt-1 block text-xs text-fg-subtle">{SOURCE_LABELS[stat.source]}</span></summary>
  <div className="mt-3 flex flex-wrap gap-2">{stat.clips.filter(c=>c.time_s!==null).slice(0,20).map(c=><Link key={c.id} to={clipHref(row,name,c)} className="inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1 text-xs text-accent"><Play size={12} aria-hidden/>{Math.floor(c.time_s!/60)}:{String(Math.floor(c.time_s!%60)).padStart(2,"0")}</Link>)}</div>
  {!stat.clips.some(c=>c.time_s!==null)&&<p className="mt-2 text-xs text-fg-muted">No timed evidence attached to this value. Manual totals and untimed goals do not create clips.</p>}
  {stat.clips.length>20&&<p className="mt-2 text-xs text-fg-subtle">First 20 moments shown. Open the match to review all tags.</p>}
  <Link className="mt-3 inline-flex items-center gap-1 text-xs text-accent" to={clipHref(row,name)}>Open player’s match footage <ArrowUpRight size={12} aria-hidden/></Link>
 </details>;
}
/** Admin experiment: reference 03 hierarchy, shared charcoal/periwinkle tokens. */
export default function PlayerLabPage({account}:{account:string}){
 const library=useHudlLibrary(),entries=useGoalEntries(),scores=useScoreCorrections();
 const prefs=useQuery({queryKey:["preferences"],queryFn:api.preferences});
 const primary=prefs.data?.primary_player_id;
 const profile=useQuery({queryKey:["player",primary],enabled:!!primary,queryFn:()=>api.player(primary!)});
 const notebook=useLabNotebook(account),{book,save}=notebook;
 const [player,setPlayer]=useState(""),[season,setSeason]=useState(""),[age,setAge]=useState(""),[selectedMetric,setMetric]=useState(""),[other,setOther]=useState(""),[match,setMatch]=useState(""),[message,setMessage]=useState(""),[roleChoice,setRole]=useState<LabRole|"">("");
 const navigate=useNavigate();
 const names=useMemo(()=>[...new Set([profile.data?.display_name??"",...(library.data??[]).flatMap(m=>(m.moments??[]).filter(t=>looksLikePlayer(t.category)).map(t=>t.category)),...book.records.map(r=>r.player)].filter(Boolean))].sort((a,b)=>a.localeCompare(b)),[library.data,profile.data,book.records]);
 const name=player||profile.data?.display_name||names[0]||"";
 const isPrimary=!!profile.data&&sameCode(profile.data.display_name,name),position=isPrimary?profile.data!.position:null,club=profile.data?.club_name??null;
 const allRows=useMemo(()=>labRows(library.data??[],name,position,club,book,entries.data??{},scores.data??{}),[library.data,name,position,club,book,entries.data,scores.data]);
 const seasons=[...new Set(allRows.map(r=>r.season))].sort().reverse(),chosenSeason=season||seasons[0]||"";
 const ages=[...new Set(allRows.filter(r=>r.season===chosenSeason).flatMap(r=>r.match.age_groups?.length?r.match.age_groups:[r.match.age_group]))].sort();
 // Owner request 2026-11-27: open on the squad the player plays in most, not the first alphabetically.
 const chosenAge=age||mainSquad(allRows,chosenSeason)||ages[0]||"";
 const rows=allRows.filter(r=>r.season===chosenSeason&&matchesAge(r,chosenAge));
 // Owner request 2026-11-27: outfield players see outfield numbers everywhere on the page.
 const detected=labRole(rows,position),role=roleChoice||detected,keeper=role==="keeper",metrics=roleMetrics(role);
 const defaults=keeper?["saves","conceded","faced"]:["goals","assists","passes","interceptions"];
 const metric=(metrics.some(m=>m.key===selectedMetric)&&selectedMetric)||defaults.find(k=>rows.some(r=>(r.stats[k].value??0)>0))||defaults.find(k=>rows.some(r=>r.stats[k].value!==null))||defaults[0],metricInfo=LAB_METRICS.find(m=>m.key===metric)!;
 const otherRows=useMemo(()=>other?labRows(library.data??[],other,null,club,book,entries.data??{},scores.data??{}):[],[other,library.data,club,book,entries.data,scores.data]);
 const comparisons=other?labComparisons(rows,otherRows,metric,metrics.map(m=>m.key)):[];
 const teammates=useMemo(()=>teammatesBySharedMatches(rows,names,name),[rows,names,name]);
 const editRow=rows.find(r=>r.match.id===match)||rows[0];
 const cards=keeper?["saves","conceded","savePercentage","faced"]:["goals","assists","passes","interceptions"];
 const reviewKeys=[...new Set([...cards,metric])];
 const candidates=rows.flatMap(r=>(r.match.moments??[]).filter(c=>sameCode(c.category,name)).map(c=>({row:r,clip:c,key:JSON.stringify([r.match.id,c.id])})));
 const scopedPicks=candidates.filter(c=>book.picks.includes(c.key));
 const scope=`${chosenSeason||"No season"} · ${chosenAge||"No age group"}`;
 const best=bestRow(rows,metric),lower=lowerIsBetter(metric);
 const recorded=aggregateCells(allRows.map(r=>r.stats[keeper?"saves":"goals"]));
 const next=[5,10,25,50,100,250,500,1000].find(n=>n>(recorded??0))??Math.ceil(((recorded??0)+1)/1000)*1000;
 async function importBook(file:File){try{if(file.size>5_000_000)throw new Error("Notebook files must be smaller than 5 MB.");const imported=validateBook(JSON.parse(await file.text()));
   // Merge by stable identity; imported entries replace only matching draft records.
   const records=[...book.records.filter(r=>!imported.records.some(x=>x.match===r.match&&sameCode(x.player,r.player))),...imported.records];
   const goals=[...book.goals.filter(g=>!imported.goals.some(x=>x.id===g.id)),...imported.goals];
   if(save({...book,records,goals,picks:[...new Set([...book.picks,...imported.picks])]}))setMessage("Notebook imported and merged with this browser’s draft.");
  }catch(e){setMessage(e instanceof Error?e.message:"Notebook could not be imported.");}}
 function exportNotebook(){downloadLabFile(new Blob([JSON.stringify(book,null,2)],{type:"application/json"}),"football-memories-player-lab.json");}
 function reel(){const items:{match_id:string;moment_ids:string[]}[]=[];for(const c of scopedPicks){const group=items.find(i=>i.match_id===c.row.match.id);if(group)group.moment_ids.push(c.clip.id);else items.push({match_id:c.row.match.id,moment_ids:[c.clip.id]});}navigate("/clips/reel/new",{state:{items,name:`${name} · ${scope}`}});}
 if(library.isPending)return <Spinner label="Loading cached player metadata"/>;
 if(library.isError)return <div className="panel space-y-3 p-6"><h1 className="text-xl font-semibold">Player lab</h1><p role="alert" className="text-warn">Player metadata is unavailable. Check your Hudl connection and permission.</p><Button onClick={()=>void library.refetch()}>Retry library</Button><Link className="ml-3 text-accent" to="/settings/connections">Connections</Link></div>;
 const heroStats:[string,string][]=[["Appearances",String(rows.length)],["Career",String(allRows.length)],[keeper?"Career saves":"Career goals",labNumber(recorded)]];
 // Owner request 2026-11-27: the Match stats look (gradients, headline tiles, rings and charts).
 return <div className="min-w-0 space-y-6">
  <header className="relative overflow-hidden rounded-[1.75rem] border border-white/10 p-5 shadow-[0_30px_80px_-40px_rgb(124_92_255/0.6)] sm:p-8"
   style={{background:"radial-gradient(120% 90% at 0% 0%, rgb(124 92 255 / 0.28), transparent 55%), radial-gradient(90% 80% at 100% 0%, rgb(34 211 238 / 0.22), transparent 60%), linear-gradient(180deg, rgb(21 24 38 / 0.95), rgb(12 14 22 / 0.95))"}}>
   <div aria-hidden className="pointer-events-none absolute -right-24 -bottom-32 h-80 w-80 rounded-full opacity-30 blur-3xl" style={{background:OURS_FILL}}/>
   <div className="relative flex flex-wrap items-start justify-between gap-5"><div><p className="mb-3 flex items-center gap-2 text-[11px] font-semibold tracking-[0.2em] text-accent uppercase"><FlaskConical size={15} aria-hidden/>Admin testing · Player lab</p>
    <h1 className="bg-gradient-to-r from-white via-[#c7d2fe] to-[#67e8f9] bg-clip-text text-3xl font-bold tracking-tight text-transparent sm:text-5xl">Every number has a story.</h1>
    <p className="mt-3 max-w-xl text-sm leading-relaxed text-fg-muted">Review performances, follow the footage and build a picture of your player’s development.</p></div>
    <div className="flex flex-wrap items-center gap-2"><PlayerLabNextLink/><span className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent/10 px-3 py-2 text-xs text-accent backdrop-blur"><ShieldCheck size={14} aria-hidden/>Private admin preview</span></div></div>
   <div className="relative mt-7 flex flex-wrap items-center gap-5">
    <div className="rounded-full p-[3px] shadow-[0_0_30px_-6px_rgb(34_211_238/0.7)]" style={{background:"linear-gradient(135deg, #7c5cff, #22d3ee)"}}><div className="rounded-full bg-ink-900 p-0.5"><PlayerAvatar name={name||"Player"} photoUrl={isPrimary?profile.data?.photo_url??null:null} size="md"/></div></div>
    <div className="min-w-0 flex-1"><p className="truncate text-2xl font-semibold">{name||"Choose your player"}</p><p className="mt-1 text-xs text-fg-muted">{position||"Position not set"} · {club||"Club not set"} · {rows.length} recorded appearances</p></div>
    <dl className="flex flex-wrap gap-2">{heroStats.map(([k,v])=><div key={k} className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2 backdrop-blur"><dt className="text-[10px] tracking-widest text-fg-subtle uppercase">{k}</dt><dd className="text-xl font-bold tabular-nums">{v}</dd></div>)}</dl>
   </div>
   <div className="relative mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><label className="text-xs text-fg-muted">Player<select className="field mt-1 w-full" value={name} onChange={e=>{setPlayer(e.target.value);setSeason("");setAge("");setMatch("");setMetric("");setOther("");setRole("");}}>{names.map(n=><option key={n}>{n}</option>)}</select></label>
    <label className="text-xs text-fg-muted">Season<select className="field mt-1 w-full" value={chosenSeason} onChange={e=>{setSeason(e.target.value);setAge("");setMatch("");}}>{seasons.map(s=><option key={s}>{s}</option>)}</select></label>
    <label className="text-xs text-fg-muted">Age group / squad<select className="field mt-1 w-full" value={chosenAge} onChange={e=>{setAge(e.target.value);setMatch("");}}>{ages.map(a=><option key={a} value={a}>{a} · {allRows.filter(r=>r.season===chosenSeason&&matchesAge(r,a)).length} matches</option>)}</select></label>
    <label className="text-xs text-fg-muted">Role<select className="field mt-1 w-full" value={roleChoice} onChange={e=>{setRole(e.target.value as LabRole|"");setMetric("");}}><option value="">{detected==="keeper"?"Goalkeeper":"Outfield"} (from {position?"position":"records"})</option><option value="outfield">Outfield</option><option value="keeper">Goalkeeper</option></select></label></div>
  </header>
  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white/[0.02] px-4 py-3"><p className="max-w-2xl text-xs leading-relaxed text-fg-muted">Lab notes and manual records are saved in this browser for your admin account. Export a notebook to keep a portable copy. Existing app statistics are unchanged.</p><div className="flex flex-wrap gap-2"><Button variant="ghost" onClick={exportNotebook}><Download size={14} aria-hidden/>Export notebook</Button><label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm hover:border-accent focus-within:ring-2 focus-within:ring-accent"><Upload size={14} aria-hidden/>Import notebook<input className="sr-only" aria-label="Import lab notebook" type="file" accept="application/json,.json" onChange={e=>{const file=e.target.files?.[0];if(file)void importBook(file);e.target.value="";}}/></label></div></div>
  {(message||notebook.error)&&<p role="status" className="rounded-xl border border-warn/30 p-3 text-sm text-warn">{notebook.error||message}</p>}
  {(entries.isPending||scores.isPending)&&<p role="status" className="text-xs text-fg-muted">Loading saved goals and score corrections…</p>}
  {(entries.isError||scores.isError||prefs.isError||profile.isError)&&<p role="alert" className="text-sm text-warn">Some saved assignments, score corrections or profile details are unavailable. Treat this review as incomplete and refresh before exporting.</p>}
  {!rows.length?<section className={`${LAB_CARD} space-y-3`}><h2 className="text-lg font-semibold">No recorded appearances in this selection</h2><p className="text-sm text-fg-muted">Choose a player, season and age group with named Hudl tags. Veo currently supplies no named player statistics.</p><Link to="/player" className="text-sm text-accent">Open My Player</Link></section>:<>
  <section className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Player headlines">{cards.map(key=>{const info=LAB_METRICS.find(m=>m.key===key)!,known=rows.filter(r=>r.stats[key].value!==null),on=metric===key;return <button key={key} onClick={()=>setMetric(key)} aria-pressed={on}
    className={`relative min-w-0 overflow-hidden rounded-[1.25rem] border bg-ink-850 p-4 text-left transition hover:border-accent/50 sm:p-5 ${on?"border-accent/60 shadow-[0_0_30px_-10px_rgb(34_211_238/0.7)]":"border-line"}`}>
    <span aria-hidden className={`pointer-events-none absolute -top-16 -right-10 h-40 w-40 rounded-full blur-2xl ${on?"opacity-40":"opacity-20"}`} style={{background:OURS}}/>
    <span className="relative block text-sm font-medium text-fg-muted">{info.label}</span>
    <span className={`relative mt-3 block text-4xl font-bold tracking-tight tabular-nums sm:text-5xl ${on?"bg-gradient-to-r from-[#a5f3fc] to-[#7c5cff] bg-clip-text text-transparent":""}`}>{labNumber(aggregateCells(known.map(r=>r.stats[key]),info.percent),info.percent)}</span>
    <span className="relative mt-4 block text-[11px] text-fg-subtle">{known.length}/{rows.length} recorded appearances · explore <ArrowUpRight className="inline" size={12} aria-hidden/></span></button>;})}</section>
  <LabRecent rows={rows} metric={metric} name={name} club={club} keeper={keeper} scope={scope}/>
  <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-lg font-semibold"><BarChart3 size={18} className="text-accent" aria-hidden/>Explore the recorded performance</h2><label className="text-xs text-fg-muted">Metric<select className="field ml-2 max-w-full" value={metric} onChange={e=>setMetric(e.target.value)}>{metrics.map(m=><option key={m.key} value={m.key}>{m.label}</option>)}</select></label></div>
  <LabChart rows={rows} metric={metric} name={name} percent={metricInfo.percent}/><LabCoverage rows={rows} metric={metric} percent={metricInfo.percent}/>
  <div className="grid min-w-0 gap-5 lg:grid-cols-2"><section className={`${LAB_CARD} space-y-4`} aria-label="Personal bests and milestones"><h2 className="flex items-center gap-2 text-lg font-semibold"><Trophy size={18} className="text-accent" aria-hidden/>Personal bests & milestones</h2>
   <div className="relative overflow-hidden rounded-2xl border border-violet/40 bg-gradient-to-br from-violet/[0.14] via-ink-900/60 to-ink-900/60 p-4 shadow-[0_0_40px_-14px_rgb(124_92_255/0.5)]"><p className="flex items-center gap-2 text-xs text-fg-muted"><Sparkles size={14} className="text-violet" aria-hidden/>{lower?"Fewest":"Best"} recorded {metricInfo.label.toLowerCase()} in this selection</p><p className="mt-2 text-4xl font-bold tabular-nums">{best?labNumber(best.stats[metric].value):"—"}</p>{best?<><Link className="mt-1 block text-sm text-accent" to={clipHref(best,name,best.stats[metric].clips.find(c=>c.time_s!==null))}>{best.match.title}</Link><p className="text-xs text-fg-subtle">{SOURCE_LABELS[best.stats[metric].source]} · {lower?"fewest observed":"best observed count"}, not a quality score</p></>:<p className="text-xs text-fg-subtle">Choose a count metric with a {lower?"":"positive "}recorded value. Percentages are excluded from personal bests.</p>}</div>
   <div className={`${LAB_TILE} space-y-3`}><p className="text-xs text-fg-muted">Across the player’s cached career · {keeper?"saves":"goals"}</p><p className="text-3xl font-bold tabular-nums">{labNumber(recorded)} <span className="text-sm font-normal text-fg-muted">/ next target {next}</span></p><div role="progressbar" aria-label="Next recorded milestone" aria-valuemin={0} aria-valuemax={next} aria-valuenow={recorded??0} className="flex"><GradientBar value={recorded??0} max={next} glow/></div><p className="text-xs text-fg-subtle">{allRows.length} recorded appearances. Counts can include likely assignments, estimates and lab edits; missing matches are excluded.</p></div></section>
  <LabCompare name={name} other={other} teammates={teammates} list={comparisons} onPick={setOther}/></div>
  <section className={`${LAB_CARD} space-y-4`} aria-label="Stat evidence"><h2 className="text-lg font-semibold">Behind the number · {metricInfo.label}</h2><p className="text-xs text-fg-muted">Open a match for its evidence. Involvement clips show the team event during the player’s tag.</p><div className="grid max-h-[32rem] gap-3 overflow-y-auto sm:grid-cols-2">{rows.map(r=><Evidence key={r.match.id} row={r} name={name} metric={metric}/>)}</div></section>
  <section className={`${LAB_CARD} space-y-4`} aria-label="Match feedback"><h2 className="text-lg font-semibold">Review & record</h2><label className="block text-xs text-fg-muted">Match<select className="field mt-1 w-full" value={editRow?.match.id??""} onChange={e=>setMatch(e.target.value)}>{rows.map(r=><option key={r.match.id} value={r.match.id}>{r.match.title}</option>)}</select></label>{editRow&&<LabMatchEditor key={`${name}-${editRow.match.id}`} row={editRow} name={name} book={book} save={save} keeper={keeper}/>}</section>
  <LabGoals key={name} name={name} rows={allRows} book={book} save={save}/>
  <section className={`${LAB_CARD} space-y-5`} aria-label="Season review"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-[11px] font-semibold tracking-widest text-accent uppercase">Your season, preserved</p><h2 className="mt-1 text-xl font-semibold">{name} · {scope}</h2><p className="mt-2 text-sm text-fg-muted">{rows.length} recorded appearances. Keep a visual summary and choose moments for a season film.</p></div><Button variant="subtle" disabled={entries.isError||scores.isError||entries.isPending||scores.isPending} onClick={()=>void exportLabPng(labReviewSvg(name,scope,rows,reviewKeys)).catch(e=>setMessage(e.message))}><Download size={14} aria-hidden/>Save season card PNG</Button></div>
   <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{reviewKeys.map(key=>{const m=LAB_METRICS.find(m=>m.key===key)!;return <div key={key} className={LAB_TILE}><p className="text-xs text-fg-muted">{m.label}</p><p className="mt-2 bg-gradient-to-r from-[#a5f3fc] to-[#7c5cff] bg-clip-text text-3xl font-bold text-transparent tabular-nums">{labNumber(aggregateCells(rows.map(r=>r.stats[key]),m.percent),m.percent)}</p><p className="mt-2 text-[11px] text-fg-subtle">{rows.filter(r=>r.stats[key].value!==null).length}/{rows.length} matches · sources included on export</p></div>;})}</div>
   <details><summary className="cursor-pointer text-sm font-semibold text-accent">Choose season film moments ({scopedPicks.length} selected)</summary><p className="mt-2 text-xs text-fg-subtle">Player-tagged footage in this selection. Your choice, without an automatic quality ranking.</p><div className="mt-3 max-h-72 space-y-2 overflow-y-auto">{rows.map(r=><details className="rounded-xl border border-line bg-white/[0.02] p-3" key={r.match.id}><summary className="cursor-pointer text-sm">{r.match.title}</summary><div className="mt-2 flex flex-wrap gap-2">{candidates.filter(c=>c.row.match.id===r.match.id).map(c=><label className="inline-flex items-center gap-2 rounded-lg border border-line p-2 text-xs" key={c.key}><input type="checkbox" checked={book.picks.includes(c.key)} onChange={()=>save({...book,picks:book.picks.includes(c.key)?book.picks.filter(k=>k!==c.key):[...book.picks,c.key]})}/><Link className="text-accent" to={clipHref(r,name,c.clip)}>{Math.floor(c.clip.time_s/60)}:{String(Math.floor(c.clip.time_s%60)).padStart(2,"0")}</Link></label>)}</div></details>)}</div></details>
   <div className="flex flex-wrap gap-3"><Button variant="primary" disabled={!scopedPicks.length} onClick={reel}><Clapperboard size={15} aria-hidden/>Make season film · {scopedPicks.length} moments</Button><Link to="/report/season" className="inline-flex items-center gap-1 text-sm text-accent">Open existing team season report <ArrowUpRight size={14} aria-hidden/></Link></div>
  </section>
  </>}
  <section className={`${LAB_CARD} space-y-4`} aria-label="Data capabilities"><h2 className="text-lg font-semibold">What the data can tell us</h2><div className="grid gap-3 sm:grid-cols-3">{[["Available now","Timed tags, player actions where recorded, assigned goals and keeper records, footage and season history."],["Add through the notebook","Attempts + outcomes unlock accuracy percentages. Match positions + confirmed minutes enable per-30-minute teammate comparisons."],["Needs a different data source","Heatmaps and shot maps need pitch coordinates. Distance and speed need tracking. xG needs shot context and a validated model."]].map(([title,text])=><div key={title} className={LAB_TILE}><p className="text-sm font-semibold text-accent">{title}</p><p className="mt-2 text-xs leading-relaxed text-fg-muted">{text}</p></div>)}</div><p className="text-xs text-fg-subtle">No overall skill rating is inferred. Generic passing tags cannot establish pass accuracy; 1v1 encounters do not establish wins. Veo highlights have no named player attribution.</p></section>
 </div>;
}
