import {render,screen} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {expect,it,vi} from "vitest";
import {AtlasReview} from "./AtlasReview";
import type {Panorama} from "./panorama";
import type {Corners} from "./pitch";

// Spec 1060: once you tick the goal contacts as checked, the outline can be built from them before you accept.
const points:Corners=[[.05,.9],[.95,.9],[.9,.3],[.1,.3]];
const goals=[{id:"goal-1",posts:[[.1,.8],[.15,.6]] as Corners,tops:[] as Corners,time_s:0,support:3,score:1,requires_review:true as const},{id:"goal-2",posts:[[.9,.8],[.85,.6]] as Corners,tops:[] as Corners,time_s:1,support:4,score:1,requires_review:true as const}];
const data={panorama_id:"c".repeat(64),source_sha256:"b".repeat(64),width:2400,height:900,image:"pitch_atlas.jpg",times:[0,1],cuts:[false],frame_to_panorama:[[1,0,0,0,1,0,0,0,1],[1,0,0,0,1,0,0,0,1]],frame_to_world:[[1,0,-.5,0,1,0,0,0,.8],[1,0,-.5,0,1,0,0,0,.8]],projection:{kind:"cylindrical",origin:[-1,-.3],span:[2,1.3]},suggested_boundary:points,selected_goals:goals,goal_candidates:goals,keyframe_times:[0,1]} as Panorama;
const contacts:Corners=[goals[0].posts[0],goals[0].posts[1],goals[1].posts[1],goals[1].posts[0]];
const fromYours:Corners=[[.2,.85],[.8,.85],[.75,.4],[.25,.4]],halfway:Corners=[[.5,.85],[.5,.4]];
const BUILD="Build the outline from these goals",TICK=/I checked both goals and all four post ground contacts/;

it("builds the outline and halfway line from your checked goal contacts, and one Accept saves them together",async()=>{
 const fromGoals=vi.fn(()=>({points:fromYours,halfway})),onAccept=vi.fn();
 render(<AtlasReview jobId="j" sourceHash={data.source_sha256} data={data} review={null} onAccept={onAccept} onQueued={()=>{}} fromGoals={fromGoals}/>);
 expect(screen.queryByRole("button",{name:BUILD})).toBeNull();
 await userEvent.click(screen.getByLabelText(TICK));
 await userEvent.click(screen.getByRole("button",{name:BUILD}));
 expect(fromGoals).toHaveBeenCalledWith(contacts);
 await userEvent.click(screen.getByRole("button",{name:"Accept pitch calibration"}));
 expect(onAccept).toHaveBeenCalledWith(expect.objectContaining({points:fromYours,halfway,goal_posts:contacts,goals_confirmed:true,accepted:true}));
});

it("says so and changes nothing when the contacts cannot be one game's two goals",async()=>{
 const onAccept=vi.fn();
 render(<AtlasReview jobId="j" sourceHash={data.source_sha256} data={data} review={null} onAccept={onAccept} onQueued={()=>{}} fromGoals={()=>null}/>);
 await userEvent.click(screen.getByLabelText(TICK));
 await userEvent.click(screen.getByRole("button",{name:BUILD}));
 expect(screen.getByRole("alert")).toHaveTextContent(/do not make one game's two goals/);
 await userEvent.click(screen.getByRole("button",{name:"Accept pitch calibration"}));
 expect(onAccept).toHaveBeenCalledWith(expect.objectContaining({points}));
});

it("is not offered where the page gives no way to build it (Veo's calibration)",async()=>{
 render(<AtlasReview jobId="j" sourceHash={data.source_sha256} data={data} review={null} onAccept={()=>{}} onQueued={()=>{}}/>);
 await userEvent.click(screen.getByLabelText(TICK));
 expect(screen.queryByRole("button",{name:BUILD})).toBeNull();
});
