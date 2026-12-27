import { useQuery } from "@tanstack/react-query";
import { lazy, Suspense, type ReactNode } from "react";
import { FlaskConical } from "lucide-react";
import { Link, NavLink } from "react-router-dom";
import { selectVideoLabEndpoint } from "../api/videoLabEndpoint";
import { HOSTED } from "../api/hostedFlag";
import { Spinner } from "./ui/Spinner";
const PlayerLabPage=lazy(()=>import("../pages/PlayerLabPage"));
const PlayerLabNextPage=lazy(()=>import("../pages/PlayerLabNextPage"));
/** `player_tags` (spec 1720) is its own switch, not a lab: the gateway reports it beside `labs`, and a lab grant does not open it. */
export type LabFeature="player_lab"|"player_lab_next"|"video_lab"|"player_tags";
export function allowedLabIdentity(me:unknown,hosted:boolean,feature:LabFeature="player_lab"):string|null {
  if(!hosted||!me||typeof me!=="object")return null;
  const m=me as {role?:unknown;stage?:unknown;email?:unknown;labs?:Record<string,unknown>;player_tags?:unknown};
  // Owner request 2026-12-04: the new layout preview is the admin's alone; a lab grant does not open it.
  const allowed=feature==="player_tags" ? m.player_tags===true : feature==="player_lab_next" ? m.role==="admin" : m.labs ? m.labs[feature]===true : m.role==="admin";
  return allowed&&m.stage==="full"&&typeof m.email==="string"&&m.email.length>0?m.email.toLowerCase():null;
}
/** The signed-in account when it may use this lab, else null. */
export function useLabIdentity(feature:LabFeature) {
  return useQuery({queryKey:["lab-access",feature],enabled:HOSTED,retry:false,staleTime:0,refetchOnMount:"always",refetchInterval:60_000,
    queryFn:async()=>{const r=await fetch("/_portal/api/me",{credentials:"same-origin",cache:"no-store",headers:{Accept:"application/json"}});
      if(!r.ok)throw new Error("Admin check unavailable");
      const me=await r.json();
      if(feature==="video_lab")selectVideoLabEndpoint(me.role);
      return allowedLabIdentity(me,HOSTED,feature);}});
}
/** Feature presentation gate; no new privileged API, library or cross-user capability. */
export function PlayerLabAccess({children,quiet=false,feature="player_lab"}:{children:(account:string)=>ReactNode;quiet?:boolean;feature?:LabFeature}) {
  const identity=useLabIdentity(feature);
  if(HOSTED&&identity.isPending)return quiet?null:<Spinner label="Checking admin access"/>;
  if(!HOSTED||identity.isError||!identity.data)return quiet?null:<div className="panel p-6"><h1 className="text-xl font-semibold">Admin testing area</h1><p className="mt-2 text-fg-muted">Only the signed-in admin or a user granted access with completed verification can open this lab. Enable it in Advanced settings.</p><Link className="mt-4 inline-block text-accent" to="/player">Back to My Player</Link></div>;
  return children(identity.data);
}
export function PlayerLabLink(){
  return <PlayerLabAccess quiet>{()=> <NavLink to="/player-lab" title="Player Lab · Private preview" aria-label="Player Lab · private preview"
    className={({isActive})=>`screen-link player-lab-tab ${isActive?"is-active":""}`}>
    {({isActive})=><><FlaskConical size={18} aria-hidden/><span className={isActive?"nav-label active-label":"nav-label"} aria-hidden>Player Lab</span></>}
  </NavLink>}</PlayerLabAccess>;
}
export function PlayerLabNextLink(){return <PlayerLabAccess quiet feature="player_lab_next">{()=><Link to="/player-lab/next" className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-3 py-2 text-xs font-semibold text-accent hover:border-accent">Try the new layout</Link>}</PlayerLabAccess>;}
export function PlayerLabNextRoute(){return <PlayerLabAccess feature="player_lab_next">{account=><Suspense fallback={<Spinner label="Loading player lab"/>}><PlayerLabNextPage key={account} account={account}/></Suspense>}</PlayerLabAccess>;}
export function PlayerLabRoute(){return <PlayerLabAccess>{account=><Suspense fallback={<Spinner label="Loading player lab"/>}><PlayerLabPage key={account} account={account}/></Suspense>}</PlayerLabAccess>;}
