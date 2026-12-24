# 1590: commentaries shared between libraries and written by themselves

Owner, 24 December 2026: "read the first commentary and fix anything that reads wrong. also when a new match is available it should
automatically create an ai commentary and apply this to all users libraries with the same match to avoid re-running the same
commentary more than necessary. also run this for existing matches for all users".

## What it does

- **Reads better.** The first one (20 passages) read like a log, with "had a try" and a line that made no sense. Now 6 to 12 passages,
  every goal told, the rest in spells, plain football words, no invented causes. A passage about a goal opens at the goal.
- **Shared.** The commentary service keeps each answer, still in codes, under a key made of the match, its source, its score and its
  highlights. Another library with that match gets it without a Claude request, and puts its own names in. Codes can be in another
  order there, so each travels with a one-way token of match and name; a name that library does not have means a new one is written.
- **Written by itself.** While the app is open, `useCommentaryKeeper` finds matches with tagged highlights and no commentary, and asks
  for them one at a time. It leaves the last 5 of each day's 30 for people pressing the button, never replaces a saved commentary,
  and does not repeat a request Claude turned down. The pages and the keeper build the facts in one place (`lib/commentaryInput.ts`).
- **Write again** always asks Claude, and the new one replaces the shared one for libraries that come later.

## Measured on the six libraries, 24 December 2026

800 library matches are 300 different ones, 267 with highlights to tell. Keyed on all the facts, sharing would have needed 590
requests: libraries hold more or less player detail, and one spells a club differently. Keyed as above it needs 301.
Five real ones cost about 7 US cents each; all existing matches come to roughly 17 US dollars.
First live run: 13 requests gave 56 commentaries in six libraries.

## Not covered

- Nothing is written while no family has the app open. New matches also only arrive while it is open, so none is missed.
- A commentary written before a match's tagging was finished is not rewritten by itself. Write again does that.
- The wording is from whichever library asked first, so a library with less player detail can set it for the others.
- The 8765 app writes its own with its own key file; it does not share with the hosted libraries.

## Done when

`test_commentary_share.py`, `test_commentary_api.py` and `useCommentaryKeeper.test.tsx` pass; live, a second library gets a match's
commentary without the day's count moving.
