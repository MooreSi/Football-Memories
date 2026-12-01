# 026: Should opening the app still read tags from Hudl on its own?

**Status:** open
**Raised by:** the Hudl restriction fix (D-064), 2026-12-01

## The question
You asked that nothing refresh the Hudl match list automatically. That is done. One automatic
Hudl read remains. When a library is opened and some of its matches have never had their tags
read, or still lack a full-size snapshot, the app reads those matches' Hudl pages. It goes one
match at a time, about 2.5 s apart, and does this once per app load (decision 012, 2026-11-20).
Should that stop too, so Hudl is only ever touched when someone presses a button?

## Why it matters
- Each such read signs in to Hudl and opens one page per match. After a Refresh that found new
  matches, the sweep runs anyway as part of that Refresh. The automatic one on opening only fills
  gaps: matches whose earlier read failed are skipped for 7 days, and missing snapshots are
  retried weekly.
- Stopping it means a match whose tags failed to read stays without moments until someone
  presses Refresh or "Index remaining matches".

## Provisional default in use
Kept as decision 012 says. Your 1 December request named the match refresh, and decision 012 is
your earlier explicit choice.

## What changes if the answer differs
`autoCheck` in `frontend/src/lib/hudlAutoCheck.ts` would return nothing, so `useHudlAutoCheck`
sends no action. The tag sweep after a manual Refresh is in the helper and is not affected.

ANSWER:
