import { screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../test/render";
import { PlayerLabAccess } from "./PlayerLabAccess";
vi.mock("../api/hostedFlag",()=>({HOSTED:true}));
afterEach(()=>vi.unstubAllGlobals());
it("loads the feature only for a fully signed-in admin",async()=>{
 vi.stubGlobal("fetch",vi.fn(async()=>new Response(JSON.stringify({role:"admin",stage:"full",email:"admin@example.test"}))));
 renderWithProviders(<PlayerLabAccess>{account=><p>Lab for {account}</p>}</PlayerLabAccess>);
 expect(await screen.findByText("Lab for admin@example.test")).toBeInTheDocument();
});
it.each([{role:"user",stage:"full"},{role:"admin",stage:"mfa"},{role:"admin",stage:"mfa_setup"},{}])("does not mount children for an unapproved identity %j",async me=>{
 const child=vi.fn(()=> <p>Private lab</p>);
 vi.stubGlobal("fetch",vi.fn(async()=>new Response(JSON.stringify(me))));
 renderWithProviders(<PlayerLabAccess>{child}</PlayerLabAccess>);
 expect(await screen.findByText(/Only the signed-in admin/)).toBeInTheDocument();
 expect(child).not.toHaveBeenCalled();
});
it("fails closed after an unsuccessful identity check",async()=>{
 vi.stubGlobal("fetch",vi.fn(async()=>new Response(null,{status:401})));
 const child=vi.fn(()=> <p>Private lab</p>);
 renderWithProviders(<PlayerLabAccess>{child}</PlayerLabAccess>);
 expect(await screen.findByText(/Only the signed-in admin/)).toBeInTheDocument();
 expect(child).not.toHaveBeenCalled();
});
it("local installations cannot acquire lab access even with an admin-shaped identity",async()=>{
 const {allowedLabIdentity}=await import("./PlayerLabAccess");
 expect(allowedLabIdentity({role:"admin",stage:"full",email:"admin@example.test"},false)).toBeNull();
 expect(allowedLabIdentity({role:"admin",stage:"full",email:"admin@example.test"},true)).toBe("admin@example.test");
});
// Owner request 2026-12-04: the new layout preview is for the admin alone, not users granted the lab.
it("opens the new layout preview only for the admin, never a user granted the lab",async()=>{
 const {allowedLabIdentity}=await import("./PlayerLabAccess");
 const granted={role:"user",stage:"full",email:"friend@example.test",labs:{player_lab:true,player_lab_next:true}};
 expect(allowedLabIdentity(granted,true,"player_lab")).toBe("friend@example.test");
 expect(allowedLabIdentity(granted,true,"player_lab_next")).toBeNull();
 expect(allowedLabIdentity({role:"admin",stage:"full",email:"Admin@example.test",labs:{player_lab:false}},true,"player_lab_next")).toBe("admin@example.test");
 expect(allowedLabIdentity({role:"admin",stage:"mfa",email:"admin@example.test"},true,"player_lab_next")).toBeNull();
 expect(allowedLabIdentity({role:"admin",stage:"full",email:"admin@example.test"},false,"player_lab_next")).toBeNull();
});
