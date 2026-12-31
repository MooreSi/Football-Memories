# 2520: Passes judged by trained weights

Owner, 31 December 2026: "fix the pass rule so new passes aren't wrong and passes should be built into the trained
model, everything should be built into trained model/weights so video lab is the best it can be and the most accurate".

## Why

Spec 2450 read the passes the rule 87 refresh moved on film: of 18 new passes, 14 were wrong, and the passes the
refresh touched were about a quarter right before and after. Passes are a rule (`analyticsTags.ts`, step 4) with no
trained weights, so nothing a film check finds teaches it. The wrong ones were of three kinds:

1. one of the two is somebody not playing: a substitute, an adult by the bags;
2. the receiver is an opponent under our ring (or the other way round);
3. one player's track broke and his dribble reads as a pass between two labels.

## What

- `passJudge.ts`: what is measured of every possible pass (58 numbers, `PASS_FEATURES`): distance, time, how the
  ball moved, how long each person is tracked, how sure and where from their ring is, where they stand against the
  lines, the nearest opponents, how long each keeps the ball, and whether the receiver appears where the passer
  vanished.
- Labels: blind film cards of a random 45 shown passes from each of the eight published matches and 40 the rule
  threw out (`research/passes-2520`), read by eye: who played the ball, who got it, and each person's kit.
- Weights trained the way the bystander and referee weights are (`refereeModel.judge`), every match scored by weights
  that never saw it. They go live only if, on held-out matches, they keep more right passes than wrong ones against
  the rule alone.
- Rule 87: every published match refreshed once live.

## Done when

- Held-out table per match: right and wrong passes shown, rule against weights.
- Weights in the app with a test that a measured wrong pass is dropped and a right one kept.
- Refreshed: N of N published matches; pass counts before and after per match.
- The list of what in Video Lab is still a rule and not weights, with what each needs to be taught.

## Progress

- 31 Dec: measurements and a probe for research runs added (the probe is only set by research harnesses). All 48
  parts came out identical to live with it in place: 3,804 possible passes, 2,058 shown.
- 31 Dec: 640 cards read blind (`research/passes-2520`, `READ.md`): a random 45 shown passes per match and 40 the rule
  threw out, then 240 the first weights were least sure of. Two readers agreed on right or wrong for 74 of 80 cards.
  - Shown passes were **160 right of 359 (45%)**. The wrong ones were mostly the ball never seen going between the two
    (62 neither seen passing nor receiving, 36 the receiver never getting it); the wrong team or somebody not playing
    came after. Of the 40 the rule threw out, 5 were passes: the weights never add one back.
  - What separates them: in the picture, whether the ball is at the passer's feet as it leaves and the receiver's as
    it arrives, and whether each is the nearest person to it (`passer_foot`, `receiver_first`); on the pitch, how
    long each keeps the ball. Ball points not seen (carried, held) now reach the measures (`ballKinds`).
  - Held out (each match scored by weights that never saw it, on the random 399 only), cut 0:

    | Match | Rule right/wrong | Weights right/wrong |
    |---|---|---|
    | Leamington | 18/26 | 17/11 |
    | Wolverhampton | 21/24 | 17/9 |
    | Stratford | 17/28 | 15/3 |
    | Studley | 19/26 | 15/7 |
    | Easington | 20/25 | 13/5 |
    | Cropredy | 22/23 | 17/4 |
    | Birmingham | 24/21 | 14/3 |
    | Sutton | 19/26 | 14/6 |
    | **All** | **160/199 (45% right)** | **122/48 (72% right)** |

    Three in four wrong passes go and three in four right ones stay. Shown passes per match fall by about 40% for us
    and 55-70% for opponents (theirs were wronger). Goals, shots, crosses and balls won do not move.
  - `passWeights.json`: 5 nets of 4, trained on all 636 labels. Crosses keep their own rule (a pass the weights drop
    still counts as a cross if the rule calls it one).

## What in Video Lab is a rule and what is trained (31 December 2026)

Already trained weights (each taught from film or Veo/Hudl tags, held-out tested):
player and ball detectors, re-identification, pitch calibration, shirt numbers (teaches itself from every match, spec
1880), new kits (spec 2040), match moments v9 (goals, shots, fouls, free kicks), goal kicks on film (spec 2030),
who shot (spec 2510), the referee (spec 2090), people not playing (spec 2140).

Still hand-written rules, and what each needs before weights can be taught:

| Rule | Where | Labels it needs | Notes |
|---|---|---|---|
| Passes | `analyticsTags.ts` step 4 | film-read passes | this spec |
| Crosses | `analyticsTags.ts` step 4, spec 2470 | film-read crosses | same cards as passes, from the wing |
| Ball won | `analyticsTags.ts` spells, spec 1870 | film-read changes of possession | credits a player, never quoted for accuracy |
| Assists, chances made | `lib/leadUp.ts`, spec 2430 | the pass before each goal and shot, on film | needs passes right first |
| Chances, on target | `analyticsTags.ts` step 5 | Veo's own shot list | moments model already finds shots; these are the ball-speed fallback |
| Corners, throw-ins | `analyticsTags.ts` restarts | Veo's restart tags | spec 2030 tried film and lost; positions win for now |
| One goal, not two | `oneGoal.ts`, spec 2280 | goals counted twice | 3 examples: too few to train |
| Saves | worker, specs 1450/1460 | film-read saves | about 6 in 10 right |
| Thirds and box entries | `analyticsTags.ts` | none | geometry of the ball's place; right when the ball path and pitch fit are right |
| Possession % | `possession.ts` | none | a statistic of who is nearest the ball |

## Live, 31 December 2026

- c360e402 on main; the update round moved the admin library, 8765 rebuilt from a clean worktree.
- Refreshed: 48 of 48 published parts (`library_analytics.before-2520.json` beside each). Only passes changed; My
  Player recounted itself and every score still equals Veo's.

| Match | Our passes | Their passes |
|---|---|---|
| Leamington | 277 to 160 | 54 to 25 |
| Wolverhampton | 204 to 130 | 131 to 57 |
| Stratford | 71 to 38 | 90 to 26 |
| Studley | 188 to 110 | 68 to 31 |
| Easington | 121 to 75 | 178 to 53 |
| Cropredy | 137 to 87 | 92 to 37 |
| Birmingham | 209 to 122 | 71 to 25 |
| Sutton | 74 to 34 | 93 to 36 |

- Not measured: assists and chances made, which the library works out from passes.
