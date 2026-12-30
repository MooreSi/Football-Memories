# 045: what should the video show over our players when no shirt number could be read in a match?

**Status:** answered 2026-12-30
**Raised by:** session on spec 2310 (Sutton United's wrong numbers), 2026-12-30

## The question
When the shirt reader has read nothing in a match, the page puts the app's own numbers from 2 over our players, in the same badge a shirt number has. At Sutton United
that is what you saw: shirt 5 with a 2, shirt 16 with a 3. Should a match with no shirt read show:

1. the app's own numbers, as now;
2. the app's own numbers in a badge that plainly is not a shirt number (another shape or colour, or a letter: A, B, C);
3. no numbers at all, with a line saying the shirts are still being read.

## Why it matters
You asked on 24 December for players to be numbered from 2 by themselves, and on 27 December for shirt numbers by default. Where no shirt is read the first is all the app
has, and it looks like a wrong shirt number.

## Provisional default in use
1, unchanged, until the answer below (spec 2410). Since specs 2290 and 2310 a match of ours with no shirt read should be rare: a kit the reader has never met, for the hour or two until it has learnt it.

## What changes if the answer differs
App only (`followNumbers.ts`, the badge in `WholePitchVideo.tsx` and the match pages); no analysis is run again.

ANSWER: "show none until read" (owner, 30 December 2026). Option 3.

Built as spec [2410](../todo/football-memories/2410-no-numbers-until-a-shirt-is-read.md): where no shirt of ours has been read in a match, no number is drawn over our
players on the match video or the 2D pitch, and a line under the video says so. The app's own numbers are still there for whoever chooses "Tags from 1" in the Video Lab
or Player Tags, and a click on a player there still takes a typed shirt number. Player Stats is unchanged: its rows already say "shirt not read".
