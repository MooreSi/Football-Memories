# 1660: no kick-off, no goal; and shirts in the shade

Owner, 25 December 2026, on a Studley goal shown at 41:58 of Norton Lindsey v Studley: "its clear it wasn't a goal based on it
not going in the goal and not resetting the game and starting off with a kick-off, you need to build this logic in". And, on the
track jumps and the low-sun team mix-up spec 1650 left open: "yes, go ahead with the fix and rebuild this match".

## 1. A goal needs a kick-off after it (app)

Rule and numbers: [90-kick-off.md](../../system/rules/90-kick-off.md), "No kick-off, no goal". Code: `goalSettled.ts`.

- On film the 41:58 shot was saved; a goal kick followed. The app's part ended five seconds after the shot, so the worker's own goal
  judge (which waits for the restart) never saw one, and the library joined the parts without asking again.
- Studley's real goal is 42:53, then a Norton Lindsey kick-off at 43:51. The app had missed it, and Norton Lindsey's at 68:06.
- Before: the match's goals in the app were 4-1 with the wrong Studley goal. After: 5-1, each at its right moment. The other six
  published matches keep exactly the goals they had.

## 2. Shaded shirts and lost tracks (worker)

- A yellow shirt in shade has the colour of sunlit grass elsewhere in the picture. It was thrown away as grass and the blue sleeves
  were read. Now, when at least half of the chest is surface-coloured but unlike the surface right beside the player, it is shirt
  (`teams.surface_coloured_shirt`).
- The tracker weighs shirt colour twice as much (`KalmanTracker.colour_weight` 0.02).
- **Tried and not taken**: cutting a track where its shirt changes. Most cuts on this match split one player in two, since a yellow
  shirt with blue sleeves reads as either; even cuts kept to clean changes were wrong about one time in four.
- Before, on players whose side was sure (right / no side / wrong): Norton Lindsey 462/94/49. After: 514/67/24. The other six matches
  lose at most 5 of about 1,150 to "no side" on our side and 8 of 1,400 on the other, with no more wrong.
- **Tracking, one ten-minute part of each match** (readings on the wrong side, before and after): Studley 2,304 to 1,340, Stratford 2,312 to
  1,736, Easington 3,202 to 2,407, Wolverhampton 1,667 to 1,019. Easington's tracks that mix both teams rose from 21 to 27.
- **A kit's second shade needs 15% of its readings, not a fifth** (`squad_kits.SECOND`). With the shade read properly, the sunlit yellow
  fell just short of a fifth, a quarter of our playing time was in nobody's kit, and only 1 of 29 shots had a player. The other six
  published matches learn the same kits at 0.15.

## 3. This match, rebuilt

| | before | after |
|---|---|---|
| Our tracks' readings on the wrong side, six parts | 19,423 | 10,583 |
| Veo's restarts found, given to the right side | 50 of 56 | 56 of 57 |
| Score | 5-1 | 5-1 |
| Possession | 42% | 43% |
| Passes with a player | 19 of 63 | 22 of 65 |
| Passes with a receiver | 23 of 63 | 26 of 65 |
| Goals with a player | 1 of 5 | 2 of 5 |
| Shots with a player | 7 of 30 | 5 of 29 |

Not fixed: the worker alone still finds too few of ours here (part 1: 100 tracks, 121 with the hand correction), so the six parts carry
the hand correction again and a fresh analysis would lack it. Most passes and shots still have no player. The scorer
given for 68:06 was not confirmed on the pictures: the ball is not visible there.
