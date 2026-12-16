import { scopedHudlAction } from "../lib/archiveFilters";
import { useQuery } from '@tanstack/react-query';
import { helperBase, helperFetch, localiseHelperUrls } from './helperBase';
import { useHelperEnabled } from './hostedPermissions';
import { displayLibrary } from '../lib/hudlPlayer';
export const HUDL = helperBase();
export type HudlMoment = {id:string; category:string; time_s:number; duration_s:number; actions?:string[];
 /** The code as tagged in Hudl, when it is another spelling of the player now shown (lib/playerNames). */
 spelling?:string};
export type HudlMatch = {id:string; title:string; age_group:string; age_groups?:string[]; capture_key:string; season_label?:string; tag_status?:"synced"|"unsynced"|"none"|"unavailable"; tag_error?:string; thumbnail_url?:string|null; poster_url?:string|null; poster_checked_at?:number; moments?:HudlMoment[]; duration_s?:number;
 /** Spec 920: the video's angle names from Hudl's library listing, when a refresh recorded them. */
 angles?:string[];
 /** Owner request 2026-11-14: a Veo match standing in on the Library when Hudl is hidden. */
 source?:"veo"; score?:{ours:number;theirs:number}|null};
export type HudlProgress = {label:string; step:number; steps:number; done:number; total:number; fraction:number; eta_s:number|null};
export type HudlStatus = {state:string; message:string; busy:boolean; syncing?:boolean; tag_age_group?:string|null; progress?:HudlProgress|null; catalogue_checked_at?:number|null; configured:boolean; secret_store?:string; platform?:"mac"|"windows"; match_id?:string; filename?:string; download_url?:string; download_kind?:"match"|"moments"|"reel"; stream_url?:string; failed_kind?:"reel"|"batch"|null};
export async function hudlRequest<T>(path:string,body?:unknown):Promise<T> {
 const response=await helperFetch(HUDL+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(path==='/account/action'?scopedHudlAction(body):body)});
 const data=localiseHelperUrls(await response.json().catch(()=>({detail:'Hudl helper unavailable. Start it on the Mac (run the installer), then try again.'})),HUDL); if(!response.ok)throw Object.assign(new Error(data.detail||'Hudl helper unavailable'),{status:response.status});return data;
}
export function useHudlStatus(){return useQuery<HudlStatus>({enabled:useHelperEnabled('hudl'),queryKey:['hudl-account'],queryFn:()=>hudlRequest('/account'),retry:false,refetchInterval:q=>q.state.data?.busy?1500:10000});}
export function useHudlLibrary(){return useQuery<HudlMatch[]>({enabled:useHelperEnabled('hudl'),queryKey:['hudl-library'],queryFn:async()=>displayLibrary(await hudlRequest<HudlMatch[]>('/library')),retry:false,refetchInterval:15000,refetchOnWindowFocus:'always',refetchOnReconnect:'always'});}

/** Actual Hudl library memberships take precedence over legacy title-derived ages. */
export function hudlAgeGroups(match: HudlMatch): string[] {
 return match.age_groups?.length ? match.age_groups : [match.age_group];
}

/** Background tag indexing yields to any user action, so it never blocks the UI. */
export function hudlBlocked(status?: HudlStatus): boolean {
 return Boolean(status?.busy && !status.syncing);
}

export type DownloadFile = {name:string; size:number; modified:number};
/** Spec 1170: the network share the gateway mounted into a hosted library (null elsewhere). */
export type DownloadShare = {folder:string; label:string; available:boolean; in_use:boolean};
export type DownloadFolderInfo = {folder:string; default_folder:string; is_default:boolean; free_bytes:number|null; files:DownloadFile[];
 saved_unavailable?:boolean; share?:DownloadShare|null};
export function useDownloadFolder(){return useQuery<DownloadFolderInfo>({enabled:useHelperEnabled('hudl'),queryKey:['hudl-downloads'],queryFn:()=>hudlRequest('/downloads'),retry:false});}

/** Spec 190: one completed download recorded by the helper. */
export type DownloadEntry = {kind:"match"|"moments"|"reel"; match_id:string|null; matches:string[]; title:string|null; file:string; url:string;
 moment_count:number; codes:string[]; combined:boolean; created:number; size:number; modified:number};
export function useDownloadIndex(){return useQuery<DownloadEntry[]>({enabled:useHelperEnabled('hudl'),queryKey:['hudl-download-index'],queryFn:()=>hudlRequest('/downloads/index'),retry:false,refetchInterval:30000});}
export type DownloadState = {match:boolean; moments:boolean};
/** Per match: is the full match downloaded, are any of its moments. */
export function downloadState(entries: DownloadEntry[] | undefined): Map<string, DownloadState> {
 const state = new Map<string, DownloadState>();
 for (const e of entries ?? []) for (const id of e.matches?.length ? e.matches : e.match_id ? [e.match_id] : []) {
  const s = state.get(id) ?? {match:false, moments:false};
  if (e.kind === "match") s.match = true; else s.moments = true;
  state.set(id, s);
 }
 return state;
}
