# 2410: No numbers until a shirt is read

**Status:** done 30 December 2026. Owner decision [045](../../owner-decisions/045-numbers-when-no-shirt-was-read.md), answered "show none until read". Follows [2310](2310-a-taught-kit-in-another-light.md).

## Problem
At Sutton United no shirt was read, so the page drew the app's own numbers from 2 in the badge a shirt number has: shirt 5 ran about with a 2 over it. Specs 2290 and 2310
got that match its shirt numbers. This is about the next match whose kit the reader cannot read yet, for the hour or two until it has learnt it.

## Rule (`shownAs` in `useSquadNumbers.ts`)
Shirt numbers are the default. In a match where no shirt of ours has been read (every player is the goalkeeper or a "shirt not read" one), the default now draws
**nothing** where it drew the app's own numbers. One shirt read, or one typed by a person, and shirt numbers are drawn as before.

- **Match pages** (the analysed page and the Veo page): no number on the video or the 2D pitch, and one line under the video (`ShirtsNotRead.tsx`): "No shirt number has
  been read in this match yet, so no numbers are shown over our players. They appear by themselves once the shirts are read."
- **Video Lab and Player Tags:** the same default, with a line in the Numbered players panel. "Tags from 1" still shows the app's own numbers, and a click on a player
  still asks who they are and takes a typed shirt number with nothing drawn (that is how such a match gets a number from a person).
- **Not changed:** Player Stats, the moments list and reels name such a player "N · shirt not read" as before; those words already say it is not a shirt number.
  Somebody who chose "Tags from 1" keeps the app's own numbers everywhere.

## Tests
`savedShow.test.ts` (the rule), `ShirtsNotRead.test.tsx` (the line), `LibraryPlayers.test.tsx` (the real match page: nothing drawn, and the app's own numbers for whoever
chose them), `SquadInPlayer.test.tsx` (the Lab). Two tests in `SquadInPlayer.test.tsx` and one in `savedShow.test.ts` pinned the old rule ("the app's own numbers stand
in") and were rewritten to the owner's answer; with the old rule put back, three of the new assertions fail.

## Measured
All eight published matches have shirts read in every part (6,229 to 12,940 readings each), so none of them changes today.

## Not done
The line does not say when the shirts will be read: the page cannot see the worker's lesson queue.
