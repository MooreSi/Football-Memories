import {useEffect,useMemo,useRef,useState} from "react";
import {BoundaryLayer} from "./BoundaryEditor";
import {PAD} from "./MarkLayer";
import {applyRay,applyBirdEdit,fitBirdBoundary,toBird,rayPanorama,type GroundCalibration} from "./atlasGeometry";
import type {Panorama} from "./panorama";
import type {Corners} from "./pitch";

/** Samples real atlas pixels through the shared ground calibration. Empty coverage stays black. */
const CORNER_NAMES=["Near-left corner","Near-right corner","Far-right corner","Far-left corner"];
/** `onHalfway`: while the halfway line is being edited, its two ends are handles here too (owner, 7 December 2026). */
export function BirdEyeEditor({data,src,calibration:baseCalibration,wide,halfway,goals,corners,points,editing,onChange,onHalfway}:{data:Panorama;src:string|null;calibration:GroundCalibration|null;wide?:GroundCalibration|null;halfway?:Corners|null;goals?:Corners|null;corners?:Corners|null;points:Corners;editing:boolean;onChange:(p:Corners)=>void;onHalfway?:(p:Corners)=>void}){
 const [fit,setFit]=useState(false);
 const camera=baseCalibration?.kind==="camera";
 const calibration=useMemo(()=>!baseCalibration||!fit?baseCalibration:camera?wide??baseCalibration:fitBirdBoundary(data,baseCalibration,data.suggested_boundary),[baseCalibration,wide,camera,fit,data]);
 const canvas=useRef<HTMLCanvasElement>(null),[pixels,setPixels]=useState<ImageData|null>(null),[selected,setSelected]=useState(0);
 useEffect(()=>{if(!src){setPixels(null);return;}let alive=true;const image=new Image();image.onload=()=>{if(!alive)return;const c=document.createElement("canvas");c.width=image.naturalWidth;c.height=image.naturalHeight;const ctx=c.getContext("2d",{willReadFrequently:true});if(!ctx)return;ctx.drawImage(image,0,0);setPixels(ctx.getImageData(0,0,c.width,c.height));};image.src=src;return()=>{alive=false;};},[src]);
 useEffect(()=>{
  if(!pixels||!calibration||!canvas.current)return;
  const ctx=canvas.current.getContext("2d");if(!ctx)return;
  const timer=setTimeout(()=>{
   const w=720,h=450,out=ctx.createImageData(w,h),c=calibration,[l,t,r,b]=c.bounds;
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let ray=applyRay(c.inverse,[l+x/(w-1)*(r-l),t+y/(h-1)*(b-t),1]);
    if(ray.reduce((s,v,i)=>s+v*c.normal[i],0)<0)ray=ray.map(v=>-v);
    const [u,v]=rayPanorama(data,ray),i=(y*w+x)*4;out.data[i+3]=255;
    if(!Number.isFinite(u)||!Number.isFinite(v)||u<0||u>1||v<0||v>1)continue;
    const j=(Math.round(v*(pixels.height-1))*pixels.width+Math.round(u*(pixels.width-1)))*4;
    out.data[i]=pixels.data[j];out.data[i+1]=pixels.data[j+1];out.data[i+2]=pixels.data[j+2];
   }
   ctx.putImageData(out,0,0);
  },70);return()=>clearTimeout(timer);
 },[pixels,calibration,data]);
 const bird=calibration?toBird(data,calibration,points):[];
 const half=calibration&&halfway?.length===2?toBird(data,calibration,halfway):null;
 const halfwayHandles=!!(onHalfway&&calibration&&halfway&&half?.every(p=>p.every(Number.isFinite)));
 const scaled=editing||halfwayHandles;
 // The same goal post feet and pitch corners as the panorama, through the same calibration.
 // A point with no ground position (above a camera-level horizon) is left out.
 // Corners are squares so they do not read as the round boundary handles while editing.
 const marks=calibration?[...(goals?.length===4?toBird(data,calibration,goals).map((p,i)=>({p,name:`Goal ground contact ${i+1}`,corner:false})):[]),...(corners?.length===4?toBird(data,calibration,corners).map((p,i)=>({p,name:CORNER_NAMES[i],corner:true})):[])].filter(m=>m.p.every(Number.isFinite)):[];
 // App spec 910: Veo's own pitch lines, in its metres (far touchline at the top), on Veo's plan.
 const veo=calibration?.veo,[bl,bt,br,bb]=calibration?.bounds??[0,0,1,1];
 const birdX=(x:number)=>(x-bl)/(br-bl),birdY=(y:number)=>(y-bt)/(bb-bt);
 const key=[marks.some(m=>!m.corner)?" Blue dots are the goal post feet.":"",marks.some(m=>m.corner)?" Green squares are the marked pitch corners.":""].join("");
 return <section className="min-w-0 space-y-2" aria-label="Bird’s-eye boundary editor">
  <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">Bird’s-eye view</h3><span className="text-xs text-fg-muted">{calibration?.kind==="corners"?"Corner-calibrated":veo?"Veo's calibration · metres":camera?"Camera-level plan · relative scale":"Goal-based estimate · check ground contacts"}</span></div>
  {!baseCalibration?.veo&&<button className="text-xs underline" onClick={()=>setFit(!fit)}>{camera?(fit?"Fit boundary":"Show all observed ground"):fit?"Focus on goal area":"Fit whole boundary"}</button>}
  <div className="relative overflow-hidden rounded-lg bg-black" style={{aspectRatio:"8/5"}}>
   <canvas ref={canvas} width={720} height={450} role="img" aria-label="Bird’s-eye pitch" className="block h-full w-full" style={scaled?{transform:`scale(${1-2*PAD})`}:undefined}/>
   {calibration&&bird.every(p=>p.every(Number.isFinite))&&(editing?<BoundaryLayer points={bird} selected={selected} onSelect={setSelected} onChange={p=>onChange(applyBirdEdit(data,calibration,points,p))}/>:<svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1 1" preserveAspectRatio="none" style={scaled?{transform:`scale(${1-2*PAD})`}:undefined} aria-label="Top-down boundary"><polygon points={bird.map(p=>p.join(",")).join(" ")} fill="#22c55e" fillOpacity={.1} stroke="#22c55e" strokeWidth={.004}/></svg>)}
   {veo&&<svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1 1" preserveAspectRatio="none" style={scaled?{transform:`scale(${1-2*PAD})`}:undefined} aria-label="Veo's pitch lines"><rect x={birdX(0)} y={birdY(0)} width={birdX(veo.length_m)-birdX(0)} height={birdY(veo.width_m)-birdY(0)} fill="none" stroke="white" strokeOpacity={.6} strokeWidth={1} vectorEffect="non-scaling-stroke"/><line x1={birdX(veo.length_m/2)} y1={birdY(0)} x2={birdX(veo.length_m/2)} y2={birdY(veo.width_m)} stroke="white" strokeOpacity={.6} strokeWidth={1} vectorEffect="non-scaling-stroke"/></svg>}
   {halfwayHandles&&<BoundaryLayer name="Halfway line end" points={half!} selected={selected} onSelect={setSelected} onChange={p=>{if(p.length===2)onHalfway!(applyBirdEdit(data,calibration!,halfway!,p));}}/>}
   {!halfwayHandles&&half&&half.every(p=>p.every(Number.isFinite))&&<svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1 1" preserveAspectRatio="none" style={scaled?{transform:`scale(${1-2*PAD})`}:undefined}><line x1={half[0][0]} y1={half[0][1]} x2={half[1][0]} y2={half[1][1]} stroke="#f59e0b" strokeWidth={.004} strokeDasharray=".015 .008" aria-label="Halfway line"/></svg>}
   {marks.length>0&&<svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1 1" preserveAspectRatio="none" style={scaled?{transform:`scale(${1-2*PAD})`}:undefined}>{marks.map(m=>m.corner?<rect key={m.name} x={m.p[0]-.007} y={m.p[1]-.0112} width={.014} height={.0224} fill="#22c55e" stroke="white" strokeWidth={1.5} vectorEffect="non-scaling-stroke" aria-label={m.name}/>:<ellipse key={m.name} cx={m.p[0]} cy={m.p[1]} rx={.007} ry={.0112} fill="#38bdf8" stroke="white" strokeWidth={1.5} vectorEffect="non-scaling-stroke" aria-label={m.name}/>)}</svg>}
  </div>
  {calibration&&points.length>=3&&!bird.every(p=>p.every(Number.isFinite))&&<p role="status" className="text-xs text-warn">A boundary point is above the horizon, so it has no ground position. Move it down onto the pitch in the panorama.</p>}
  {!calibration&&<p className="text-xs text-warn">Locate both goals or mark four physical pitch corners to build this view.</p>}
  <p className="text-xs text-fg-muted">{veo?"Both views edit the same boundary, and each edge is the same straight ground line in both. The plan is Veo's own calibration of this pitch, in metres; Veo's touchlines, goal lines and halfway line are the white lines. Black areas are outside the whole-pitch camera's view.":camera?"Both views edit the same boundary, and each edge is the same straight ground line in both. The plan comes from the camera's level horizon, not goal detection; distances are relative until physical corners are confirmed. Black areas have no observed pixels.":"Both views edit the same boundary. Goal-based shape is relative, not a measurement in metres. Correct the post contacts or mark the physical corners if lines look skewed. Black areas have no observed pixels."}{key}</p>
 </section>;
}
