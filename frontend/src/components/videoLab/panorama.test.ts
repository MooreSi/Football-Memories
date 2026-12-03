import {describe,expect,it} from "vitest";
import {inverse} from "./landmarks";
import {atlas,motion,sampled,slippedAtlas,TIMES,truth} from "./syntheticCamera.testdata";
import {bindPanorama,panoramaPointsAt,type Panorama,type PanoramaReview} from "./panorama";
const points:[number,number][]=[[.1,.2],[.9,.2],[.9,.8],[.1,.8]];
const data:Panorama={panorama_id:"b".repeat(64),source_sha256:"a".repeat(64),image:"pitch_panorama.jpg",width:1600,height:450,times:[0,1,2],cuts:[true,true],frame_to_panorama:[[.5,0,0,0,1,0,0,0,1],null,[.5,0,.5,0,1,0,0,0,1]],suggested_boundary:points,keyframe_times:[0,2]};
const review:PanoramaReview={panorama_id:data.panorama_id,points,corners:points,accepted:true};
it("projects one accepted panorama into separately registered views after a cut",()=>{
 const bound=bindPanorama(data,review,data.source_sha256)!;
 expect(panoramaPointsAt(bound,0)?.[0]).toEqual([.2,.2]);
 expect(panoramaPointsAt(bound,2)?.[0]).toEqual([-.8,.2]);
 expect(panoramaPointsAt(bound,2,true)).toEqual(panoramaPointsAt(bound,2));
});
it("refuses proposals, stale maps, absent source hashes and unregistered times",()=>{
 expect(bindPanorama(data,null,data.source_sha256)).toBeUndefined();
 expect(bindPanorama(data,{...review,panorama_id:"c".repeat(64)},data.source_sha256)).toBeUndefined();
 expect(bindPanorama(data,review,undefined)).toBeUndefined();
 expect(bindPanorama(data,review,"d".repeat(64))).toBeUndefined();
 const bound=bindPanorama(data,review,data.source_sha256)!;
 expect(panoramaPointsAt(bound,1)).toBeNull();
 expect(panoramaPointsAt(bound,.5)).toBeNull();
 expect(panoramaPointsAt(bound,9)).toBeNull();
});

it("rejects malformed registration arrays before they reach the player",async()=>{
 const {isPanorama}=await import("./panorama");
 expect(isPanorama({...data,frame_to_panorama:[[1,2,3]]})).toBe(false);
 expect(isPanorama({...data,times:[0,2,1]})).toBe(false);
 expect(isPanorama({...data,width:Infinity})).toBe(false);
});

it("feeds accepted physical corners to metre positions and drops unmatched views",async()=>{
 const {buildCamera}=await import("./pitch");const {positions}=await import("./metres");
 const camera={...buildCamera({times:data.times,steps:[[1,0,0,0,1,0,0,0,1],[1,0,0,0,1,0,0,0,1]],cuts:data.cuts}),panorama:bindPanorama(data,review,data.source_sha256)};
 const rows=[0,1,2].map(time_s=>({track_id:1,time_s,team_id:null,role:"unknown",image_box:[.4,.2,.6,.5]}));
 const mapped=positions(rows,camera,[],{length_m:100,width_m:60});
 expect(mapped.map(p=>p.time_s)).toEqual([0,2]);
 expect(mapped[0].x).toBeCloseTo(18.75);expect(mapped[1].x).toBeCloseTo(81.25);
});

