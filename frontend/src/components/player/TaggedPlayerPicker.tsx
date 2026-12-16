import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import { useHudlLibrary } from '../../api/hudl';
import { Button } from '../ui/Button';
import { sameCode } from '../../lib/codes';
import { looksLikePlayer, playerChoices } from '../../lib/hudlPlayer';
import { storageRemove } from '../../lib/safeStorage';
export function TaggedPlayerPicker(){
 const navigate=useNavigate();const qc=useQueryClient();const [code,setCode]=useState('');
 const tags=useQuery<{name:string;moments:number;matches:number}[]>({queryKey:['tagged-player-codes'],queryFn:async()=>{const r=await fetch('/api/players/tagged-codes');if(!r.ok)throw new Error('Tags unavailable');return r.json();},retry:false});
 // Owner request 4 December 2026: players only, each once under the spelling shown across the app.
 const remote=useHudlLibrary();const names=playerChoices(remote.data,(tags.data||[]).map(t=>t.name).filter(looksLikePlayer));
 const pick=useMutation({mutationFn:async()=>{const imported=(tags.data||[]).find(t=>sameCode(t.name,code))?.name;if(!imported){const r=await api.playerFromHudlTag(code);storageRemove('fm.hudl.player');return '/player/'+r.player_id;}const r=await fetch('/api/players/from-tag',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({category:imported})});const d=await r.json().catch(()=>({detail:'Could not choose that player. Please retry.'}));if(!r.ok)throw new Error(d.detail||'Could not choose that player. Please retry.');storageRemove('fm.hudl.player');return '/player/'+d.player_id;},onSuccess:path=>{void qc.invalidateQueries();navigate(path);}});
 return <section className="panel mb-6 space-y-3 p-5" aria-label="Choose from video tags"><h2 className="font-semibold">Choose a tagged player</h2><p className="text-sm text-fg-muted">Select your player's exact code from the videos. This explicitly identifies that code as your player; other overlapping tags are not attributed to them. Only the age group selected in Library is indexed after a refresh (tag metadata only).</p><div className="flex flex-wrap gap-3"><select className="field max-w-md" aria-label="Player from video tags" value={code} onChange={e=>setCode(e.target.value)}><option value="">Select a tagged name…</option>{names.map(n=><option key={n}>{n}</option>)}</select><Button variant="primary" disabled={!code||pick.isPending} onClick={()=>pick.mutate()}>Choose tagged player</Button></div>{pick.isError&&<p role="alert" className="text-danger">{pick.error.message}</p>}</section>;
}
