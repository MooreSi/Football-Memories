# 1940: a family can ask for a match to be analysed

Owner, 28 December 2026: "build all" (see 1920).

## What it becomes

- **Veo match page, hosted:** "Analyse this match" on a match that is not analysed. It then says asked, approved, analysing, finishing,
  ready or not this time.
- **Gateway:** `/_portal/api/analysis-requests`. The match must be in the account's own Veo list, read by the gateway from the account's
  library, never taken from the browser. Three open requests an account. Kept in `<runtime>/analysis-requests.json`.
- **Admin, Video Lab:** the requests, with Approve and Not this time. Approve queues the same whole-match run as the button, in the
  admin's Lab, when no other whole match is running. It needs the match in the admin's own Veo list; otherwise the card says so.
- Ready means published. Publishing stays the owner's own step, as today.

## Must not change

Only the admin sees who asked. No match is analysed without approval.

## State

Live on the admin library 28 December 2026 (b49574e1; gateway requests-601fa0e). Asking and the admin's card looked at on a stand-in; approving has only run in tests.
