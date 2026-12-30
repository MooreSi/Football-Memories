# 2340: a crowd that waits behind a goal has no player's rings

**Status:** done, 30 December 2026

## Problem
Spec 2300 takes the ring from who stays six seconds behind a goal line. A team waiting there for the next match is a huddle, and the tracker gives its people a new name every few seconds, so
nobody stayed six seconds: at Sutton United a huddle in yellow and black still had our rings, and a guessed 17.

## What was done
`crowdBehind` (`behindGoal.ts`): the place is what stays. Three or more people in a team's shirt within six metres of each other behind one line, for twelve seconds, are not playing. People the trained
weights already say are not playing do not count: at Wolves parents stood at the fence beside our 6, who was waiting for a restart.

## Measured (all eight matches)
Two have such a crowd. Our ring goes from 258 looks (Birmingham 133, Sutton 125) and theirs from 54; same scorers, no number changed to another, the other six matches unchanged. All the looks viewed at
those two were a waiting team or a team talk. At six seconds it also took 37 looks from our players crowding at a corner at Wolves, their feet hidden and so placed behind the line; hence twelve.

## Open
- A guessed number can stay on one of them without a ring (27 looks in the two matches).
- A number without a ring on somebody not playing (about 2,300 looks) is our own substitute in nearly all of 48 looked at, so it was left as it is.
