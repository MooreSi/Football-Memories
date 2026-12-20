import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useVeoLibrary, veoRequest, type VeoStatus } from "../../api/veo";
import { hudlAgeGroups, hudlRequest, useHudlLibrary, type HudlStatus } from "../../api/hudl";
import { Button } from "../ui/Button";
import { BASE, csrfToken } from "./useLabData";
import { AnalysisProgress } from "./AnalysisProgress";
import { scanPlan } from "./preAnalysis";
import { wholeMatchPlan, type PlanWindow } from "./matchIdentities";

/** App spec 1230: a whole match analysed window by window by the server, with no page open.
 *  Spec 1400: Hudl matches too (`source: "hudl"`); the server reconnects after a dropped transfer. */
type WholeQueue = { match_id: string; title: string; windows: PlanWindow[]; next: number; phase: string; stop: boolean; message: string };
const WHOLE_ACTIVE = ["waiting", "preparing", "analysing"];
/** Spec 1220's page-driven queue; removed so no page drives a match the server now runs. */
const OLD_WHOLE_KEY = "video-lab-whole-match";
async function wholeRequest(path: string, body?: unknown): Promise<WholeQueue | null> {
  const init: RequestInit = { credentials: "same-origin", cache: "no-store" };
  if (body !== undefined) Object.assign(init, { method: "POST", headers: { "Content-Type": "application/json", "X-CSRF-Token": await csrfToken() }, body: JSON.stringify(body) });
  const response = await fetch(BASE + path, init);
  const data = await response.json().catch(() => ({})) as WholeQueue | { detail?: string } | null;
  if (!response.ok) throw new Error((data as { detail?: string } | null)?.detail || "The whole match could not be started.");
  const q = data as WholeQueue | null;
  return q && Array.isArray(q.windows) && typeof q.phase === "string" && typeof q.title === "string" ? q : null;
}

