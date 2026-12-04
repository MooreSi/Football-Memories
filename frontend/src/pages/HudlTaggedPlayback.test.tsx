import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { renderWithProviders, stubFetch } from '../test/render';
import { HudlMatchPage } from './HudlMatchPage';

afterEach(()=>vi.unstubAllGlobals());
const library=[{id:'synthetic-a',title:'U11 v Rovers (A)',age_group:'U11',tag_status:'synced',moments:[{id:'m2',category:'Sam Example',time_s:40,duration_s:5},{id:'m1',category:'Sam Example',time_s:10,duration_s:5},{id:'m3',category:'Goal',time_s:20,duration_s:5}]}];
function open(status:object={configured:true,state:'ready',busy:false,match_id:'synthetic-a',stream_url:'http://127.0.0.1:8766/stream/x/playlist.m3u8'}){
 stubFetch({'http://127.0.0.1:8766/library':library,'http://127.0.0.1:8766/account':status,'http://127.0.0.1:8766/account/action':{accepted:true}});
 renderWithProviders(<Routes><Route path='/hudl/:id' element={<HudlMatchPage/>}/></Routes>,'/hudl/synthetic-a');
}
const actions=()=>vi.mocked(fetch).mock.calls.filter(c=>String(c[0]).endsWith('/account/action')).map(c=>JSON.parse(String(c[1]?.body)));

it('plays the chosen player tagged moments one after another from the first',async()=>{
 open();const user=userEvent.setup();
 await screen.findByRole('option',{name:'Sam Example'});
 await user.selectOptions(screen.getByLabelText('Tagged code / player'),'Sam Example');
 await user.click(screen.getByRole('button',{name:'Play Tagged (2)'}));
 expect(screen.getByRole('status',{name:'Tagged playback'})).toHaveTextContent('Playing tagged moment 1 of 2');
 expect(screen.getByRole('status',{name:'Tagged playback'})).toHaveTextContent('0:10');
 await user.click(screen.getByRole('button',{name:'Stop tagged playback'}));
 expect(screen.queryByRole('status',{name:'Tagged playback'})).toBeNull();
});

it('asks whether to download separate files or one combined video',async()=>{
 open();const user=userEvent.setup();
 await screen.findByRole('option',{name:'Sam Example'});
 await user.selectOptions(screen.getByLabelText('Tagged code / player'),'Sam Example');
 await user.click(screen.getByRole('button',{name:'Download player / code moments'}));
 const dialog=screen.getByRole('dialog',{name:'Download 2 moments'});
 expect(actions().filter(a=>a.action==='clips')).toEqual([]);
 await user.click(within(dialog).getByRole('button',{name:/One combined video/}));
 expect(actions()).toContainEqual({action:'clips',match_id:'synthetic-a',moment_ids:['m2','m1'],combined:true});
 expect(screen.queryByRole('dialog')).toBeNull();
});

it('downloads separate files when chosen, and cancel sends nothing',async()=>{
 open();const user=userEvent.setup();
 await screen.findByRole('option',{name:'Sam Example'});
 await user.click(screen.getByRole('button',{name:'Download all moments'}));
 await user.click(within(screen.getByRole('dialog')).getByRole('button',{name:'Cancel'}));
 expect(actions().filter(a=>a.action==='clips')).toEqual([]);
 await user.click(screen.getByRole('button',{name:'Download all moments'}));
 await user.click(within(screen.getByRole('dialog')).getByRole('button',{name:/Separate files/}));
 expect(actions()).toContainEqual({action:'clips',match_id:'synthetic-a',moment_ids:['m2','m1','m3'],combined:false});
});

it('does not let background tag indexing block streaming this match',async()=>{
 open({configured:true,state:'syncing',busy:true,syncing:true,message:'Indexing tags'});
 await screen.findByRole('option',{name:'Sam Example'});
 await vi.waitFor(()=>expect(actions()).toContainEqual({action:'stream',match_id:'synthetic-a'}));
});

it('outlines the playing moment in green',async()=>{
 open();const user=userEvent.setup();
 await screen.findByRole('option',{name:'Sam Example'});
 await user.selectOptions(screen.getByLabelText('Tagged code / player'),'Sam Example');
 await user.click(screen.getByRole('button',{name:'Play Tagged (2)'}));
 const playing=screen.getByRole('listitem',{current:true});
 expect(playing).toHaveTextContent('0:10');
 expect(playing.className).toMatch(/border-ok/);
 expect(screen.getAllByRole('listitem').filter(li=>li.className.includes('border-ok'))).toHaveLength(1);
});

