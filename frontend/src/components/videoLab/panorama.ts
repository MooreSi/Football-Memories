import {panoramaRay,applyRay} from "./atlasGeometry";
import { inverse } from "./landmarks";
import type { Camera, Corners } from "./pitch";
export type GoalCandidate={id:string;posts:Corners;tops:Corners;time_s:number;support:number;score:number;requires_review:true};
/** `origin` + fraction x `span` gives the direction round the camera and, down, the tangent of the angle
 * below level (cylindrical, the worker's atlas) or the angle itself (equirectangular, app spec 910: Veo's
 * whole-pitch view, built in the lab and never read from a file). */
export type CylinderProjection={kind:"cylindrical"|"equirectangular";origin:[number,number];span:[number,number]};
export type PitchOutline={method:string;unseen_sides?:boolean[];centre_circle?:boolean;halfway?:Corners|null;
 /** goal_symmetric (built in the lab from the two goals, see goalPitch): kick-off spot, format, size used, play held. */
 /** marked: built from the goal contacts you ticked as checked (spec 1060). */ marked?:boolean;kickoff?:[number,number];format?:string|null;size?:{length_m:number;width_m:number};widened?:boolean;play?:number;painted_play?:number|null};
export type Panorama = { pitch_outline?:PitchOutline|null;projection?:CylinderProjection;frame_to_world?:(number[]|null)[];selected_goals?:GoalCandidate[];goal_candidates?:GoalCandidate[];birdseye?:{matrix:number[];normal:number[];bounds:number[]}; panorama_id:string;source_sha256:string;image:string;width:number;height:number;times:number[];cuts:boolean[];frame_to_panorama:(number[]|null)[];suggested_boundary:Corners;keyframe_times:number[] };
export type PanoramaReview = {panorama_id:string;points:Corners;halfway?:Corners|null;corners?:Corners|null;goal_posts?:Corners|null;goals_confirmed?:boolean;accepted:true};
export type BoundPanorama = {data:Panorama;review:PanoramaReview};
/** An unreviewed outline found from painted pitch lines (or the lab's goal outline), shown live until
 * a boundary is accepted. Turf-colour envelopes are never promoted this way. */
export function pitchProposal(data:Panorama|undefined,hash:string|undefined):BoundPanorama|undefined {
 if(!data?.projection||!hash||data.source_sha256!==hash||!["painted_lines","goal_symmetric"].includes(data.pitch_outline?.method??"")||data.suggested_boundary.length<3)return undefined;
 return {data,review:{panorama_id:data.panorama_id,points:data.suggested_boundary,halfway:data.pitch_outline?.halfway??null,accepted:true}};
}
export function bindPanorama(data:Panorama|undefined,review:PanoramaReview|null|undefined,hash:string|undefined):BoundPanorama|undefined {
 return data&&hash&&data.source_sha256===hash&&review?.accepted&&review.panorama_id===data.panorama_id?{data,review}:undefined;
}
const BRIDGE_S=30; // carry a registered pose with the camera motion at most this far

/**
 * Views the registration could not solve (f2ab96a2: the first 20 seconds) take the nearest solved
 * pose in the same camera shot, carried with the frame-to-frame camera motion, so the pitch overlay
 * shows from the start. Never across a cut, and only where both share the same sample times.
 */
export function bridgePoses(data:Panorama,camera:Camera):Panorama {
 const n=data.times.length;
 if(camera.times.length!==n || !data.times.every((t,i)=>Math.abs(t-camera.times[i])<=1e-3)) return data;
 const mul=(a:number[],b:number[])=>[0,1,2].flatMap(r=>[0,1,2].map(c=>a[r*3]*b[c]+a[r*3+1]*b[3+c]+a[r*3+2]*b[6+c]));
 const fill=(frames:(number[]|null)[]|undefined)=>{
  if(!frames || frames.length!==n || !frames.some(m=>m===null)) return frames;
  return frames.map((m,i)=>{
   if(m) return m;
   let k=-1;
   for(let j=0;j<n;j++) if(frames[j] && camera.segment[j]===camera.segment[i] && Math.abs(data.times[j]-data.times[i])<=BRIDGE_S && (k<0 || Math.abs(data.times[j]-data.times[i])<Math.abs(data.times[k]-data.times[i]))) k=j;
   if(k<0) return null;
   // Picture at i -> picture at k, then k's registered pose.
   const move=mul(camera.total[k],camera.inverse[i]);
   if(!Number.isFinite(move[8]) || move[8]<=1e-9) return null;
   const out=mul(frames[k]!,move.map(v=>v/move[8]));
   return out.every(Number.isFinite)?out:null;
  });
 };
 return {...data,frame_to_panorama:fill(data.frame_to_panorama)!,...(data.frame_to_world?{frame_to_world:fill(data.frame_to_world)}:{})};
}

