# 037: May a long Hudl job reconnect the helper itself?

**Status:** answered 2026-12-20
**Raised by:** spec 1380 Hudl whole-match queue, 2026-12-20

## The question
A whole Hudl match is 9 to 11 ten-minute windows, about 14 hours. The admin helper's transfers
drop with "Video transfer failed; reconnect before trying a new capture." roughly every 4.5 hours
(20 Dec: 09:04 to 13:33 and 14:53 to 19:23), and until now the queue stopped and waited for the
owner to press Connect. May the queue press Connect itself?

## Why it matters
Connect signs in to Hudl again with the Keychain password (D-014). Doing that unattended is more
sign-ins than the owner makes by hand, and a loop of them could look like abuse to Hudl.

## Answer (owner, 20 Dec 2026)
"you need to reconnect it yourself if it disconnects as i can't do this manually when im away from
my computer - fix it"

## Bounds in use (`runtime/scratch-1380/reconnect_policy.py`, tested)
- Only a dropped transfer qualifies: "Video transfer failed", "Hudl stopped part-way", or a Hudl
  segment HTTP 5xx. Any Hudl check (sign-in, verification, terms, rate limit, 401/403/429) or
  any other error stops the queue, as before.
- The reconnect is the library's own Connect (helper action `test`): one hidden Keychain sign-in
  that stops at any Hudl check. If it doesn't end `ready`, the queue stops.
- Two minutes' wait first; at least ten minutes between reconnects; at most eight a day.
- The window that failed is asked for once more. If that same window fails again, the queue stops.

## What changes if the answer differs
Tighter limits are the constants at the top of `reconnect_policy.py` (scratch queue) and the
gateway's `app/hudl_reconnect.py`. Since spec 1400 (20 Dec) the Video Lab's "Analyse whole match"
button takes Hudl matches and the gateway queue reconnects within the same bounds; Veo queues still
stop on a helper error.