it('shows export progress with the step and time left',async()=>{
 open({configured:true,state:'exporting',busy:true,match_id:'synthetic-a',message:'Saving moments',progress:{label:'Encoding moments',step:2,steps:2,done:3,total:12,fraction:0.25,eta_s:95}});
 const bar=await screen.findByRole('progressbar',{name:'Download progress'});
 expect(bar).toHaveAttribute('aria-valuenow','25');
 expect(screen.getByText(/Step 2 of 2: Encoding moments/)).toBeInTheDocument();
 expect(screen.getByText(/about 2 min left/)).toBeInTheDocument();
});

it('opens at a linked moment',async()=>{
 stubFetch({'http://127.0.0.1:8766/library':library,'http://127.0.0.1:8766/account':{configured:true,state:'ready',busy:false,match_id:'synthetic-a',stream_url:'http://127.0.0.1:8766/stream/x/playlist.m3u8'},'http://127.0.0.1:8766/account/action':{accepted:true}});
 renderWithProviders(<Routes><Route path='/hudl/:id' element={<HudlMatchPage/>}/></Routes>,'/hudl/synthetic-a?moment=m3');
 const playing=await screen.findByRole('listitem',{current:true});
 expect(playing).toHaveTextContent('0:20');
});

// Owner report 2026-11-17: Next during Play Tagged ended the queue and the match just played on.
it('keeps Play Tagged going when Next or Previous moves between the queued moments',async()=>{
 open();const user=userEvent.setup();
 await screen.findByRole('option',{name:'Sam Example'});
 await user.click(screen.getByRole('button',{name:'Play Tagged (3)'}));
 const bar=()=>screen.getByRole('status',{name:'Tagged playback'});
 const video=document.querySelector('video')!;
 // Each timeupdate gets its own render, as in a browser (they arrive about 250 ms apart).
 const at=(s:number)=>act(()=>{Object.defineProperty(video,'currentTime',{configurable:true,writable:true,value:s});video.dispatchEvent(new Event('timeupdate'));});
 expect(bar()).toHaveTextContent('Playing tagged moment 1 of 3');
 await user.click(screen.getByRole('button',{name:/Next tagged moment/}));
 expect(bar()).toHaveTextContent('Playing tagged moment 2 of 3');
 expect(bar()).toHaveTextContent('0:20');
 await at(21); await at(26);
 expect(bar()).toHaveTextContent('Playing tagged moment 3 of 3');
 expect(bar()).toHaveTextContent('0:40');
 await at(42);
 await user.keyboard('b');
 // The video still reports 0:42 until the seek lands: that must not count as moment 2 ending.
 await at(42);
 expect(bar()).toHaveTextContent('Playing tagged moment 2 of 3');
 await at(20); await at(26);
 expect(bar()).toHaveTextContent('Playing tagged moment 3 of 3');
 await at(40); await at(46);
 expect(screen.queryByRole('status',{name:'Tagged playback'})).toBeNull();
});

// Owner request 2026-12-03: picking a moment plays it at once and carries on through the
// moments shown after it, without pressing Play Tagged.
it('plays a clicked moment and carries on through the moments after it',async()=>{
 open();const user=userEvent.setup();
 const list=await screen.findByRole('region',{name:'Hudl tagged moments'});
 const video=document.querySelector('video')!;
 const play=vi.spyOn(video,'play').mockResolvedValue(undefined);
 Object.defineProperty(video,'readyState',{configurable:true,value:4});
 const at=(s:number)=>act(()=>{Object.defineProperty(video,'currentTime',{configurable:true,writable:true,value:s});video.dispatchEvent(new Event('timeupdate'));});
 await user.click(within(list).getByRole('button',{name:/0:20/}));
 const bar=()=>screen.getByRole('status',{name:'Tagged playback'});
 expect(bar()).toHaveTextContent('Playing tagged moment 1 of 2');
 expect(bar()).toHaveTextContent('0:20');
 expect(play).toHaveBeenCalled();
 expect(video.currentTime).toBe(20);
 await at(21); await at(26);
 expect(bar()).toHaveTextContent('Playing tagged moment 2 of 2');
 expect(bar()).toHaveTextContent('0:40');
 expect(video.currentTime).toBe(40);
 await at(41); await at(46);
 expect(screen.queryByRole('status',{name:'Tagged playback'})).toBeNull();
});

