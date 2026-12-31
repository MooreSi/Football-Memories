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

## Taught from an eighth match (`strikers.npz`, worker d570a60)

Sutton United was analysed after spec 2070 went live, so it was the first match the weights had never seen. Its 40 shots were read blind from cards by two
readers (assistant's readings, not the owner's; 7 of 7 double readings agree). **On the eight of ours read with certainty the live weights and the rules
alone were both right on 6**: no gain on that match. One miss was a goal: at the shot's marked time the ball was still with the boy who laid it off, the network had
the right one, and the fixed 4.5 for the rules overruled it.

So the weights were taught again on 282 shots of all eight matches, and the rules now count 3. Each match by networks that never saw it:

| | Rules alone | With the network |
|---|---|---|
| Goals (50 judged on film) | 42 | 46 |
| Our other shots, read with certainty (105) | 71 | 81 |

**These are the figures to expect on a new match.** Every bonus from 2.5 to 4.5 gave 46 goals, so 3 is not finely tuned.

## On the published matches (these taught the weights, so they flatter them)

| Real page, 48 parts | Goals right | wrong | Other shots right | wrong |
|---|---|---|---|---|
| Before | 49 | 1 | 82 | 14 |
| Now | 50 | 0 | 87 | 9 |
| Now, with every stored `struck_by` taken out | 48 | 2 | 87 | 9 |

The last row is what Video Lab does by itself. The two are `a0a2` 588 s and `1c18` 592 s; the film answers hold those. 12 shooters changed and nothing else: 6 from
wrong to right, none from right to wrong, 6 cannot be judged. Refreshed: 48 of 48 published parts (8 of 8 matches), copies `*.before-2510.json` and `*.before-2510w.json`.

Control: the worker's code with the old weights gave the live numbers exactly on the 42 older parts. Sutton's moved by 0.1 to 0.3 for the leaders, because its film was
decoded on the other Mac.

## What the shirts show (served by the app, checked after going live)

The table above scores the tracker's label, not the shirt, and leaves out goals only Veo has. Counted again on the server, **four goals of 51 show nobody**. Two did before today
(`46b5` 257 s, `e826` 70 s). Two are new, and both had shown the wrong player:
- Sutton, `8615` 594 s: was 16. The boy is now right and is **shirt 8** on film (plain at 595.3 s, and in the next part). The app is not sure of him for 1.5 s either side: his number is cut
  0.4 s before the strike, and the 8 is read once as a 6 after it. Spec 2370's note that 16 was right on film is wrong.
- Studley, `1477` 121 s (a goal only Veo has): was 5. The corner flies past him and on into a crowd; who touched it last cannot be seen.

Measured, not built: where a shooter has no number, take the one he carried within a second. Where both are known they agree in about 99 of 100, and it would name about nine more shots and
the goal at `e826`. Each needs looking at on film first. It does not help Sutton's goal.

## What Video Lab does by itself, and what it does not

A new match gets all of this with no session: the worker reads the strikers, the page adds the rules and keeps the goal's shot. **It does not teach itself who shot**, as
the shirt reader does (spec 1880): that needs somebody to say who really struck the ball, and Video Lab has nowhere to say it. Teaching again is
`research/scorer-model` (`sutton_copy.py`, `sutton_prep.py`, `READ.md`, `eight.py`, `fuse8.py`, `ship8.py`, `name8.py`, `build8.py`, `lab8.sh`, `e2e8.py`, `golive8.py`).
