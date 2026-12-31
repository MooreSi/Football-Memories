# 048: who sees a player's match rating out of 10?

**Status:** answered 2026-12-31
**Raised by:** the owner, spec 2550

## The question
The app can now give each of our players a rating out of 10 for a match, judged by the position they played. These
are children: who may see a number about them?

## Why it matters
No UK safeguarding guidance found covers publishing performance ratings of children (research:
`reports/Position aware player match ratings.md`). The FA does not publish results or tables below U12.

ANSWER: "build it in and expose it to admin and Lambro, also show how the score has been calculated" (owner,
31 December 2026). Only accounts with the Player Tags switch (the admin and Lambro) see ratings, in Player Tags and
on the match's Player Stats; families with the match shared do not. Every rating shows how it was worked out.

## What changes if the answer differs
Showing ratings to families is a switch on who sees the card (`MatchRatingsCard`, `tagger` in
`LibraryPlayerStats.tsx`) and on the gateway's positions routes (`PlayerTagsSession`).
