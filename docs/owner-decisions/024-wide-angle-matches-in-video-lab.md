# 024: Should Video Lab list Hudl matches that have the extra-wide angle outside U11 2026/27?

**Status:** answered 2026-11-29
**Raised by:** spec 920 session

## The question

Spec 920 makes Video Lab analysis windows use Hudl's ExtraWideTactical angle when a match has
one. Video Lab's Hudl list shows only U11 2026/27 matches (owner request 2026-11-26). The one
match with that angle today, U10 v Fulham (A) on 26 Apr 2026, is outside that list. Should
matches with the wide angle also be listed, or only that one, or none?

## Why it matters

Until a U11 2026/27 match is recorded on a Focus camera with the wide angle, spec 920 changes
nothing the owner can start from Video Lab. Listing more matches widens what the lab offers;
that scope was the owner's choice.

## Provisional default in use

The list is unchanged: U11 2026/27 only. The helper itself takes any cached match, so the
real-account check of spec 920 uses the Fulham match directly. That check does not add it to
Video Lab.

## What changes if the answer differs

`VeoAnalysisPicker.tsx` filters with `HUDL_AGE` and `HUDL_SEASON`. Listing wide-angle matches
needs the catalogue to carry each match's angle names, which the refresh's library listing
already returns (`mediaStreams`; connectors README, "Hudl angles").

ANSWER: Yes (owner, 2026-11-29: "Yes, add them"). Video Lab lists every Hudl match whose library
entry has the extra-wide angle, in its own group beside U11 2026/27. Built in spec 920, part 2.