it("clips the visible ground rather than rejecting the whole pitch when distant vertices cross the horizon",async()=>{
 const {inverse}=await import("./landmarks");const {panoramaBoundaryAt}=await import("./panorama");
 const move=[1,0,-.4,0,.1,-.02,1,0,-.3];
 const horizonData={...data,frame_to_panorama:[inverse(move),null,null]};
 const bound=bindPanorama(horizonData,review,data.source_sha256)!;
 const visible=panoramaBoundaryAt(bound,0);
 expect(visible?.length).toBeGreaterThanOrEqual(3);
 expect(visible?.every(p=>p.every(v=>v>=0&&v<=1))).toBe(true);
 expect(panoramaBoundaryAt(bound,1)).toBeNull();
});
it("composes panorama calibration into metres even when distant corners are behind the current view",async()=>{
 const {inverse}=await import("./landmarks");const {buildCamera}=await import("./pitch");const {positions}=await import("./metres");
 const horizonData={...data,frame_to_panorama:[inverse([1,0,-.4,0,.1,-.02,1,0,-.3]),null,null]};
 const camera={...buildCamera({times:data.times,steps:[[1,0,0,0,1,0,0,0,1],[1,0,0,0,1,0,0,0,1]],cuts:data.cuts}),panorama:bindPanorama(horizonData,review,data.source_sha256)};
 const mapped=positions([{track_id:1,time_s:0,role:"unknown",team_id:null,image_box:[.4,.1,.6,.2]}],camera,[],{length_m:100,width_m:60});
 expect(mapped).toHaveLength(1);expect(mapped[0].x).toBeCloseTo(50);expect(mapped[0].y).toBeCloseTo(40);
});

it("uses the accepted panorama instead of an older local boundary throughout the video",async()=>{
 const {buildCamera}=await import("./pitch");const {boundaryAt}=await import("./boundary");
 const camera={...buildCamera({times:data.times,steps:[[1,0,0,0,1,0,0,0,1],[1,0,0,0,1,0,0,0,1]],cuts:data.cuts}),panorama:bindPanorama(data,review,data.source_sha256)};
 const old:[number,number][]=[[.8,.8],[.95,.8],[.95,.95],[.8,.95]];
 expect(boundaryAt(camera,[{time_s:0,points:old}],[],0)?.[0]).toEqual([.2,.2]);
});

it("carries the first registered pose back to the start of the video with the camera motion, never across a cut (f2ab96a2: no overlay until 0:20)",async()=>{
 const {buildCamera}=await import("./pitch");const {bridgePoses}=await import("./panorama");
 const later:Panorama={...data,times:[0,1,2,3],cuts:[false,false,true],frame_to_panorama:[null,null,[.5,0,0,0,1,0,0,0,1],null],keyframe_times:[2]};
 const shift=[1,0,.1,0,1,0,0,0,1],still=[1,0,0,0,1,0,0,0,1];
 const camera=buildCamera({times:later.times,steps:[shift,shift,still],cuts:later.cuts});
 const bound=bindPanorama(bridgePoses(later,camera),review,data.source_sha256)!;
 const atTwo=panoramaPointsAt(bound,2)!, atZero=panoramaPointsAt(bound,0)!;
 // The camera panned right 0.1 a step, so at 0 the same ground sits 0.2 further left in the picture.
 atZero.forEach(([x,y],n)=>{expect(x).toBeCloseTo(atTwo[n][0]-.2);expect(y).toBeCloseTo(atTwo[n][1]);});
 expect(panoramaPointsAt(bound,3)).toBeNull();
 expect(later.frame_to_panorama[0]).toBeNull();
});
it("leaves poses alone when the camera motion does not share the registration's sample times",async()=>{
 const {buildCamera}=await import("./pitch");const {bridgePoses}=await import("./panorama");
 const later:Panorama={...data,times:[0,1,2],cuts:[false,false],frame_to_panorama:[null,null,[.5,0,0,0,1,0,0,0,1]],keyframe_times:[2]};
 const camera=buildCamera({times:[0,.5,1],steps:[[1,0,0,0,1,0,0,0,1],[1,0,0,0,1,0,0,0,1]],cuts:[false,false]});
 expect(bridgePoses(later,camera).frame_to_panorama[0]).toBeNull();
});

