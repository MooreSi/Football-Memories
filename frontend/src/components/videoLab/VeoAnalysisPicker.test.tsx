import { screen,waitFor,within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { focusManager } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../test/render";
import VideoLabPage from "../../pages/VideoLabPage";
afterEach(()=>vi.unstubAllGlobals());
it("uses the Veo library and queues the selected minutes then imports the verified clip",async()=>{
 const posts:{url:string,body:unknown}[]=[];
 vi.stubGlobal('fetch',vi.fn(async(url:string,init?:RequestInit)=>{
  if(init?.method==='POST'){
   posts.push({url,body:JSON.parse(init.body as string)});
   return Response.json(url.endsWith('/veo-jobs')?{id:'a'.repeat(32),state:'queued'}:{accepted:true});
  }
  if(url.endsWith('/me'))return Response.json({csrf_token:'fake'});
  if(url.endsWith('/veo/library'))return Response.json([{id:'veo-synthetic',title:'Riverside vs Northgate',available:true,duration_s:3600}]);
  if(url.endsWith('/veo/account'))return Response.json({busy:false,state:'done',match_id:'veo-synthetic',analysis_ticket:'f'.repeat(32)});
  if(url.endsWith('/samples')||url.endsWith('/jobs'))return Response.json([]);
  return Response.json({id:'a'.repeat(32),state:'queued'});
 }));
 renderWithProviders(<VideoLabPage/>);
 await userEvent.selectOptions(await screen.findByRole('combobox',{name:'Match'}),'veo-synthetic');
 await userEvent.clear(screen.getByRole('spinbutton',{name:'Minutes to analyse'}));
 await userEvent.type(screen.getByRole('spinbutton',{name:'Minutes to analyse'}),'5');
 await userEvent.clear(screen.getByRole('spinbutton',{name:'Start minute'}));
 await userEvent.type(screen.getByRole('spinbutton',{name:'Start minute'}),'18');
 await userEvent.click(screen.getByRole('button',{name:'Analyse selected match'}));
 await waitFor(()=>expect(posts).toEqual([
  {url:expect.stringContaining('/veo/action'),body:{action:'analysis',match_id:'veo-synthetic',start_s:1080,duration_s:300,panorama:true}},
  {url:'/_admin/api/video-analytics/veo-jobs',body:{ticket:'f'.repeat(32)}}
 ]));
});

it("does not import the previous clip when analysing the same game with a new duration",async()=>{
 const imported:string[]=[];let preparations=0;
 vi.stubGlobal('fetch',vi.fn(async(url:string,init?:RequestInit)=>{
  if(url.endsWith('/me'))return Response.json({csrf_token:'fake'});
  if(url.endsWith('/veo/library'))return Response.json([{id:'veo-synthetic',title:'Synthetic same-game retry',available:true,duration_s:3600}]);
  if(url.endsWith('/veo/action')){preparations++;return Response.json({accepted:true});}
  if(url.endsWith('/veo/account'))return Response.json({busy:false,state:'done',match_id:'veo-synthetic',analysis_ticket:String(preparations).repeat(32)});
  if(url.endsWith('/veo-jobs')){imported.push(JSON.parse(init!.body as string).ticket);return Response.json({id:'a'.repeat(32)});}
  return Response.json([]);
 }));
 const {VeoAnalysisPicker}=await import('./VeoAnalysisPicker');
 renderWithProviders(<VeoAnalysisPicker busy={false} onQueued={()=>undefined}/>);
 await userEvent.selectOptions(await screen.findByRole('combobox',{name:'Match'}),'veo-synthetic');
 await userEvent.click(screen.getByRole('button',{name:'Analyse selected match'}));
 await waitFor(()=>expect(imported).toEqual(['1'.repeat(32)]));
 await userEvent.click(await screen.findByRole('button',{name:'Analyse selected match'}));
 await waitFor(()=>expect(imported).toEqual(['1'.repeat(32),'2'.repeat(32)]));
});

it("unlocks a new match when an earlier background run finishes",async()=>{
 const runningId='b'.repeat(32),completedId='c'.repeat(32);
 let finished=false;
 vi.stubGlobal('fetch',vi.fn(async(url:string)=>{
  if(url.endsWith('/veo/library'))return Response.json([{id:'new-match',title:'Synthetic new match',available:true,duration_s:3600}]);
  if(url.endsWith('/samples'))return Response.json([]);
  if(url.endsWith('/jobs'))return Response.json([
   {id:completedId,sample_id:'old-match',state:'complete',progress:1,artifacts:[]},
   {id:runningId,sample_id:'background-match',state:finished?'complete':'running',progress:finished?1:0.5}
  ]);
  if(url.endsWith(`/jobs/${completedId}`))return Response.json({id:completedId,state:'complete',progress:1,artifacts:[]});
  throw new Error(`Unexpected request: ${url}`);
 }));
 renderWithProviders(<VideoLabPage/>);
 await userEvent.selectOptions(await screen.findByRole('combobox',{name:'Match'}),'new-match');
 const analyse=screen.getByRole('button',{name:'Analyse selected match'});
 expect(analyse).toBeDisabled();
 expect(within(screen.getByRole('region',{name:'Analyse a Match'})).getByRole('status')).toHaveTextContent('Another analysis is queued or running. This button will unlock automatically when it finishes.');
 finished=true;
 await waitFor(()=>expect(analyse).toBeEnabled(),{timeout:4000});
});

it("explains an out-of-range window and enables a valid correction",async()=>{
 vi.stubGlobal('fetch',vi.fn(async()=>Response.json([{id:'short-match',title:'Synthetic short match',available:true,duration_s:1140}])));
 const {VeoAnalysisPicker}=await import('./VeoAnalysisPicker');
 renderWithProviders(<VeoAnalysisPicker busy={false} onQueued={()=>undefined}/>);
 await userEvent.selectOptions(await screen.findByRole('combobox',{name:'Match'}),'short-match');
 await userEvent.clear(screen.getByRole('spinbutton',{name:'Start minute'}));
 await userEvent.type(screen.getByRole('spinbutton',{name:'Start minute'}),'16');
 await userEvent.clear(screen.getByRole('spinbutton',{name:'Minutes to analyse'}));
 await userEvent.type(screen.getByRole('spinbutton',{name:'Minutes to analyse'}),'4');
 expect(screen.getByRole('button',{name:'Analyse selected match'})).toBeDisabled();
 expect(screen.getByRole('status')).toHaveTextContent('The selected window ends after this match. Choose an earlier start or fewer minutes.');
 await userEvent.clear(screen.getByRole('spinbutton',{name:'Minutes to analyse'}));
 await userEvent.type(screen.getByRole('spinbutton',{name:'Minutes to analyse'}),'3');
 expect(screen.getByRole('button',{name:'Analyse selected match'})).toBeEnabled();
});

it("shows measured preparation progress with a gradient bar",async()=>{
 vi.stubGlobal('fetch',vi.fn(async(url:string)=>{
  if(url.endsWith('/veo/library'))return Response.json([{id:'progress-match',title:'Synthetic progress match',available:true,duration_s:3600}]);
  if(url.endsWith('/veo/action'))return Response.json({accepted:true});
  if(url.endsWith('/veo/account'))return Response.json({busy:true,state:'working',message:'Preparing selected footage · 150 of 600 seconds',progress:{done:150,total:600,fraction:0.25}});
  throw new Error(`Unexpected request: ${url}`);
 }));
 const {VeoAnalysisPicker}=await import('./VeoAnalysisPicker');
 renderWithProviders(<VeoAnalysisPicker busy={false} onQueued={()=>undefined}/>);
 await userEvent.selectOptions(await screen.findByRole('combobox',{name:'Match'}),'progress-match');
 await userEvent.click(screen.getByRole('button',{name:'Analyse selected match'}));
 const bar=await screen.findByRole('progressbar',{name:'Preparing analysis clip'});
 await waitFor(()=>expect(bar).toHaveAttribute('aria-valuenow','25'));
 expect(bar).toHaveTextContent('25%');
 expect(screen.getByText(/150 of 600 seconds/)).toBeInTheDocument();
});

it("uses indeterminate progress while connecting instead of inventing a percentage",async()=>{
 vi.stubGlobal('fetch',vi.fn(async(url:string)=>{
  if(url.endsWith('/veo/library'))return Response.json([{id:'connecting-match',title:'Synthetic connecting match',available:true,duration_s:3600}]);
  if(url.endsWith('/veo/action'))return Response.json({accepted:true});
  if(url.endsWith('/veo/account'))return Response.json({busy:true,state:'working',message:'Connecting to the selected footage…',progress:null});
  throw new Error(`Unexpected request: ${url}`);
 }));
 const {VeoAnalysisPicker}=await import('./VeoAnalysisPicker');
 renderWithProviders(<VeoAnalysisPicker busy={false} onQueued={()=>undefined}/>);
 await userEvent.selectOptions(await screen.findByRole('combobox',{name:'Match'}),'connecting-match');
 await userEvent.click(screen.getByRole('button',{name:'Analyse selected match'}));
 const bar=await screen.findByRole('progressbar',{name:'Preparing analysis clip'});
 expect(bar).not.toHaveAttribute('aria-valuenow');
 expect(bar).not.toHaveTextContent('%');
});

it("lists U11 2026/27 Hudl games in their own group and imports a prepared Hudl window",async()=>{
 const posts:{url:string,body:unknown}[]=[];
 vi.stubGlobal('fetch',vi.fn(async(url:string,init?:RequestInit)=>{
  if(init?.method==='POST'){
   posts.push({url,body:JSON.parse(init.body as string)});
   return Response.json(url.endsWith('/hudl-jobs')?{id:'a'.repeat(32),state:'queued'}:{accepted:true});
  }
  if(url.endsWith('/me'))return Response.json({csrf_token:'fake'});
  if(url.endsWith('/veo/library'))return Response.json([{id:'veo-synthetic',title:'Synthetic Veo match',available:true,duration_s:3600}]);
  if(url.endsWith('/library'))return Response.json([
   {id:'hudl-u11',title:'261122 U11 v Synthetic (Game 1)',age_group:'U11',season_label:'2026/27',capture_key:'k1'},
   {id:'hudl-u12',title:'261122 U12 v Synthetic',age_group:'U12',season_label:'2026/27',capture_key:'k2'},
   {id:'hudl-old',title:'250913 U11 v Synthetic',age_group:'U11',season_label:'2025/26',capture_key:'k3'},
  ]);
  if(url.endsWith('/account'))return Response.json({busy:false,state:'done',match_id:'hudl-u11',analysis_ticket:'e'.repeat(32),configured:true,message:''});
  return Response.json([]);
 }));
 const {VeoAnalysisPicker}=await import('./VeoAnalysisPicker');
 renderWithProviders(<VeoAnalysisPicker busy={false} onQueued={()=>undefined}/>);
 const region=screen.getByRole('region',{name:'Analyse a Match'});
 expect(within(region).getByRole('heading',{name:'Analyse a Match'})).toBeInTheDocument();
 const select=await screen.findByRole('combobox',{name:'Match'});
 const hudl=await within(select).findByRole('group',{name:'Hudl · U11 2026/27'});
 expect(within(hudl).getAllByRole('option').map(o=>o.textContent)).toEqual(['261122 U11 v Synthetic (Game 1)']);
 expect(within(within(select).getByRole('group',{name:'Veo'})).getAllByRole('option').map(o=>o.textContent)).toEqual(['Synthetic Veo match']);
 await userEvent.selectOptions(select,'hudl:hudl-u11');
 await userEvent.clear(screen.getByRole('spinbutton',{name:'Start minute'}));
 await userEvent.type(screen.getByRole('spinbutton',{name:'Start minute'}),'4');
 await userEvent.click(screen.getByRole('button',{name:'Analyse selected match'}));
 await waitFor(()=>expect(posts).toEqual([
  {url:expect.stringMatching(/\/account\/action$/),body:{action:'analysis',match_id:'hudl-u11',start_s:240,duration_s:600}},
  {url:'/_admin/api/video-analytics/hudl-jobs',body:{ticket:'e'.repeat(32)}}
 ]));
});

it("pre-analysis scans ten minutes from minute five and says why",async()=>{
 const posts:{url:string,body:unknown}[]=[];const queued:string[]=[];
 vi.stubGlobal('fetch',vi.fn(async(url:string,init?:RequestInit)=>{
  if(init?.method==='POST'){
   posts.push({url,body:JSON.parse(init.body as string)});
   return Response.json(url.endsWith('/veo-jobs')?{id:'d'.repeat(32),state:'queued'}:{accepted:true});
  }
  if(url.endsWith('/me'))return Response.json({csrf_token:'fake'});
  if(url.endsWith('/veo/library'))return Response.json([{id:'veo-full',title:'Synthetic full match',available:true,duration_s:3000}]);
  if(url.endsWith('/veo/account'))return Response.json({busy:false,state:'done',match_id:'veo-full',analysis_ticket:'9'.repeat(32)});
  return Response.json([]);
 }));
 const {VeoAnalysisPicker}=await import('./VeoAnalysisPicker');
 renderWithProviders(<VeoAnalysisPicker busy={false} onQueued={id=>queued.push(id)}/>);
 await userEvent.selectOptions(await screen.findByRole('combobox',{name:'Match'}),'veo-full');
 expect(screen.getByText(/Pre-analysis scans 5:00–15:00/)).toBeInTheDocument();
 await userEvent.click(screen.getByRole('button',{name:'Pre-analysis'}));
 await waitFor(()=>expect(posts).toEqual([
  {url:expect.stringContaining('/veo/action'),body:{action:'analysis',match_id:'veo-full',start_s:300,duration_s:600,panorama:true}},
  {url:'/_admin/api/video-analytics/veo-jobs',body:{ticket:'9'.repeat(32)}}
 ]));
 await waitFor(()=>expect(queued).toEqual(['d'.repeat(32)]));
});

it("pre-analysis is unavailable while another analysis runs",async()=>{
 vi.stubGlobal('fetch',vi.fn(async()=>Response.json([{id:'veo-full',title:'Synthetic full match',available:true,duration_s:3000}])));
 const {VeoAnalysisPicker}=await import('./VeoAnalysisPicker');
 renderWithProviders(<VeoAnalysisPicker busy onQueued={()=>undefined}/>);
 await userEvent.selectOptions(await screen.findByRole('combobox',{name:'Match'}),'veo-full');
 expect(screen.getByRole('button',{name:'Pre-analysis'})).toBeDisabled();
});

it("shows clip preparation on the Pre-analysis button it started from",async()=>{
 vi.stubGlobal('fetch',vi.fn(async(url:string)=>{
  if(url.endsWith('/veo/library'))return Response.json([{id:'veo-full',title:'Synthetic full match',available:true,duration_s:3000}]);
  if(url.endsWith('/veo/action'))return Response.json({accepted:true});
  if(url.endsWith('/veo/account'))return Response.json({busy:true,state:'working',message:'Connecting to the selected footage…',progress:null});
  throw new Error(`Unexpected request: ${url}`);
 }));
 const {VeoAnalysisPicker}=await import('./VeoAnalysisPicker');
 renderWithProviders(<VeoAnalysisPicker busy={false} onQueued={()=>undefined}/>);
 await userEvent.selectOptions(await screen.findByRole('combobox',{name:'Match'}),'veo-full');
 await userEvent.click(screen.getByRole('button',{name:'Pre-analysis'}));
 expect(await screen.findByRole('button',{name:'Pre-analysing 5:00–15:00…'})).toBeDisabled();
 expect(screen.getByRole('button',{name:'Analyse selected match'})).toBeDisabled();
});

it("pre-analysis starts a minute after Veo's kick-off when Veo gives the halves",async()=>{
 const posts:unknown[]=[];
 vi.stubGlobal('fetch',vi.fn(async(url:string,init?:RequestInit)=>{
  if(init?.method==='POST'){posts.push(JSON.parse(init.body as string));return Response.json({accepted:true});}
  if(url.endsWith('/veo/library'))return Response.json([{id:'veo-late',title:'Synthetic late kick-off',available:true,duration_s:3904,halves:[[600,2156],[2314,3831]]}]);
  if(url.endsWith('/veo/account'))return Response.json({busy:true,state:'working',message:'Connecting…',progress:null});
  return Response.json([]);
 }));
 const {VeoAnalysisPicker}=await import('./VeoAnalysisPicker');
 renderWithProviders(<VeoAnalysisPicker busy={false} onQueued={()=>undefined}/>);
 await userEvent.selectOptions(await screen.findByRole('combobox',{name:'Match'}),'veo-late');
 expect(screen.getByText(/Pre-analysis scans 11:00–21:00/)).toBeInTheDocument();
 await userEvent.click(screen.getByRole('button',{name:'Pre-analysis'}));
 await waitFor(()=>expect(posts).toEqual([{action:'analysis',match_id:'veo-late',start_s:660,duration_s:600,panorama:true}]));
});

function serveWholePitchPicker(posts:{url:string,body:unknown}[]){
 vi.stubGlobal('fetch',vi.fn(async(url:string,init?:RequestInit)=>{
  if(init?.method==='POST'){posts.push({url,body:JSON.parse(init.body as string)});return Response.json(url.endsWith('-jobs')?{id:'a'.repeat(32),state:'queued'}:{accepted:true});}
  if(url.endsWith('/me'))return Response.json({csrf_token:'fake'});
  if(url.endsWith('/veo/library'))return Response.json([{id:'veo-synthetic',title:'Riverside vs Northgate',available:true,duration_s:3600,halves:[[600,2000],[2300,3500]]}]);
  if(url.includes('/hudl/')&&url.endsWith('/library'))return Response.json([{id:'hudl-u11',title:'261122 U11 v Synthetic',age_group:'U11',season_label:'2026/27',capture_key:'k1'}]);
  if(url.endsWith('/veo/account'))return Response.json({busy:false,state:'idle'});
  if(url.endsWith('/samples')||url.endsWith('/jobs'))return Response.json([]);
  return Response.json({});
 }));
}

// Owner decision 020 answered 29 Nov 2026 ("make whole pitch ticked by default"): it was unticked
// until then, and NL vs Boldmere went out twice without it.
it("asks for the whole pitch by default for Veo matches, Pre-analysis included (spec 880, owner decision 020)",async()=>{
 const posts:{url:string,body:unknown}[]=[];
 serveWholePitchPicker(posts);
 renderWithProviders(<VideoLabPage/>);
 const match=await screen.findByRole('combobox',{name:'Match'});
 await userEvent.selectOptions(match,'veo-synthetic');
 const tick=screen.getByRole('checkbox',{name:/Whole pitch \(Veo panorama\)/});
 expect(tick).toBeChecked();
 expect(screen.getByText(/about 0\.6 GB more read from Veo/i)).toBeInTheDocument();
 await userEvent.click(screen.getByRole('button',{name:'Pre-analysis'}));
 await waitFor(()=>expect(posts[0]).toEqual({url:expect.stringContaining('/veo/action'),body:{action:'analysis',match_id:'veo-synthetic',start_s:660,duration_s:600,panorama:true}}));
});

it("sends a follow-cam-only request once you untick Whole pitch",async()=>{
 const posts:{url:string,body:unknown}[]=[];
 serveWholePitchPicker(posts);
 renderWithProviders(<VideoLabPage/>);
 await userEvent.selectOptions(await screen.findByRole('combobox',{name:'Match'}),'veo-synthetic');
 await userEvent.click(screen.getByRole('checkbox',{name:/Whole pitch \(Veo panorama\)/}));
 await userEvent.click(screen.getByRole('button',{name:'Analyse selected match'}));
 await waitFor(()=>expect(posts[0]).toEqual({url:expect.stringContaining('/veo/action'),body:{action:'analysis',match_id:'veo-synthetic',start_s:0,duration_s:600}}));
});

it("offers no whole-pitch tick for a Hudl game",async()=>{
 vi.stubGlobal('fetch',vi.fn(async(url:string)=>{
  if(url.endsWith('/me'))return Response.json({csrf_token:'fake'});
  if(url.endsWith('/veo/library'))return Response.json([]);
  if(url.endsWith('/library'))return Response.json([{id:'hudl-u11',title:'261122 U11 v Synthetic (Game 1)',age_group:'U11',season_label:'2026/27',capture_key:'k1'}]);
  if(url.endsWith('/samples')||url.endsWith('/jobs'))return Response.json([]);
  return Response.json({});
 }));
 renderWithProviders(<VideoLabPage/>);
 const match=await screen.findByRole('combobox',{name:'Match'});
 await within(match).findByRole('group',{name:'Hudl · U11 2026/27'});
 await userEvent.selectOptions(match,'hudl:hudl-u11');
 expect(screen.queryByRole('checkbox',{name:/Whole pitch/})).not.toBeInTheDocument();
});

it("lists Hudl games with Hudl's extra-wide angle in their own group and analyses one",async()=>{
 const posts:{url:string,body:unknown}[]=[];
 vi.stubGlobal('fetch',vi.fn(async(url:string,init?:RequestInit)=>{
  if(init?.method==='POST'){posts.push({url,body:JSON.parse(init.body as string)});return Response.json({accepted:true});}
  if(url.endsWith('/me'))return Response.json({csrf_token:'fake'});
  if(url.endsWith('/veo/library'))return Response.json([]);
  if(url.endsWith('/library'))return Response.json([
   {id:'hudl-u11-wide',title:'261122 U11 v Synthetic (Game 1)',age_group:'U11',season_label:'2026/27',capture_key:'k1',angles:['Tactical','ExtraWideTactical']},
   {id:'hudl-u10-wide',title:'260426 U10 v Synthetic (A)',age_group:'U10',season_label:'2025/26',capture_key:'k2',angles:['Tactical','ExtraWideTactical']},
   {id:'hudl-u12-single',title:'261108 U12 v Synthetic',age_group:'U12',season_label:'2026/27',capture_key:'k3',angles:['Angle 1']},
  ]);
  if(url.endsWith('/account'))return Response.json({busy:false,state:'idle',configured:true,message:''});
  return Response.json([]);
 }));
 const {VeoAnalysisPicker}=await import('./VeoAnalysisPicker');
 renderWithProviders(<VeoAnalysisPicker busy={false} onQueued={()=>undefined}/>);
 const select=await screen.findByRole('combobox',{name:'Match'});
 const wide=await within(select).findByRole('group',{name:'Hudl · extra-wide angle'});
 expect(within(wide).getAllByRole('option').map(o=>o.textContent)).toEqual(['260426 U10 v Synthetic (A)']);
 expect(within(within(select).getByRole('group',{name:'Hudl · U11 2026/27'})).getAllByRole('option').map(o=>o.textContent)).toEqual(['261122 U11 v Synthetic (Game 1)']);
 await userEvent.selectOptions(select,'hudl:hudl-u10-wide');
 await userEvent.click(screen.getByRole('button',{name:'Analyse selected match'}));
 await waitFor(()=>expect(posts).toEqual([
  {url:expect.stringMatching(/\/account\/action$/),body:{action:'analysis',match_id:'hudl-u10-wide',start_s:0,duration_s:600}}
 ]));
});

it("hands a whole match to the server, which runs it with no page open (app spec 1230)",async()=>{
 localStorage.setItem('video-lab-whole-match',JSON.stringify({match:'old',title:'Old',windows:[{start_s:0,duration_s:600}],next:0}));
 const helperActions:unknown[]=[];const plans:unknown[]=[];let saved:unknown=null;
 vi.stubGlobal('fetch',vi.fn(async(url:string,init?:RequestInit)=>{
  if(url.endsWith('/me'))return Response.json({csrf_token:'fake'});
  if(url.endsWith('/veo/library'))return Response.json([{id:'veo-whole',title:'Synthetic whole match',available:true,duration_s:1500}]);
  if(url.endsWith('/veo/action')){helperActions.push(JSON.parse(init!.body as string));return Response.json({accepted:true});}
  if(url.endsWith('/whole-match')&&init?.method==='POST'){const body=JSON.parse(init.body as string);plans.push(body);saved={...body,next:0,phase:'waiting',stop:false,jobs:[],message:'Waiting to start the first window.'};return Response.json(saved,{status:202});}
  if(url.endsWith('/whole-match'))return Response.json(saved);
  return Response.json([]);
 }));
 const {VeoAnalysisPicker}=await import('./VeoAnalysisPicker');
 renderWithProviders(<VeoAnalysisPicker busy={false} onQueued={()=>undefined}/>);
 await waitFor(()=>expect(localStorage.getItem('video-lab-whole-match')).toBeNull());
 await userEvent.selectOptions(await screen.findByRole('combobox',{name:'Match'}),'veo-whole');
 await userEvent.click(screen.getByRole('button',{name:'Analyse whole match'}));
 await waitFor(()=>expect(plans).toEqual([{match_id:'veo-whole',title:'Synthetic whole match',windows:[{start_s:0,duration_s:600},{start_s:588,duration_s:600},{start_s:1176,duration_s:324}]}]));
 expect(helperActions).toEqual([]);  // the server asks the helper, not the page
 expect(await screen.findByRole('status',{name:'Whole match progress'})).toHaveTextContent('Waiting to start the first window.');
 expect(screen.getByRole('button',{name:'Analyse whole match'})).toBeDisabled();
});

it("shows the server's progress and stops after the current window",async()=>{
 const stops:string[]=[];let saved:Record<string,unknown>={match_id:'veo-whole',title:'Synthetic whole match',windows:[{start_s:0,duration_s:600},{start_s:588,duration_s:600},{start_s:1176,duration_s:324}],next:2,phase:'analysing',stop:false,jobs:['a','b'],message:'Analysing window 2 of 3.'};
 vi.stubGlobal('fetch',vi.fn(async(url:string,init?:RequestInit)=>{
  if(url.endsWith('/me'))return Response.json({csrf_token:'fake'});
  if(url.endsWith('/veo/library'))return Response.json([]);
  if(url.endsWith('/whole-match/stop')){stops.push(String((init?.headers as Record<string,string>)['X-CSRF-Token']));saved={...saved,stop:true,message:'Stopping after the current window.'};return Response.json(saved);}
  if(url.endsWith('/whole-match'))return Response.json(saved);
  return Response.json([]);
 }));
 const {VeoAnalysisPicker}=await import('./VeoAnalysisPicker');
 renderWithProviders(<VeoAnalysisPicker busy={false} onQueued={()=>undefined}/>);
 const status=await screen.findByRole('status',{name:'Whole match progress'});
 expect(status).toHaveTextContent('Synthetic whole match');
 expect(status).toHaveTextContent('Analysing window 2 of 3.');
 await userEvent.click(within(status).getByRole('button',{name:'Stop after this window'}));
 await waitFor(()=>expect(stops).toEqual(['fake']));
 expect(await screen.findByText('Stopping after the current window.')).toBeInTheDocument();
 expect(within(screen.getByRole('status',{name:'Whole match progress'})).queryByRole('button',{name:'Stop after this window'})).toBeNull();
});

it("keeps checking a window being prepared while the tab is hidden (12 Dec 2026)",async()=>{
 localStorage.clear();
 let checks=0;const posts:string[]=[];
 vi.stubGlobal('fetch',vi.fn(async(url:string)=>{
  if(url.endsWith('/me'))return Response.json({csrf_token:'fake'});
  if(url.endsWith('/veo/library'))return Response.json([{id:'veo-hidden',title:'Synthetic hidden tab',available:true,duration_s:1500}]);
  if(url.endsWith('/veo/action'))return Response.json({accepted:true});
  if(url.endsWith('/veo/account')){checks++;return Response.json(checks<2?{busy:true,state:'preparing',match_id:'veo-hidden'}:{busy:false,state:'done',match_id:'veo-hidden',analysis_ticket:'e'.repeat(32)});}
  if(url.endsWith('/veo-jobs')){posts.push(url);return Response.json({id:'a'.repeat(32)});}
  return Response.json([]);
 }));
 const {VeoAnalysisPicker}=await import('./VeoAnalysisPicker');
 const queued:string[]=[];
 renderWithProviders(<VeoAnalysisPicker busy={false} onQueued={id=>queued.push(id)}/>);
 await userEvent.selectOptions(await screen.findByRole('combobox',{name:'Match'}),'veo-hidden');
 focusManager.setFocused(false);
 try {
  await userEvent.click(screen.getByRole('button',{name:'Analyse selected match'}));
  await waitFor(()=>expect(queued).toEqual(['a'.repeat(32)]),{timeout:5000});
  expect(posts.length).toBe(1);
 } finally { focusManager.setFocused(undefined); }
},10000);

it("hands a whole Hudl match to the server with its source (app spec 1400)",async()=>{
 localStorage.clear();
 const plans:unknown[]=[];let saved:unknown=null;
 vi.stubGlobal('fetch',vi.fn(async(url:string,init?:RequestInit)=>{
  if(url.endsWith('/me'))return Response.json({csrf_token:'fake'});
  if(url.endsWith('/veo/library'))return Response.json([]);
  if(url.endsWith('/library'))return Response.json([{id:'hudl-whole',title:'261206 U11 v Synthetic (A)',age_group:'U11',season_label:'2026/27',capture_key:'k1',duration_s:1500}]);
  if(url.endsWith('/whole-match')&&init?.method==='POST'){const body=JSON.parse(init.body as string);plans.push(body);saved={...body,next:0,phase:'waiting',stop:false,jobs:[],message:'Waiting to start the first window.'};return Response.json(saved,{status:202});}
  if(url.endsWith('/whole-match'))return Response.json(saved);
  if(url.endsWith('/account'))return Response.json({busy:false,state:'idle',configured:true,message:''});
  return Response.json([]);
 }));
 const {VeoAnalysisPicker}=await import('./VeoAnalysisPicker');
 renderWithProviders(<VeoAnalysisPicker busy={false} onQueued={()=>undefined}/>);
 const select=await screen.findByRole('combobox',{name:'Match'});
 await within(select).findByRole('group',{name:'Hudl · U11 2026/27'});
 await userEvent.selectOptions(select,'hudl:hudl-whole');
 expect(screen.getByText(/Analyse whole match runs 3 windows/)).toBeInTheDocument();
 await userEvent.click(screen.getByRole('button',{name:'Analyse whole match'}));
 await waitFor(()=>expect(plans).toEqual([{match_id:'hudl-whole',title:'261206 U11 v Synthetic (A)',source:'hudl',windows:[{start_s:0,duration_s:600},{start_s:588,duration_s:600},{start_s:1176,duration_s:324}]}]));
 expect(await screen.findByRole('status',{name:'Whole match progress'})).toHaveTextContent('Waiting to start the first window.');
});
