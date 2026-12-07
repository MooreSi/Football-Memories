import {useMemo,useRef,useState,type ReactNode} from "react";
import {Button} from "../ui/Button";
import {BoundaryLayer} from "./BoundaryEditor";
import {BirdEyeEditor} from "./BirdEyeEditor";
import {farSideUp,groundCalibration,toBird,type GroundCalibration} from "./atlasGeometry";
import {groundOutline,groundStartBoundary,levelCalibration,rayMidpoint} from "./levelGround";
import {validBoundary} from "./boundary";
import {MarkLayer,PAD} from "./MarkLayer";
import {DEFAULT_CORNERS} from "./PitchPanel";
import {BASE,csrfToken} from "./useLabData";
import type {Panorama,PanoramaReview} from "./panorama";
import type {Corners} from "./pitch";
const inside=(p:Corners)=>validBoundary(p)&&p.every(v=>v.every(n=>n>=0&&n<=1));
/** `veo` (app spec 910): a whole-pitch Veo run. The picture is Veo's whole-pitch view, Veo's calibration is
 * the bird's-eye plan in metres, and there is nothing to rebuild from the follow-cam. */
type VeoPicture={src:string|null;ground:GroundCalibration|null;picture:ReactNode;goals?:Corners|null};
/** `fromGoals` (spec 1060): the outline and halfway line from four goal contacts, as the lab builds them
 * (decisions.labGoalOutline), or null when they cannot be one game's two goals. */
