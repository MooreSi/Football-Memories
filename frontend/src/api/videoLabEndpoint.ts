// Owner, 10 Dec 2026: Video Lab works away from home. The public edge refuses /_admin outside the
// home network (owner decision 2026-11-20), so every role uses the account portal route; the gateway
// mounts the same lab API there behind the same full-session and Video Lab grant checks.
// The initial value only applies before /_portal/api/me answers; PlayerLabAccess renders the lab after.
export let VIDEO_LAB_BASE = "/_admin/api/video-analytics";
/** Whether the signed-in lab user is the admin (admin-only extras such as the MacBook light). */
export let VIDEO_LAB_ADMIN = true;
export function selectVideoLabEndpoint(role:unknown){
  VIDEO_LAB_BASE="/_portal/api/video-analytics";
  VIDEO_LAB_ADMIN=role==="admin";
}