type Status = (VeoStatus | HudlStatus) & { analysis_ticket?: string | null; progress?: { fraction?: number } | null };
type Source = "veo" | "hudl";
type Choice = { id: string; title: string; available: boolean; duration_s?: number | null; halves?: number[][] };
/** Owner request 2026-11-26: Hudl games of this season's U11 team, kept in their own group. */
export const HUDL_AGE = "U11", HUDL_SEASON = "2026/27";
/** Owner decision 024 (2026-11-29): Hudl games with this angle are listed too (spec 920). */
const WIDE_ANGLE = "ExtraWideTactical";
const HUDL_PREFIX = "hudl:";
/** Uses the same permission-guarded helpers and serialized source operations as the library. */
export function VeoAnalysisPicker({busy,onQueued}:{busy:boolean;onQueued:(id:string)=>void}) {
  const library=useVeoLibrary(), hudlLibrary=useHudlLibrary();
  const veoMatches:Choice[]=Array.isArray(library.data)?library.data:[];
  const hudlAll=(Array.isArray(hudlLibrary.data)?hudlLibrary.data:[]).filter(m=>m.source!=="veo");
  const inSeason=(m:(typeof hudlAll)[number])=>m.season_label===HUDL_SEASON && hudlAgeGroups(m).includes(HUDL_AGE);
  const choice=(m:(typeof hudlAll)[number]):Choice=>({id:m.id,title:m.title,available:true,duration_s:m.duration_s});
  const hudlMatches:Choice[]=hudlAll.filter(inSeason).map(choice);
  const wideMatches:Choice[]=hudlAll.filter(m=>!inSeason(m) && !!m.angles?.includes(WIDE_ANGLE)).map(choice);
  const [selected,setMatch]=useState("");
  const source:Source=selected.startsWith(HUDL_PREFIX)?"hudl":"veo";
  const match=source==="hudl"?selected.slice(HUDL_PREFIX.length):selected;
  const matches=source==="hudl"?[...hudlMatches,...wideMatches]:veoMatches;
  const [minutes,setMinutes]=useState("10"),[start,setStart]=useState("0");
  // Spec 880: Veo's panorama and calibration with the window. Ticked by default (owner decision 020,
  // answered 29 Nov 2026); untick for a follow-cam-only window.
  const [wholePitch,setWholePitch]=useState(true);
  const [pending,setPending]=useState<{match:string;source:Source;serial:number}|null>(null),[preWindow,setPreWindow]=useState<{start_s:number;duration_s:number}|null>(null),[error,setError]=useState("");
  const importing=useRef(false);
  const [importStage,setImportStage]=useState(false);
  const status=useQuery({queryKey:["video-lab-veo-preparation",pending],enabled:!!pending,retry:false,queryFn:()=>pending?.source==="hudl"?hudlRequest<Status>("/account"):veoRequest<Status>("/account"),refetchInterval:1500,refetchIntervalInBackground:true});  // a hidden tab still moves a whole match on (12 Dec 2026)
  const chosen=matches.find(m=>m.id===match),duration=Number(minutes)*60,offset=Number(start)*60;
  const valid=chosen?.available && Number.isInteger(Number(minutes)) && duration>=60 && duration<=600 && Number.isFinite(offset) && offset>=0 && (!chosen.duration_s || offset+duration<=chosen.duration_s+0.1);
  const blockedReason=busy ? "Another analysis is queued or running. This button will unlock automatically when it finishes."
    : chosen?.available && !valid ? (chosen.duration_s && offset+duration>chosen.duration_s+0.1
      ? "The selected window ends after this match. Choose an earlier start or fewer minutes."
      : "Choose a start of zero or later and 1–10 whole minutes to analyse.") : "";
  const plan=chosen?.available ? scanPlan(chosen.duration_s, chosen.halves) : null;
  const clock=(s:number)=>`${Math.floor(s/60)}:${String(Math.round(s%60)).padStart(2,"0")}`;
  useEffect(()=>{localStorage.removeItem(OLD_WHOLE_KEY);},[]);
  const wholeState=useQuery({queryKey:["video-lab-whole-match"],retry:false,queryFn:()=>wholeRequest("/whole-match"),refetchInterval:q=>WHOLE_ACTIVE.includes(q.state.data?.phase??"")?5000:false,refetchIntervalInBackground:true});
  const whole=wholeState.data??null, wholeActive=!!whole&&WHOLE_ACTIVE.includes(whole.phase);
  const wholeStart=useMutation({mutationFn:(plan:{match_id:string;title:string;source?:Source;windows:PlanWindow[]})=>wholeRequest("/whole-match",plan),onSuccess:q=>{wholeState.refetch();if(q)setError("");},onError:e=>setError(e.message)});
  const wholeStop=useMutation({mutationFn:()=>wholeRequest("/whole-match/stop",{}),onSuccess:()=>wholeState.refetch(),onError:e=>setError(e.message)});
  const begin=useMutation({mutationFn:(window:{start_s:number;duration_s:number})=>{
    const body={action:"analysis",match_id:match,...window,...(source==="veo"&&wholePitch?{panorama:true}:{})};
    return source==="hudl"?hudlRequest("/account/action",body):veoRequest("/action",body);
  },onSuccess:()=>{ importing.current=false;setPending({match,source,serial:Date.now()});setError(""); },onError:e=>setError(e.message)});
  // Spec 1400: a Hudl match is planned over its whole recording (the picker has no Hudl halves).
  const wholePlan=chosen?.available?wholeMatchPlan(chosen.duration_s,source==="veo"?chosen.halves:null):[];
  useEffect(()=>{
    const current=status.data;
    if(!pending || importing.current || !current || current.busy) return;
    if(current.state==="error") {setError(current.message);setPending(null);return;}
    const imported=pending.source;
    if(current.state!=="done" || current.match_id!==pending.match || !current.analysis_ticket) return;
    importing.current=true;
    setImportStage(true);
    void (async()=>{
      try {
        const response=await fetch(BASE+(imported==="hudl"?"/hudl-jobs":"/veo-jobs"),{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json","X-CSRF-Token":await csrfToken()},body:JSON.stringify({ticket:current.analysis_ticket})});
        if(!response.ok) throw new Error(response.status===409?"Another analysis is running, or the clip could not be verified. Retry when it finishes.":"The clip could not be added to Video Lab.");
        onQueued((await response.json() as {id:string}).id);
      } catch(e) {setError(e instanceof Error?e.message:"Clip import failed.");}
      finally {setPending(null);setImportStage(false);}
    })();
  },[pending,status.data,onQueued]);
  return <section className="panel space-y-3 p-4" aria-label="Analyse a Match">
    <h2 className="font-semibold">Analyse a Match</h2>
    <div className="flex flex-wrap items-end gap-3">
      <label className="min-w-0 basis-full flex-1 text-sm sm:basis-0">Match{library.isPending && !hudlMatches.length && !wideMatches.length ? <p className="mt-1 text-xs text-fg-muted">Loading cached matches…</p> : <select className="mt-1 block w-full min-w-0 rounded-lg border border-line bg-ink-900 p-2" value={selected} disabled={!!pending||begin.isPending} onChange={e=>setMatch(e.target.value)}>
        <option value="">Choose a match…</option>
        {veoMatches.length>0 && <optgroup label="Veo">{veoMatches.map(m=><option key={m.id} value={m.id} disabled={!m.available}>{m.title}{!m.available?" · unavailable":""}</option>)}</optgroup>}
        {hudlMatches.length>0 && <optgroup label={`Hudl · ${HUDL_AGE} ${HUDL_SEASON}`}>{hudlMatches.map(m=><option key={m.id} value={HUDL_PREFIX+m.id}>{m.title}</option>)}</optgroup>}
        {wideMatches.length>0 && <optgroup label="Hudl · extra-wide angle">{wideMatches.map(m=><option key={m.id} value={HUDL_PREFIX+m.id}>{m.title}</option>)}</optgroup>}
      </select>}</label>
      <label className="text-sm">Start minute<input type="number" min={0} step={1} value={start} onChange={e=>setStart(e.target.value)} disabled={!!pending} className="mt-1 block w-24 rounded-lg border border-line bg-ink-900 p-2"/></label>
      <label className="text-sm">Minutes to analyse<input type="number" min={1} max={10} step={1} value={minutes} onChange={e=>setMinutes(e.target.value)} disabled={!!pending} className="mt-1 block w-24 rounded-lg border border-line bg-ink-900 p-2"/></label>
      <Button variant="primary" aria-describedby={blockedReason ? "veo-analysis-blocked" : undefined} disabled={!valid||busy||!!pending||begin.isPending||wholeActive} onClick={()=>{setPreWindow(null);begin.mutate({start_s:offset,duration_s:duration});}}>{pending&&!preWindow?"Preparing clip…":begin.isPending?"Starting…":"Analyse selected match"}</Button>
      {!!match && <Button aria-describedby="whole-match-plan" disabled={!wholePlan.length||busy||!!pending||begin.isPending||wholeActive||wholeStart.isPending} onClick={()=>{if(!chosen)return;wholeStart.mutate({match_id:match,title:chosen.title,...(source==="hudl"?{source}:{}),windows:wholePlan});}}>Analyse whole match</Button>}
      <Button aria-describedby="pre-analysis-plan" disabled={!plan||busy||!!pending||begin.isPending} onClick={()=>{if(!plan)return;const w={start_s:plan.start_s,duration_s:plan.duration_s};setPreWindow(w);begin.mutate(w);}}>{(pending||begin.isPending)&&preWindow?`Pre-analysing ${clock(preWindow.start_s)}–${clock(preWindow.start_s+preWindow.duration_s)}…`:"Pre-analysis"}</Button>
    </div>
    {source==="veo" && !!match && <label className="flex flex-wrap items-center gap-2 text-sm"><input type="checkbox" checked={wholePitch} disabled={!!pending} onChange={e=>setWholePitch(e.target.checked)}/>Whole pitch (Veo panorama)
      <span className="text-xs text-fg-muted">Everyone on the pitch with exact positions from Veo's own calibration. About 0.6 GB more read from Veo and about three times the detection time per window.</span></label>}
    <p className="text-xs text-fg-muted">Choose 1–10 minutes anywhere in the match. Only the selected footage is fetched, plus the video index and a small seeking buffer; an existing saved match is reused. The lab prepares camera tracking and multiple player views.</p>
    {wholePlan.length>0 && !wholeActive && <p id="whole-match-plan" className="text-xs text-fg-muted">Analyse whole match runs {wholePlan.length} {source==="veo"?"whole-pitch ":""}windows of up to ten minutes ({wholePlan.map(w=>clock(w.start_s)).join(", ")}), overlapping by 12 s, one after another. Each takes the usual time for a window, so a match is an overnight job. The server runs it: you can close this page or lock your phone.{source==="hudl"?" If Hudl drops the connection, the server reconnects and carries on; a Hudl sign-in check stops it for you.":""}</p>}
    {whole && <div role="status" aria-label="Whole match progress" className="flex flex-wrap items-center gap-2 text-sm"><span className="font-medium">{whole.title}:</span><span>{whole.message}</span>{wholeActive && <span className="text-fg-muted">Read shirt numbers on each window, then build the match players from any window.</span>}{wholeActive && !whole.stop && <Button disabled={wholeStop.isPending} onClick={()=>wholeStop.mutate()}>Stop after this window</Button>}</div>}
    {plan && <p id="pre-analysis-plan" className="text-xs text-fg-muted">Pre-analysis scans {clock(plan.start_s)}–{clock(plan.start_s+plan.duration_s)}: {plan.reason} It builds the stitched pitch, outline and bird's-eye, and finds people, the ball and look-alike groups; the run then shows a pre-analysis check.</p>}
    {blockedReason && <p id="veo-analysis-blocked" role="status" className="text-sm text-fg-muted">{blockedReason}</p>}
    {library.isError && <p className="text-sm text-warn">Veo library unavailable. Check Connections and refresh your Veo matches.</p>}
    {source==="hudl" && !!match && <p className="text-xs text-fg-muted">Hudl games open the match stream in the helper and fetch only the segments covering this window; nothing is saved to your downloads. Where Hudl has its extra-wide angle, the window comes from that angle.</p>}
    {!!pending && <AnalysisProgress label={importStage ? "Adding clip to Video Lab" : "Preparing analysis clip"} fraction={importStage ? null : status.data?.progress?.fraction} detail={importStage ? "Transferring and verifying the selected clip…" : status.data?.message || "Connecting to the selected footage…"} />}
    {(error||status.isError) && <p role="alert" className="text-sm text-warn">{error||"Could not check the clip preparation. Reopen the page and retry."}</p>}
  </section>;
}