type FromGoals=(posts:Corners)=>{points:Corners;halfway:Corners}|null;
export function AtlasReview({jobId,sourceHash,data,review,onAccept,onQueued,veo,fromGoals}:{jobId:string;sourceHash:string;data:Panorama;review?:PanoramaReview|null;onAccept:(r:PanoramaReview|null)=>void;onQueued:(id:string)=>void;veo?:VeoPicture;fromGoals?:FromGoals}){
 const accepted=review?.accepted&&review.panorama_id===data.panorama_id?review:null;
 const [draft,setDraft]=useState<Corners|null>(null),[mode,setMode]=useState<"boundary"|"goals"|"corners"|"halfway"|null>(null),[selected,setSelected]=useState(0);
 const initialGoals=useMemo(()=>{const g=data.selected_goals??[];return accepted?.goal_posts??(g.length===2?[...g[0].posts,...[...g[1].posts].reverse()]:null);},[accepted,data]);
 const [goalDraft,setGoalDraft]=useState<Corners|null>(null),[cornerDraft,setCornerDraft]=useState<Corners|null>(null);
 const [goalsConfirmed,setGoalsConfirmed]=useState(!!accepted?.goals_confirmed),[cornersConfirmed,setCornersConfirmed]=useState(!!accepted?.corners);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[goalNote,setGoalNote]=useState("");
 // Zoom (1x to 8x) for placing handles precisely on a wide picture; drag the picture to look around.
 const [zoom,setZoom]=useState(1),frame=useRef<HTMLDivElement>(null),pan=useRef<{x:number;y:number;left:number;top:number;on:boolean}|null>(null);
 const zoomTo=(next:number)=>{
  const z=Math.min(8,Math.max(1,next)),f=frame.current;
  if(z===zoom)return;
  // Keep the middle of what you are looking at in the middle.
  const cx=f?.scrollWidth?(f.scrollLeft+f.clientWidth/2)/f.scrollWidth:.5,cy=f?.scrollHeight?(f.scrollTop+f.clientHeight/2)/f.scrollHeight:.5;
  setZoom(z);
  requestAnimationFrame(()=>{const g=frame.current;if(!g)return;g.scrollLeft=cx*g.scrollWidth-g.clientWidth/2;g.scrollTop=cy*g.scrollHeight-g.clientHeight/2;});
 };
 // Halfway line: splits the two halves (team halves, later distance/speed metrics).
 const [halfwayDraft,setHalfwayDraft]=useState<Corners|null>(null);
 const halfway=halfwayDraft??accepted?.halfway??data.pitch_outline?.halfway??null;
 const points=draft??accepted?.points??data.suggested_boundary,goals=goalDraft??initialGoals,corners=cornerDraft??accepted?.corners??null;
 // A goal end is covered when its goal line was actually found in the filmed markings
 // (sides: near, right end, far, left end). Goal detections alone pick up spare goals.
 const unseen=data.pitch_outline?.method==="painted_lines"?data.pitch_outline.unseen_sides:undefined;
 // The lab's outline from the two goals (decisions.labPanorama): equal halves and equal width either side of the goals.
 const goalOutline=data.pitch_outline?.method==="goal_symmetric"?data.pitch_outline:null;
 const sameOutline=!!accepted&&accepted.points.length===data.suggested_boundary.length&&accepted.points.every((p,i)=>Math.hypot(p[0]-data.suggested_boundary[i][0],p[1]-data.suggested_boundary[i][1])<1e-6);
 const goalText=goalOutline?`${goalOutline.marked?"Outline from the goals you marked":"Automatic outline from the two goals"}: the goal lines run through the goals, the kick-off spot is half way between them, the halfway line is square through it, and the pitch is equally wide either side of the goals. Width from the ${goalOutline.format?`${goalOutline.format} shape (age group in the title)`:"pitch size"}${goalOutline.size?`, ${goalOutline.size.length_m} x ${goalOutline.size.width_m} m`:""}${goalOutline.widened?", widened to the play":""}. Painted lines were not used: they can belong to a bigger pitch the game is laid inside. It holds ${Math.round((goalOutline.play??0)*100)}% of play${goalOutline.painted_play!=null?` (painted-line outline ${Math.round(goalOutline.painted_play*100)}%)`:""}.`:"";
 const missing=unseen?.length===4?[unseen[3]?"left":null,unseen[1]?"right":null].filter(Boolean):null;
 const coverage=missing?(missing.length?`The ${missing.join(" and ")} goal end was not filmed in this analysed window, so the outline there is estimated. Use a longer analysis window that pans to ${missing.length>1?"both goals":"that goal"} for whole-pitch coverage.`:"Both goal ends filmed · check the outline before accepting"):goals?"Both goal ends located · candidates need review":"Goal-end coverage incomplete · locate both goals before claiming full pitch coverage";
 // Confirmed physical corners give metres. Otherwise the plan comes from the camera's level
 // horizon; goal contacts are only a last resort for a camera that never pans. The base
 // boundary (not the draft) turns the view, so it stays still while handles move.
 const base=accepted?.points??data.suggested_boundary;
 const ground=veo?.ground;
 const level=useMemo(()=>veo?ground??null:levelCalibration(data,base),[data,base,veo,ground]),levelWide=useMemo(()=>veo?null:levelCalibration(data,base,{wide:true}),[data,base,veo]);
 // Corner and goal fits are turned far side up for display only (farSideUp), so confirming the
 // corners does not flip the bird's-eye view.
 // A whole-pitch Veo run keeps Veo's plan in metres (your corners are drawn on it), so the view never jumps.
 const calibration=useMemo(()=>{if(veo&&level)return level;if(cornersConfirmed&&corners){const c=groundCalibration(data,corners,null);if(c)return farSideUp(c);}if(level)return level;const c=groundCalibration(data,null,goals);if(!c)return null;return farSideUp(c.kind==="goals"&&!goalDraft&&!accepted?.goal_posts&&data.birdseye?{...c,bounds:data.birdseye.bounds as [number,number,number,number]}:c);},[data,cornersConfirmed,corners,goals,goalDraft,accepted,level,veo]);
 const outline=(p:Corners)=>groundOutline(data,p);
 const edge=(a:[number,number],b:[number,number])=>[...groundOutline(data,[a,b]).slice(0,16),b];
 const grounded=calibration?.kind!=="camera"||toBird(data,calibration,points).every(p=>p.every(Number.isFinite));
 const valid=inside(points)&&grounded&&(!cornersConfirmed||(!!corners&&inside(corners)))&&(!goalsConfirmed||(!!goals&&goals.length===4&&goals.every(p=>p.every(n=>n>=0&&n<=1))));
 const src=veo?veo.src:`${BASE}/jobs/${jobId}/files/pitch_atlas.jpg`;
 const begin=(next:typeof mode)=>{if(next==="halfway"){setHalfwayDraft(halfway??[[.5,.3],[.5,.9]]);setSelected(0);setMode(next);return;}setDraft(points.length>=3?points:(calibration&&groundStartBoundary(data,calibration))??DEFAULT_CORNERS);setSelected(0);setMode(next);if(next==="corners")setCornerDraft(corners??(veo&&data.suggested_boundary.length===4?data.suggested_boundary:DEFAULT_CORNERS));if(next==="goals")setGoalDraft(goals??veo?.goals??[[.1,.8],[.15,.6],[.85,.6],[.9,.8]]);};
 async function rebuild(){setBusy(true);setError("");try{const r=await fetch(`${BASE}/jobs/${jobId}/track-camera`,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json","X-CSRF-Token":await csrfToken()},body:JSON.stringify({source_sha256:sourceHash})});if(!r.ok)throw new Error("The pitch could not be rebuilt. Wait for any current analysis to finish, then retry.");onQueued((await r.json() as {id:string}).id);}catch(e){setError(e instanceof Error?e.message:"Preparation failed.");}finally{setBusy(false);}}
 return <section className="panel min-w-0 space-y-3 p-3" aria-label="Stitched pitch review">
  <div className="flex flex-wrap justify-between gap-2"><h2 className="font-semibold">Whole-pitch calibration</h2><span className="text-xs text-fg-muted">{accepted?"Accepted · applied to registered views":veo?"Veo's calibration · review before accepting":"Automatic proposal · review before accepting"}</span></div>
  <p className="text-sm text-fg-muted">{veo?"Veo's fixed whole-pitch camera sees the whole pitch in one picture, so nothing is stitched from the follow-cam. Veo's own calibration is the starting outline: check both goal ends, the touchlines and the halfway line against the paint, correct them, then accept once for every moment of this run.":"A full-duration pan preserves the left, middle and right views. Check both goal ends and the touchlines, then accept one boundary for every registered moment in this analysed video."}</p>
  <p className="text-sm">{veo?"Veo's calibration proposed · check it against the painted lines before accepting":coverage}</p>
  {veo?.picture}
  {goalOutline&&<div className="space-y-2 rounded-lg border border-line p-2 text-sm" aria-label="Outline from the goals">
   <p>{goalText}</p>
   {accepted&&!sameOutline&&<Button onClick={()=>{setDraft(data.suggested_boundary);setHalfwayDraft(goalOutline.halfway??null);setMode(null);}}>Use the outline from the goals</Button>}
  </div>}
  <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted" aria-label="Picture zoom" role="group">
   <Button aria-label="Zoom out" disabled={zoom<=1} onClick={()=>zoomTo(zoom/2)}>−</Button>
   <span className="tabular-nums">{zoom}×</span>
   <Button aria-label="Zoom in" disabled={zoom>=8} onClick={()=>zoomTo(zoom*2)}>+</Button>
   {zoom>1&&<><Button onClick={()=>zoomTo(1)}>Fit</Button><span>Drag the picture to look around.</span></>}
  </div>
  <div ref={frame} className="relative overflow-auto rounded-lg bg-black" style={{aspectRatio:`${data.width}/${data.height}`}}>
  <div role="group" aria-label={`Pitch picture, ${zoom}× zoom`} className={`relative ${zoom>1?"cursor-grab":""}`} style={{width:`${zoom*100}%`,aspectRatio:`${data.width}/${data.height}`}}
   onPointerDown={e=>{const f=frame.current;if(zoom===1||!f||(e.target as Element).getAttribute("role")==="slider")return;pan.current={x:e.clientX,y:e.clientY,left:f.scrollLeft,top:f.scrollTop,on:false};}}
   onPointerMove={e=>{const p=pan.current,f=frame.current;if(!p||!f)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;
    // A click (or double-click on an edge) is not a pan: start only after a few pixels.
    if(!p.on){if(Math.hypot(dx,dy)<4)return;p.on=true;e.currentTarget.setPointerCapture(e.pointerId);}
    f.scrollLeft=p.left-dx;f.scrollTop=p.top-dy;}}
   onPointerUp={()=>{pan.current=null;}} onPointerCancel={()=>{pan.current=null;}}>
   {src?<img src={src} alt={veo?"Whole-pitch view":"Complete pitch panorama"} className="block h-full w-full object-contain" style={mode?{transform:`scale(${1-2*PAD})`}:undefined}/>:<p className="absolute inset-0 flex items-center justify-center text-sm text-fg-muted">Reading the whole-pitch picture…</p>}
   {mode==="boundary"?<BoundaryLayer zoom={zoom} points={points} onChange={setDraft} selected={selected} onSelect={setSelected} edge={edge}/>:mode==="halfway"&&halfway?<BoundaryLayer name="Halfway line end" zoom={zoom} points={halfway} selected={selected} onSelect={setSelected} onChange={p=>{if(p.length===2)setHalfwayDraft(p);}} edge={edge}/>:mode==="corners"&&corners?<MarkLayer zoom={zoom} corners={corners} onChange={p=>{setCornerDraft(p);setCornersConfirmed(false);}}/>:mode==="goals"&&goals?<BoundaryLayer zoom={zoom} points={goals} selected={selected} onSelect={setSelected} onChange={p=>{if(p.length===4){setGoalDraft(p);setGoalsConfirmed(false);}}}/>:<svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1 1" preserveAspectRatio="none" aria-label="Panoramic boundary"><polygon points={outline(points).map(p=>p.join(",")).join(" ")} fill="#22c55e" fillOpacity={.08} stroke="#22c55e" strokeWidth={.003/zoom}/>{halfway&&<polyline points={edge(halfway[0],halfway[1]).map(p=>p.join(",")).join(" ")} fill="none" stroke="#f59e0b" strokeWidth={.003/zoom} strokeDasharray={`${.01/zoom} ${.006/zoom}`} aria-label="Halfway line"/>}{goals?.map(([x,y],i)=><circle key={i} cx={x} cy={y} r={.005/zoom} fill="#38bdf8"><title>Goal ground contact {i+1}</title></circle>)}</svg>}
  </div>
  </div>
  {mode==="goals"&&<p className="text-xs text-fg-muted">Place 1 and 2 at the left goal’s near and far post ground contacts; 3 and 4 at the right goal’s far and near contacts. Use the bottom of each post, not the crossbar. Candidates may include spare goals.</p>}
  {mode==="halfway"&&<p className="text-xs text-fg-muted">Drag the two ends onto the halfway line where it meets each touchline, on the picture or on the bird's-eye view. It splits the pitch into the two teams' halves.</p>}
  {mode==="corners"&&<p className="text-xs text-fg-muted">Mark near-left, near-right, far-right and far-left physical pitch corners. Leave confirmation off if any corner is unseen.</p>}
  <BirdEyeEditor data={data} src={src} calibration={calibration} halfway={halfway} goals={goals} corners={corners} wide={calibration===level?levelWide:null} points={points} editing={mode==="boundary"} onChange={setDraft} onHalfway={mode==="halfway"?setHalfwayDraft:undefined}/>
  <div className="flex flex-wrap gap-2"><Button onClick={()=>begin("boundary")}>Edit linked boundary</Button><Button onClick={()=>begin("goals")}>Correct goal ground contacts</Button><Button onClick={()=>begin("corners")}>Mark physical pitch corners</Button><Button onClick={()=>begin("halfway")}>{halfway?"Edit halfway line":"Add halfway line"}</Button></div>
  {mode==="boundary"&&<div className="flex flex-wrap gap-2"><Button disabled={points.length>=32} onClick={()=>{const p=[...points];p.splice(selected+1,0,rayMidpoint(data,points[selected],points[(selected+1)%points.length]));setDraft(p);setSelected(selected+1);}}>Add boundary point</Button><Button disabled={points.length<=3} onClick={()=>{setDraft(points.filter((_,i)=>i!==selected));setSelected(Math.max(0,selected-1));}}>Remove boundary point</Button></div>}
  {goals&&<label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={goalsConfirmed} onChange={e=>{setGoalsConfirmed(e.target.checked);setGoalNote("");}}/>I checked both goals and all four post ground contacts</label>}
  {goals&&goalsConfirmed&&fromGoals&&<div className="flex flex-wrap items-center gap-2"><Button onClick={()=>{const built=fromGoals(goals);if(!built){setGoalNote("These four contacts do not make one game's two goals (too close together, or one goal far bigger than the other). Check each post's ground contact.");return;}setDraft(built.points);setHalfwayDraft(built.halfway);setMode(null);setGoalNote("");}}>Build the outline from these goals</Button><span className="text-xs text-fg-muted">Goal lines through your goals, halfway between them, equal width either side. Accept to keep it.</span></div>}
  {goalNote&&<p role="alert" className="text-sm text-warn">{goalNote}</p>}
  {corners&&<label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={cornersConfirmed} onChange={e=>setCornersConfirmed(e.target.checked)}/>I checked all four physical corners; use them for metre calibration</label>}
  {!valid&&<p role="alert" className="text-sm text-warn">{grounded?"Keep distinct boundary points inside the panorama without crossing edges.":"A boundary point is above the horizon. Move every point onto the ground."}</p>}
  <div className="flex flex-wrap gap-2"><Button variant="primary" disabled={!valid||busy} onClick={()=>{onAccept({panorama_id:data.panorama_id,points,corners:cornersConfirmed?corners:null,goal_posts:goals,goals_confirmed:goalsConfirmed,halfway,accepted:true});setMode(null);setDraft(null);setHalfwayDraft(null);}}>Accept pitch calibration</Button>{mode&&<Button onClick={()=>{setMode(null);setDraft(null);setGoalDraft(null);setCornerDraft(null);setHalfwayDraft(null);setGoalsConfirmed(!!accepted?.goals_confirmed);setCornersConfirmed(!!accepted?.corners);}}>Cancel pitch edit</Button>}{accepted&&<Button onClick={()=>onAccept(null)}>{veo?"Go back to Veo's calibration":"Stop using panorama"}</Button>}{!veo&&<Button disabled={busy} onClick={()=>void rebuild()}>{busy?"Starting…":"Rebuild complete pitch"}</Button>}</div>
  {veo?<p className="text-xs text-fg-muted">Black areas are outside the whole-pitch camera's view. If players hide a corner or a goal post, use the picture at another moment. Confirmed corners replace Veo's calibration for metres; choose the real pitch size on the pitch map.</p>:<>
  <p className="text-xs text-fg-muted">Unseen ground stays black; unmatched views remain uncalibrated. The goal-guided outline is a starting estimate; check touchlines and spare goals. Its width is approximate when both touchlines cannot be recovered. Goal-based shape is relative, not metres. Goal proposals are reusable landmarks and require confirmation.</p>
  <a className="text-xs underline" href={`${BASE}/jobs/${jobId}/files/goal_posts.json`} download>Download goalpost observations</a></>}
  {error&&<p role="alert" className="text-sm text-warn">{error}</p>}
 </section>;
}
