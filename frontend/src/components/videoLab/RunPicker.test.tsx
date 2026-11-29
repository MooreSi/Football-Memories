import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../test/render";
import VideoLabPage from "../../pages/VideoLabPage";
afterEach(()=>vi.unstubAllGlobals());
it("selects completed runs by real match name in a dropdown",async()=>{
 const first="a".repeat(32),second="b".repeat(32);
 vi.stubGlobal("fetch",vi.fn(async(url:string)=>{
  if(url.endsWith('/samples'))return Response.json([{id:'match-a',label:'Riverside vs Northgate',duration_s:600},{id:'match-b',label:'City vs Town',duration_s:300}]);
  if(url.endsWith('/jobs'))return Response.json([{id:first,sample_id:'match-a',state:'queued'},{id:second,sample_id:'match-b',state:'queued'}]);
  return Response.json({id:url.includes(second)?second:first,state:'queued'});
 }));
 renderWithProviders(<VideoLabPage/>);
 const picker=await screen.findByRole('combobox',{name:'Analysis run'});
 expect(screen.getByRole('option',{name:/Riverside vs Northgate.*10 min/})).toBeInTheDocument();
 await userEvent.selectOptions(picker,second);
 expect(picker).toHaveValue(second);
});
it("deleting the selected run drops it from the picker and opens the next run",async()=>{
 const first="a".repeat(32),second="b".repeat(32);let gone=false;
 vi.stubGlobal("fetch",vi.fn(async(url:string,init?:RequestInit)=>{
  if(url.endsWith('/me'))return Response.json({csrf_token:'synthetic'});
  if(init?.method==='DELETE'){gone=true;return Response.json({deleted:[first],kept_labels:[],freed_bytes:5e8});}
  if(url.endsWith('/samples'))return Response.json([{id:'match-a',label:'Riverside vs Northgate',duration_s:600},{id:'match-b',label:'City vs Town',duration_s:300}]);
  if(url.endsWith('/jobs'))return Response.json([...(gone?[]:[{id:first,sample_id:'match-a',state:'failed'}]),{id:second,sample_id:'match-b',state:'failed'}]);
  return Response.json({id:url.includes(second)?second:first,state:'failed'});
 }));
 renderWithProviders(<VideoLabPage/>);
 const picker=await screen.findByRole('combobox',{name:'Analysis run'});
 await within(picker).findByRole('option',{name:/Riverside vs Northgate/});
 await userEvent.click(screen.getByRole('button',{name:'Delete this run'}));
 expect(screen.getByRole('alertdialog')).toHaveTextContent('Delete Riverside vs Northgate?');
 await userEvent.click(screen.getByRole('button',{name:'Delete permanently'}));
 expect(await screen.findByText('Deleted 1 run and freed 500 MB.')).toBeInTheDocument();
 expect(within(picker).queryByRole('option',{name:/Riverside vs Northgate/})).not.toBeInTheDocument();
 expect(picker).toHaveValue(second);
});
it("shows when each run was made, next to its name, in local time",async()=>{
 // Owner, 28 November 2026: "next to the analysis run name add in a date and timestamp".
 const made=new Date(2026,10,28,8,4).toISOString(),first="a".repeat(32),second="b".repeat(32);
 vi.stubGlobal("fetch",vi.fn(async(url:string)=>{
  if(url.endsWith('/samples'))return Response.json([{id:'match-a',label:'Riverside vs Northgate',duration_s:600}]);
  if(url.endsWith('/jobs'))return Response.json([{id:first,sample_id:'match-a',state:'queued',created_at:made},{id:second,sample_id:'match-a',state:'queued'}]);
  return Response.json({id:first,state:'queued'});
 }));
 renderWithProviders(<VideoLabPage/>);
 const picker=await screen.findByRole('combobox',{name:'Analysis run'});
 expect(within(picker).getByRole('option',{name:/^Riverside vs Northgate · 28 Nov 2026, 08:04 · 10 min · aaaaaaaa/})).toBeInTheDocument();
 // A run without a recorded time shows no invented one.
 expect(within(picker).getByRole('option',{name:/^Riverside vs Northgate · 10 min · bbbbbbbb/})).toBeInTheDocument();
});
it("says which finished Veo runs saw the whole pitch; other runs say nothing about it",async()=>{
 // Owner, 29 Nov 2026: a Veo run analysed without the Whole pitch tick looked the same as one with it.
 const failed="a".repeat(32),whole="b".repeat(32),follow="c".repeat(32),hudl="d".repeat(32),child="e".repeat(32);
 const veoFiles=['sample.mp4','summary.json','veo_tags.json'];
 vi.stubGlobal("fetch",vi.fn(async(url:string)=>{
  if(url.endsWith('/samples'))return Response.json([{id:'veo-match-a',label:'Riverside vs Northgate',duration_s:600},{id:'hudl-match-b',label:'City vs Town',duration_s:300}]);
  if(url.endsWith('/jobs'))return Response.json([
   {id:failed,sample_id:'veo-match-a',state:'failed'},
   {id:whole,sample_id:'veo-match-a',state:'complete',artifacts:[...veoFiles,'veo_geometry.json','pitch_tracks.json','panorama_view.mp4']},
   {id:follow,sample_id:'veo-match-a',state:'complete',artifacts:veoFiles},
   // Hudl offers no whole pitch, so its runs carry no label (its tags file has the same name).
   {id:hudl,sample_id:'hudl-match-b',state:'complete',artifacts:veoFiles},
   {id:child,sample_id:'veo-match-a',state:'complete',mode:'moment-refinement',parent_job_id:follow,artifacts:veoFiles},
  ]);
  return Response.json({id:failed,state:'failed'});
 }));
 renderWithProviders(<VideoLabPage/>);
 const picker=await screen.findByRole('combobox',{name:'Analysis run'});
 expect(within(picker).getByRole('option',{name:/^Riverside vs Northgate · 10 min · whole pitch · bbbbbbbb · complete$/})).toBeInTheDocument();
 expect(within(picker).getByRole('option',{name:/^Riverside vs Northgate · 10 min · follow-cam only · cccccccc · complete$/})).toBeInTheDocument();
 expect(within(picker).getByRole('option',{name:/^City vs Town · 5 min · dddddddd · complete$/})).toBeInTheDocument();
 expect(within(picker).getByRole('option',{name:/^Riverside vs Northgate · 10 min · eeeeeeee · complete · refined moments of cccccccc$/})).toBeInTheDocument();
 // A run that did not finish has no files to tell.
 expect(within(picker).getByRole('option',{name:/^Riverside vs Northgate · 10 min · aaaaaaaa · failed$/})).toBeInTheDocument();
});
