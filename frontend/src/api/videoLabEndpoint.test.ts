import { afterEach, expect, it } from "vitest";
import * as endpoint from "./videoLabEndpoint";

afterEach(()=>endpoint.selectVideoLabEndpoint("admin"));

// Owner, 10 Dec 2026: the admin's Video Lab must work away from home. The edge refuses /_admin
// outside the home network, so the lab uses the account portal route for every role.
it("sends the admin's lab calls through the portal route, which works away from home",()=>{
 endpoint.selectVideoLabEndpoint("admin");
 expect(endpoint.VIDEO_LAB_BASE).toBe("/_portal/api/video-analytics");
 expect(endpoint.VIDEO_LAB_ADMIN).toBe(true);
});
it("keeps a granted user on the portal route and marks them as not admin",()=>{
 endpoint.selectVideoLabEndpoint("user");
 expect(endpoint.VIDEO_LAB_BASE).toBe("/_portal/api/video-analytics");
 expect(endpoint.VIDEO_LAB_ADMIN).toBe(false);
});
