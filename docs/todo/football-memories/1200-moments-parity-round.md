# 1200: closer to Veo on match moments: new matches, better ball

**Status:** Building
**Sensitive:** Veo reads (read only, owner decision 027 answered 10 Dec 2026). No Hudl, no library file.

Owner, 10 December 2026: "train on other Veo matches and use 15mins of a game and keep training
until it's as close to parity as possible, if you need to improve the ball physics, detection to
help with this look for new models/training/weights and do it".

## What is wrong or missing today
- Live model v9 (18 matches, 106 windows): unseen 4-minute clips 0.732 by kind, 0.650 with team.
  Weakest: throw-in 0.34, shot 0.68, corner 0.73; team where kits are close.
- Only 2 cached Veo matches with team events are unread (decision 027). 36 more have AI
  highlights only (GOAL, SHOT ON GOAL), which do not label the weak kinds or the team.
- The ball is the strongest input (without it F1 0.64 -> 0.49) and the weakest part: ball-v2
  finds 82 balls with 47-59 false on the 130 held-out frames; the path jumps to cones and spare
  balls. `reports/Amateur ball tracking models and logic.md` ranks path logic (hidden-ball
  states, a per-match static-object map) above new detectors.

## What changes
1. Data: two 7.5-minute whole-pitch windows (one per half) of each unread team-event match through
   the helper's own `analysis` action, analysed in scratch runtimes; scored unseen with v9 first,
   then added to training.
2. Ball: offline trials in the order the report ranks them, each judged on the 130 held-out
   frames and then through match moments (folds, unseen clips, paired), kept only if better.
3. Retrain match moments on everything kept; deploy only if it beats v9 on the same unseen clips.

## What must NOT change
- Veo: reads only, one window at a time, through the app's normal path; nothing downloaded in
  full; addresses stay in memory. Library untouched.
- The live worker, queue and models until a candidate wins on unseen clips; both Macs deployed
  together; tests unmodified.

## Test plan
| Test | Asserts | Negative control |
|---|---|---|
| unseen folds, 4-minute clips, kind / team | candidate > v9 on the same clips beyond 0.015 noise | v9 retrained on the same data |
| new matches unseen | v9's score on them recorded before they join training | - |
| ball trials | held-out 130 frames found/false, and moments F1 with the new ball | ball-v2 path |

## Results (filled in as it runs)