/**
 * The registered poses, with every sample of a camera shot carried from one registered pose by the
 * frame-to-frame camera motion: the shot's registered sample nearest its middle. The registration
 * solves each view on its own model of the camera, and on footage that model does not fit (Hudl's
 * panned view of a stitched picture) the solved poses of two moments disagree: the same painted line
 * 60 to 80 pixels of 853 apart ten seconds on, and a third of the frames unsolved. The motion between
 * consecutive frames is measured from the picture itself and holds a line for minutes. A shot with no
 * registered sample has no poses. Null when the motion does not share the registration's sample times
 * or nothing is registered.
 */
export function motionPoses(data:Panorama,camera:Camera):Panorama|null {
 const n=data.times.length,solved=data.projection?data.frame_to_world:data.frame_to_panorama;
 if(!solved || solved.length!==n || camera.times.length!==n || !data.times.every((t,i)=>Math.abs(t-camera.times[i])<=1e-3) || !solved.some(Boolean)) return null;
 const mul=(a:number[],b:number[])=>[0,1,2].flatMap(r=>[0,1,2].map(c=>a[r*3]*b[c]+a[r*3+1]*b[3+c]+a[r*3+2]*b[6+c]));
 const anchor=new Map<number,number>();
 for(let i=0;i<n;){
  let j=i;
  while(j+1<n && camera.segment[j+1]===camera.segment[i]) j++;
  const middle=(data.times[i]+data.times[j])/2;
  let k=-1;
  for(let m=i;m<=j;m++) if(solved[m] && (k<0 || Math.abs(data.times[m]-middle)<Math.abs(data.times[k]-middle))) k=m;
  if(k>=0) anchor.set(camera.segment[i],k);
  i=j+1;
 }
 const carry=(frames:(number[]|null)[]|undefined)=>frames && frames.length===n ? frames.map((_,i)=>{
  const k=anchor.get(camera.segment[i]);
  if(k===undefined || !frames[k]) return null;
  if(k===i) return frames[k];
  // Picture at i -> picture at k, then k's registered pose. The move is the true product of the steps,
  // so its sign is right as it stands; it is scaled to determinant 1, never by the weight it gives one
  // corner of the picture, which is zero or negative once the view has turned a right angle from k's.
  const move=mul(camera.total[k],camera.inverse[i]);
  const det=move[0]*(move[4]*move[8]-move[5]*move[7])-move[1]*(move[3]*move[8]-move[5]*move[6])+move[2]*(move[3]*move[7]-move[4]*move[6]);
  if(!(det>1e-12) || !Number.isFinite(det)) return null;
  const scale=Math.cbrt(det),out=mul(frames[k]!,move.map(v=>v/scale));
  return out.every(Number.isFinite)?out:null;
 }) : frames;
 return {...data,frame_to_panorama:carry(data.frame_to_panorama)!,...(data.frame_to_world?{frame_to_world:carry(data.frame_to_world)}:{})};
}

/** How far a registered step may land from the measured one, as a share of the picture's width (8 px of 1920). */
const STEP_SLIP=8/1920;
/** The share of registered steps that may slip that far before the registration is not trusted, and the
 * fewest steps that can tell (a real run has 600 to 1,100; with a handful, one bad step is a large share). */
const SLIPPING_SHARE=.05,FEWEST_STEPS=20;
const PROBES:[number,number][]=[[.25,.4],[.75,.4],[.75,.85],[.25,.85],[.5,.6]];

/**
 * Do the registered poses move as the camera measurably moves? Each step between two registered
 * samples of one shot is compared with the frame-to-frame motion measured from the picture: where a
 * point of the picture lands one sample on. On Veo's follow-cam and some Hudl footage no step is off
 * by more than 2 px of 1920. On other Hudl footage the registration rocks against the motion
 * (261108 U11 v Stoke: 31% of steps more than 8 px off, a tenth more than 85 px; 261129 Sheffield
 * Wednesday: 55%), and anything drawn through it jumps as the camera moves. True when it cannot tell
 * (no motion on the registration's sample times, fewer than 20 steps between registered samples).
 */
