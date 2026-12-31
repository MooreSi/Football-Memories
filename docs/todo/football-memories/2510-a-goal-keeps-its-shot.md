# 2510: a goal keeps its shot, and who shot is taught from more matches

Owner, 31 December 2026: "fix the two goals still showing nobody and ensure this learning is built into the weights so in the future it can all
just be run from video lab".

## Why the two goals had nobody

Not the weights: spec 2070's network had already read both on film and put the right boy first (`8a8f` 563 s, `999b` 182 s). The club (Veo) had timed each
goal 0.3 s before the app's own shot. `afterGoals` takes out everything from the goal to the kick-off (rule 90), so it took out the shot that was the goal,
and a goal's scorer is whoever took its shot.

## The rule now (`goalRestart.ts`)

The one shot that was the goal (the nearest of that team, as `shotOf` pairs them everywhere else) stays, whichever was timed first. Any other shot in the
dead ball still goes. Both teams, Veo and Hudl, Lab and library.

## Measured

All 48 published parts built again with the real page: three shots come back and nothing else moves. `8a8f` 562.0 to track 2792 and `999b` 181.0 to track 236,
both the boy read blind on film, and one of Sutton United's against us (`c2b7` 196.3). Goals and possession unchanged in every match.
