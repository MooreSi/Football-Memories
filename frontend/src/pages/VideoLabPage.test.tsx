import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { focusManager } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../test/render";
import VideoLabPage from "./VideoLabPage";

afterEach(()=>vi.unstubAllGlobals());
it("submits a real sample through the admin API with CSRF and shows outputs",async()=>{
 const calls:{url:string;init?:RequestInit}[]=[];
 vi.stubGlobal("fetch",vi.fn(async(url:string,init?:RequestInit)=>{
  calls.push({url,init});
  if(url.endsWith("/me"))return Response.json({csrf_token:"synthetic-csrf"});
  if(url.endsWith("/samples"))return Response.json([{id:"sample-a",label:"Synthetic sample",duration_s:120,source_offset_s:300}]);
  if(url.endsWith("/jobs")&&init?.method==="POST")return Response.json({id:"a".repeat(32),state:"queued"});
  if(url.endsWith("/jobs"))return Response.json([]);
  return Response.json({id:"a".repeat(32),state:"complete",progress:1,summary:{sampled_frames:360,person_detections:1200,ball_detections:0,unique_tracklets:60,ball_observation_coverage:0,football_events_confirmed:0},artifacts:["annotated.mp4","bundle.zip","summary.json"]});
 }));
 renderWithProviders(<VideoLabPage/>);
 await screen.findByText("Synthetic sample");
 await userEvent.click(screen.getByRole("button",{name:"Analyse two minutes"}));
 expect(await screen.findByRole("link",{name:"Download bundle.zip"})).toHaveAttribute("href",expect.stringContaining("/_admin/api/video-analytics/jobs/"));
 expect(screen.getByText(/No confirmed football events/)).toBeInTheDocument();
 const post=calls.find(c=>c.init?.method==="POST")!;
 expect(post.init?.body).toBe(JSON.stringify({sample_id:"sample-a"}));
 expect(post.init?.headers).toMatchObject({"X-CSRF-Token":"synthetic-csrf"});
});
it("reports API refusal without inventing a finished analysis",async()=>{
 vi.stubGlobal("fetch",vi.fn(async()=>new Response("",{status:503})));
 renderWithProviders(<VideoLabPage/>);
 expect(await screen.findByRole("alert")).toHaveTextContent(/unavailable/i);
 expect(screen.queryByRole("link",{name:/Download/})).toBeNull();
});
it("says a refusal is about access, not a missing worker",async()=>{
 vi.stubGlobal("fetch",vi.fn(async()=>new Response("",{status:403})));
 renderWithProviders(<VideoLabPage/>);
 const alert=await screen.findByRole("alert");
 expect(alert).toHaveTextContent(/refused/i);
 expect(alert).not.toHaveTextContent(/worker/i);
});
it("says where an archived run is when the MacBook share is away",async()=>{
 const away="b".repeat(32);
 vi.stubGlobal("fetch",vi.fn(async(url:string)=>{
  if(url.endsWith("/samples"))return Response.json([]);
  if(url.endsWith("/jobs"))return Response.json([{id:away,state:"complete",progress:1}]);
  if(url.endsWith(`/jobs/${away}`))return Response.json({detail:"This run is stored on the MacBook. Connect the MacBook to open it."},{status:409});
  return Response.json([]);
 }));
 renderWithProviders(<VideoLabPage/>);
 expect(await screen.findByRole("alert")).toHaveTextContent("This run is stored on the MacBook. Connect the MacBook to open it.");
});
it("shows the selected ten-minute sample duration",async()=>{
 vi.stubGlobal("fetch",vi.fn(async(url:string)=>url.endsWith("/samples")?Response.json([{id:"ten-minute",label:"Synthetic ten-minute fixture",duration_s:600,source_offset_s:900}]):Response.json([])));
 renderWithProviders(<VideoLabPage/>);
 expect(await screen.findByRole("button",{name:"Analyse 10 minutes"})).toBeInTheDocument();
 expect(screen.getByText(/600-second local sample/)).toBeInTheDocument();
});
it("labels jersey-tagging runs with the run they were tagged from",async()=>{
 const parent="b".repeat(32),child="c".repeat(32);
 vi.stubGlobal("fetch",vi.fn(async(url:string)=>{
  if(url.endsWith("/samples"))return Response.json([]);
  if(url.endsWith("/jobs"))return Response.json([{id:child,state:"complete",progress:1,mode:"team-enrichment",parent_job_id:parent},{id:parent,state:"complete",progress:1}]);
  return Response.json({id:url.includes(child)?child:parent,state:"queued",progress:0});
 }));
 renderWithProviders(<VideoLabPage/>);
 expect(await screen.findByRole("button",{name:"cccccccc · complete · jersey tagging of bbbbbbbb"})).toBeInTheDocument();
 expect(screen.getByRole("button",{name:"bbbbbbbb · complete"})).toBeInTheDocument();
});
it("shows the connected Mac's status light in the page header",async()=>{
 vi.stubGlobal("fetch",vi.fn(async(url:string)=>url.endsWith("/video-nodes")?Response.json({mode:"local",local_ready:true,remote_ready:true}):Response.json([])));
 renderWithProviders(<VideoLabPage/>);
 const light=await screen.findByRole("status",{name:"MacBook Pro connected"});
 expect(light.closest("header")).not.toBeNull();
});
it("keeps checking a running analysis while the tab is hidden, so a whole match moves on (12 Dec 2026)",async()=>{
 const running="d".repeat(32);let listed=0;
 vi.stubGlobal("fetch",vi.fn(async(url:string)=>{
  if(url.endsWith("/samples"))return Response.json([]);
  if(url.endsWith("/jobs")){listed++;return Response.json([{id:running,state:"running",progress:0.5}]);}
  if(url.endsWith(`/jobs/${running}`))return Response.json({id:running,state:"running",progress:0.5});
  return Response.json([]);
 }));
 renderWithProviders(<VideoLabPage/>);
 await screen.findByRole("button",{name:/dddddddd/});
 focusManager.setFocused(false);
 try {
  const hidden=listed;
  await new Promise(r=>setTimeout(r,4500));
  expect(listed-hidden).toBeGreaterThanOrEqual(1);
 } finally { focusManager.setFocused(undefined); }
},10000);