export function registrationSteady(data:Panorama,camera:Camera):boolean {
 const n=data.times.length,solved=data.projection?data.frame_to_world:data.frame_to_panorama;
 if(!solved || solved.length!==n || camera.times.length!==n || !data.times.every((t,i)=>Math.abs(t-camera.times[i])<=1e-3)) return true;
 const mul=(a:number[],b:number[])=>[0,1,2].flatMap(r=>[0,1,2].map(c=>a[r*3]*b[c]+a[r*3+1]*b[3+c]+a[r*3+2]*b[6+c]));
 const at=(m:number[],[x,y]:[number,number])=>{const w=m[6]*x+m[7]*y+m[8];return [(m[0]*x+m[1]*y+m[2])/w,(m[3]*x+m[4]*y+m[5])/w];};
 let steps=0,slips=0;
 for(let i=0;i+1<n;i++){
  const a=solved[i],b=solved[i+1];
  if(!a || !b || camera.segment[i]!==camera.segment[i+1]) continue;
  const registered=mul(inverse(b),a),measured=mul(camera.total[i+1],camera.inverse[i]);
  const off=Math.max(...PROBES.map(p=>{const q=at(registered,p),s=at(measured,p);return Math.hypot(q[0]-s[0],(q[1]-s[1])*9/16);}));
  steps++;
  if(!(off<=STEP_SLIP)) slips++;
 }
 return steps<FEWEST_STEPS || slips/steps<=SLIPPING_SHARE;
}

/** A registered image-to-panorama pose; never interpolate through a cut or unknown view. */
export function panoramaMatrixAt(data:Panorama,at:number):number[]|null {
 if(!data.times.length || at<data.times[0] || at>data.times[data.times.length-1]+0.25) return null;
 let lo=0,hi=data.times.length-1;
 while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(data.times[mid]<=at)lo=mid;else hi=mid-1;}
 const frames=data.projection?data.frame_to_world!:data.frame_to_panorama;
 let matrix=frames[lo];
 if(!matrix) return null;
 if(lo+1<data.times.length && at>data.times[lo]+0.001) {
  const next=frames[lo+1];
  if(data.cuts[lo] || !next || data.times[lo+1]-data.times[lo]>1.5) return null;
  const f=(at-data.times[lo])/(data.times[lo+1]-data.times[lo]);
  matrix=matrix.map((v,n)=>v+(next[n]-v)*f);
 }
 return matrix;
}
/** A straight ground line between two atlas points, in the frame at `at`: sampled along the span of
 * its end rays so it stays straight, and only where it lies in front of the camera. */
export function panoramaLineAt(data:Panorama,ends:Corners,at:number):Corners|null{
 const pose=panoramaMatrixAt(data,at);if(!pose||ends.length!==2)return null;
 const move=inverse(pose),a=panoramaRay(data,ends[0]),b=panoramaRay(data,ends[1]);
 const na=Math.hypot(a[0],a[1],a[2]),nb=Math.hypot(b[0],b[1],b[2]);
 const out:Corners=[];
 for(let k=0;k<=24;k++){
  const t=k/24,ray=a.map((v,i)=>v/na*(1-t)+b[i]/nb*t),q=applyRay(move,ray);
  if(q[2]>1e-6)out.push([q[0]/q[2],q[1]/q[2]]);
 }
 return out.length>=2&&out.every(p=>p.every(v=>Number.isFinite(v)&&Math.abs(v)<50))?out:null;
}
export function panoramaPointsAt({data,review}:BoundPanorama,at:number,calibration=false):Corners|null {
 const points=calibration?review.corners:review.points,matrix=panoramaMatrixAt(data,at);
 if(!points?.length||!matrix)return null;
 const move=inverse(matrix),rays=points.map(p=>panoramaRay(data,p)),denom=rays.map(p=>applyRay(move,p)[2]);
 if(denom.some(v=>!Number.isFinite(v)||Math.abs(v)<1e-6)||Math.min(...denom)*Math.max(...denom)<=0)return null;
 const out=rays.map(p=>{const q=applyRay(move,p);return [q[0]/q[2],q[1]/q[2]] as [number,number];});
 return out.every(p=>p.every(v=>Number.isFinite(v)&&Math.abs(v)<100))?out:null;
}

