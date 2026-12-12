# 1200: closer to Veo on match moments: new matches, better ball

**Status:** Done, nothing deployed (12 December 2026): no candidate beat v9 beyond the noise; v9 stays live.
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

All scores: unseen 4-minute clips, centred grouped folds (5), 4,000 steps, 6 seeds, kits taught,
thresholds tuned on the other matches (honest), kind / team. Fold noise is about 0.015.

| Run | Data | Ball path | All matches | Same 17 vs baseline |
|---|---|---|---|---|
| s4000kt (baseline) | 17 | ball-v2 path | 0.712 / 0.647 | - |
| e1carry | 17 | nearest player carries the hidden ball | 0.711 / 0.632 | worse team |
| e2wide | 17 | fainter and off-aim sightings kept | 0.721 / 0.638 | +0.009 / -0.009 |
| s19 | 19 (+ Cropredy, Tigers) | ball-v2 path | 0.723 / 0.647 | +0.010 / -0.002 |
| s19wide | 19 | e2wide | 0.726 / 0.649 | +0.014 / +0.002 |
| s19hl | 19 + 7 highlight-only matches | e2wide | 0.727 / 0.645 | same as s19wide |

- New team-event matches, unseen by v9 (honest): Cropredy (U11) 0.578 / 0.578, Tigers
  0.706 / 0.676. Held out of s19's training: Cropredy 0.558, Tigers 0.703 / 0.676.
- Veo AI highlights (GOAL, SHOT ON GOAL) match Veo's team SHOT and GOAL events one to one on the
  21 matches with both (782 / 782 shots, 171 / 171 goals; every goal is also a shot); event time
  = highlight start + 15.45 s (quartiles 15.20 to 15.71). So highlight-only matches give exact
  shot and goal times with no team and no other kinds. Trained with the other kinds, the team and
  the live flag masked (unknown, not "nothing"); never scored.
- Of the 36 highlight-only matches, 29 have no whole-pitch video on Veo (the helper says so) and
  cannot be used. The 7 that have (14 windows, 2 per match picked for most shots) changed nothing:
  shots 0.682 / 0.631 without them, 0.682 / 0.634 with; every kind within 0.025.
- Per kind with s19wide: kick-off 0.90, goal 0.85, goal kick 0.82, out of play 0.76, corner 0.75,
  shot 0.68, throw-in 0.33 (n 168, 134, 302, 1094, 202, 596, 211).
- Not done: a new ball detector (two retrains never beat ball-v2; one would mean re-analysing all
  106 training windows, about 80 hours) and a static-object map.
- Conclusion: data from more team-event matches is the only lever left that moved anything
  (+0.010 for 2 matches); highlight-only labels and ball-path changes stay inside the noise. Kept
  in scratch only (MacBook `~/fm-eval/src-ball`, `src-hl`, `src-hlball`; runs `train-moments-hl-NN`,
  `train-moments-rcw-cropredy`, `train-moments-nl-sutton-tigers`), not in the worker repo.
