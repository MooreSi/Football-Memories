# Spec 1400: Hudl matches on the Video Lab's "Analyse whole match" button

**Status:** live 20 Dec 2026: gateway bf114b2 as image wholehudl-bf114b2 (override `~/fm-archive-gateway/images-wholehudl.yaml`), admin app 93c3ae1. Gateway 791 tests, frontend 2,238. Not yet seen against a real drop; not checked in a browser (the component test renders the real picker).
**Owner request (20 Dec):** "Add Hudl to the button", after decision 037 ("you need to reconnect it
yourself if it disconnects as i can't do this manually when im away from my computer").

## Why
The app's whole-match queue (spec 1230, gateway `app/whole_match.py`) runs Veo matches only. Whole
Hudl matches have been run by a scratch driver (`runtime/scratch-1380/drive.py`, spec 1380). The
owner wants to start them from the app, and they must survive the helper's dropped transfers
(about every 4.5 hours) with nobody at the computer, locked or not.

## What changes
1. **Gateway, `POST /whole-match`:** takes `source` (`"veo"`, the default, or `"hudl"`), checks that
   source's permission and keeps it on the queue.
2. **Gateway, `app/whole_match.py`:** a Hudl queue asks the admin's Hudl helper (`/helper/account`,
   action `analysis`, no panorama) and imports through `import_ticket("hudl", ...)`, the same
   verified path as `POST /hudl-jobs`. One window at a time across Veo and Hudl, as before.
3. **Reconnect (decision 037), Hudl only:** after a dropped transfer the queue waits two minutes,
   presses Connect (helper action `test`: one sign-in from the library's own saved account, which
   stops at any Hudl check), waits for `ready`, then asks the same window once more. Bounds in
   `app/hudl_reconnect.py`: only drops ("Video transfer failed", "Hudl stopped part-way", segment
   HTTP 5xx); never a Hudl check; once per window; ten minutes apart; eight a day. A failed Connect,
   a check, or the same window failing again stops the match with the message.
4. **Video Lab:** the button shows for Hudl matches too. The plan covers the whole recording in
   ten-minute windows overlapping by 12 s (Hudl lists no halves to the picker).

## Not in this spec
Veo reconnects (Veo has not dropped); Hudl period marks to trim the plan; match identities across
Hudl windows (`matchWindows` reads Veo match ids).

## Tests (written first, watched red)
Gateway `tests/admin/test_video_analytics_whole_match.py`: a Hudl match runs through the Hudl
helper and import; a drop reconnects once and re-asks the window; a check, a failed Connect and a
second drop on the same window stop it; the policy's bounds. Frontend
`VeoAnalysisPicker.test.tsx`: the button offers a Hudl match and sends `source: "hudl"`.

## Account safety
No credential is read or stored by this work: Connect is the helper's own action. Each reconnect
is one sign-in, at most eight a day; any Hudl check stops the match for the owner. Nothing on Hudl
changes. No library file is deleted or overwritten.