export function isPanorama(v:unknown):v is Panorama {
 if(!v||typeof v!=="object")return false;
 const p=v as Panorama;
 if(p.projection&&(!(p.projection.kind==="cylindrical")||!Array.isArray(p.projection.origin)||p.projection.origin.length!==2||!p.projection.origin.every(Number.isFinite)||!Array.isArray(p.projection.span)||p.projection.span.length!==2||!p.projection.span.every(v=>Number.isFinite(v)&&v>0)||!Array.isArray(p.frame_to_world)||!Array.isArray(p.times)||p.frame_to_world.length!==p.times.length||!p.frame_to_world.every(m=>m===null||(Array.isArray(m)&&m.length===9&&m.every(Number.isFinite)))))return false;
 const polygon=(q:unknown)=>Array.isArray(q)&&q.length<=32&&q.every(v=>Array.isArray(v)&&v.length===2&&v.every(n=>Number.isFinite(n)&&n>=0&&n<=1));
 const goals=(g:unknown)=>Array.isArray(g)&&g.length<=128&&g.every(v=>v&&typeof v==="object"&&typeof v.id==="string"&&polygon(v.posts)&&v.posts.length===2&&polygon(v.tops)&&v.tops.length===2&&Number.isFinite(v.time_s));
 if(p.selected_goals!==undefined&&(!goals(p.selected_goals)||p.selected_goals.length>2))return false;
 if(p.goal_candidates!==undefined&&!goals(p.goal_candidates))return false;
 if(p.birdseye&&(!Array.isArray(p.birdseye.bounds)||p.birdseye.bounds.length!==4||!p.birdseye.bounds.every(Number.isFinite)))return false;
 return /^[a-f0-9]{64}$/.test(p.panorama_id)&&/^[a-f0-9]{64}$/.test(p.source_sha256)&&(p.projection?p.image==="pitch_atlas.jpg":p.image==="pitch_panorama.jpg")&&Number.isFinite(p.width)&&p.width>0&&p.width<=2400&&Number.isFinite(p.height)&&p.height>0&&p.height<=1200&&Array.isArray(p.times)&&p.times.length<=20000&&p.times.every((t,i)=>Number.isFinite(t)&&t>=0&&(i===0||t>p.times[i-1]))&&Array.isArray(p.cuts)&&p.cuts.length===Math.max(0,p.times.length-1)&&p.cuts.every(v=>typeof v==="boolean")&&Array.isArray(p.frame_to_panorama)&&p.frame_to_panorama.length===p.times.length&&p.frame_to_panorama.every(m=>m===null||(Array.isArray(m)&&m.length===9&&m.every(Number.isFinite)))&&polygon(p.suggested_boundary)&&Array.isArray(p.keyframe_times)&&p.keyframe_times.length<=(p.projection?128:40)&&p.keyframe_times.every(Number.isFinite);
}

/** Clip in homogeneous coordinates before dividing: the unseen far side may cross
 * a projective horizon even though the visible playing area is perfectly known. */
export function panoramaBoundaryAt({data,review}:BoundPanorama,at:number):Corners|null {
 const matrix=panoramaMatrixAt(data,at);
 if(!matrix)return null;
 const move=inverse(matrix),front=data.projection?1:Math.sign(matrix[6]*.5+matrix[7]*.7+matrix[8])||1;
 // Boundary edges are straight on the ground: the positive span of their end rays. The
 // pose is linear in rays, so edges stay straight here and homogeneous clipping is exact.
 // Interpolating atlas pixels instead would bend every long edge across the pitch.
 let vertices=review.points.map(p=>applyRay(move,panoramaRay(data,p)).map(v=>v*front));
 if(!vertices.every(p=>p.every(Number.isFinite)))return null;
 const planes=[(p:number[])=>p[2]-1e-8,(p:number[])=>p[0],(p:number[])=>p[2]-p[0],(p:number[])=>p[1],(p:number[])=>p[2]-p[1]];
 for(const distance of planes){
  const clipped:number[][]=[];
  if(!vertices.length)return null;
  let previous=vertices[vertices.length-1],before=distance(previous);
  for(const current of vertices){
   const here=distance(current);
   if((here>=0)!==(before>=0)){const t=before/(before-here);clipped.push(previous.map((v,i)=>v+(current[i]-v)*t));}
   if(here>=0)clipped.push(current);
   previous=current;before=here;
  }
  vertices=clipped;
 }
 const points=vertices.map(p=>[Math.max(0,Math.min(1,p[0]/p[2])),Math.max(0,Math.min(1,p[1]/p[2]))] as [number,number]);
 const area=points.reduce((s,a,i)=>{const b=points[(i+1)%points.length];return s+a[0]*b[1]-a[1]*b[0];},0);
 return points.length>=3&&Math.abs(area)>1e-8?points:null;
}