describe("poses carried by the camera's frame-to-frame motion",()=>{
 /* On the Hudl reference run the registered poses of two moments 10 seconds apart put the same painted
  * line 60 to 80 pixels of 853 apart, and a third of the frames have none; the frame-to-frame motion
  * carries a line 140 seconds to within a few pixels. */
 const carry=(from:number[],to:number[],p:[number,number])=>{const m=inverse(to),r=[0,1,2].map(i=>from[i*3]*p[0]+from[i*3+1]*p[1]+from[i*3+2]),q=[0,1,2].map(i=>m[i*3]*r[0]+m[i*3+1]*r[1]+m[i*3+2]*r[2]);return [q[0]/q[2],q[1]/q[2]];};
 const GROUND:[number,number][]=[[.2,.1],[.8,.3],[.5,.9]];
 it("one registered pose per shot is carried to every sample, so poses that disagree with each other no longer matter",async()=>{
  const {buildCamera}=await import("./pitch");const {motionPoses}=await import("./panorama");
  const slipped=slippedAtlas(5,.06,[1,2]),carried=motionPoses(slipped,buildCamera(motion()))!;
  // The middle of the shot's registered pose is kept as it is...
  expect(carried.frame_to_world![4]).toEqual(slipped.frame_to_world![4]);
  // ...and the same ground is the same ray at every sample, the unsolved ones included.
  for(const a of TIMES)for(const b of TIMES)for(const p of GROUND){const at=carry(carried.frame_to_world![a]!,carried.frame_to_world![b]!,truth(a,p));expect(at[0]).toBeCloseTo(truth(b,p)[0],6);expect(at[1]).toBeCloseTo(truth(b,p)[1],6);}
  // Negative control: through the registered poses themselves, ground seen at 2 s is misplaced at 7 s.
  const off=carry(slippedAtlas(5).frame_to_world![2]!,slipped.frame_to_world![7]!,truth(2,GROUND[0]));
  expect(Math.hypot(off[0]-truth(7,GROUND[0])[0],off[1]-truth(7,GROUND[0])[1])).toBeGreaterThan(.02);
  expect(slipped.frame_to_world![1]).toBeNull();
 });
 it("never carries across a cut: each shot starts from its own registered pose, and a shot with none has no poses",async()=>{
  const {buildCamera}=await import("./pitch");const {motionPoses}=await import("./panorama");
  const camera=buildCamera(motion(3)),carried=motionPoses(slippedAtlas(5),camera)!;
  // Shots are samples 0-3 and 4-8: the first keeps a true pose, the second a slipped one, and they are not joined.
  const before=carry(carried.frame_to_world![0]!,carried.frame_to_world![3]!,truth(0,GROUND[0])),across=carry(carried.frame_to_world![3]!,carried.frame_to_world![6]!,truth(3,GROUND[0]));
  expect(before[0]).toBeCloseTo(truth(3,GROUND[0])[0],6);
  expect(Math.hypot(across[0]-truth(6,GROUND[0])[0],across[1]-truth(6,GROUND[0])[1])).toBeGreaterThan(.02);
  const none=motionPoses(slippedAtlas(5,.06,[4,5,6,7,8]),camera)!;
  expect(none.frame_to_world!.slice(0,4).every(Boolean)).toBe(true);
  expect(none.frame_to_world!.slice(4)).toEqual([null,null,null,null,null]);
 });
 it("a view turned so far that part of it lies behind the middle view's camera still gets its pose",async()=>{
  const {buildCamera}=await import("./pitch");const {motionPoses}=await import("./panorama");
  // 57 degrees either side of the middle view, the first at a 45 degree half-angle: its left edge is past a right angle from the middle view.
  const {data:wide,motion:steps}=sampled(Array.from({length:21},(_,i)=>i*2)),carried=motionPoses(wide,buildCamera(steps))!;
  expect(carried.frame_to_world!.every(Boolean)).toBe(true);
  for(const [a,b] of [[0,20],[20,0],[10,0],[3,17]])for(const p of GROUND){const at=carry(carried.frame_to_world![a]!,carried.frame_to_world![b]!,truth(wide.times[a],p));expect(at[0]).toBeCloseTo(truth(wide.times[b],p)[0],6);expect(at[1]).toBeCloseTo(truth(wide.times[b],p)[1],6);}
 });
 it("is not offered when the camera motion does not share the registration's sample times, or nothing is registered",async()=>{
  const {buildCamera}=await import("./pitch");const {motionPoses}=await import("./panorama");
  expect(motionPoses(atlas(),buildCamera({times:[0,.5,1],steps:[[1,0,0,0,1,0,0,0,1],[1,0,0,0,1,0,0,0,1]],cuts:[false,false]}))).toBeNull();
  expect(motionPoses(atlas(TIMES),buildCamera(motion()))).toBeNull();
 });
});