it('keeps to the chosen player when a clicked moment carries on',async()=>{
 open();const user=userEvent.setup();
 await screen.findByRole('option',{name:'Sam Example'});
 await user.selectOptions(screen.getByLabelText('Tagged code / player'),'Sam Example');
 const list=screen.getByRole('region',{name:'Hudl tagged moments'});
 await user.click(within(list).getByRole('button',{name:/0:10/}));
 expect(screen.getByRole('status',{name:'Tagged playback'})).toHaveTextContent('Playing tagged moment 1 of 2');
});

// Owner request 4 December 2026: picking a code or player in the rail loads its tagged
// moments and plays them at once, from the first.
it('plays a code picked in the rail at once, and the codes picked with it',async()=>{
 open();const user=userEvent.setup();
 const rail=await screen.findByRole('group',{name:'Moments'});
 const video=document.querySelector('video')!;
 const play=vi.spyOn(video,'play').mockResolvedValue(undefined);
 Object.defineProperty(video,'readyState',{configurable:true,value:4});
 const bar=()=>screen.getByRole('status',{name:'Tagged playback'});
 await user.click(within(rail).getByRole('button',{name:/^Goal/}));
 expect(bar()).toHaveTextContent('Playing tagged moment 1 of 1');
 expect(bar()).toHaveTextContent('0:20');
 expect(play).toHaveBeenCalled();
 expect(video.currentTime).toBe(20);
 await user.click(within(screen.getByRole('group',{name:'Players'})).getByRole('button',{name:/^Sam Example/}));
 expect(bar()).toHaveTextContent('Playing tagged moment 1 of 3');
 expect(video.currentTime).toBe(10);
 await user.click(within(rail).getByRole('button',{name:/^Goal/}));
 expect(bar()).toHaveTextContent('Playing tagged moment 1 of 2');
 await user.click(within(screen.getByRole('group',{name:'Players'})).getByRole('button',{name:/^Sam Example/}));
 expect(screen.queryByRole('status',{name:'Tagged playback'})).toBeNull();
});

// Owner request 4 December 2026: the narrow-screen dropdown plays its choice at once too.
it('plays a code or player chosen in the dropdown at once',async()=>{
 open();const user=userEvent.setup();
 await screen.findByRole('option',{name:'Sam Example'});
 const video=document.querySelector('video')!;
 vi.spyOn(video,'play').mockResolvedValue(undefined);
 Object.defineProperty(video,'readyState',{configurable:true,value:4});
 await user.selectOptions(screen.getByLabelText('Tagged code / player'),'Sam Example');
 const bar=()=>screen.getByRole('status',{name:'Tagged playback'});
 expect(bar()).toHaveTextContent('Playing tagged moment 1 of 2');
 expect(video.currentTime).toBe(10);
 await user.selectOptions(screen.getByLabelText('Tagged code / player'),'Goal');
 expect(bar()).toHaveTextContent('Playing tagged moment 1 of 1');
 expect(video.currentTime).toBe(20);
 // Later the same day (owner): "All tagged moments" plays them all rather than stopping.
 await user.selectOptions(screen.getByLabelText('Tagged code / player'),'All tagged moments');
 expect(bar()).toHaveTextContent('Playing tagged moment 1 of 3');
 expect(video.currentTime).toBe(10);
});

// Owner request 4 December 2026: ALL MOMENTS in the rail plays every tagged moment at once.
it('plays every tagged moment from ALL MOMENTS in the rail',async()=>{
 open();const user=userEvent.setup();
 const rail=await screen.findByRole('group',{name:'Moments'});
 const video=document.querySelector('video')!;
 vi.spyOn(video,'play').mockResolvedValue(undefined);
 Object.defineProperty(video,'readyState',{configurable:true,value:4});
 const bar=()=>screen.getByRole('status',{name:'Tagged playback'});
 await user.click(within(rail).getByRole('button',{name:/^Goal/}));
 expect(bar()).toHaveTextContent('Playing tagged moment 1 of 1');
 const all=screen.getByRole('button',{name:/^ALL MOMENTS/});
 await user.click(all);
 expect(bar()).toHaveTextContent('Playing tagged moment 1 of 3');
 expect(bar()).toHaveTextContent('0:10');
 expect(video.currentTime).toBe(10);
 expect(all).toHaveAttribute('aria-pressed','true');
});
