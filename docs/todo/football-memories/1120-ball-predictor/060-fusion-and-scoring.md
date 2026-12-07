# 060: Fusion and held-out scoring

**Status:** Done (7 Dec 2026; results in PROGRESS.md)
**Depends on:** 020, 030, 040, 050
**Real-money surface:** no
**Leverage:** t1080_ball_score / t990_t1_score rules; app `scripts/lab-ball-path.mjs` for today's path

## Decision

Particle weights each row are the product of three likelihoods, each floored so no one source can
zero a particle:
- detector: Gaussian around each detection (030's model, or ball-v2 / ball-v5 if 030 loses),
  weighted by score; plus a "missed" floor;
- posture: for each player, 020's class probabilities spread into the ring and bearing cell around
  them; `held` particles weighted by that player's `at_feet` probability;
- facing: 040's map.
Weights for each source are fitted on the TFA (val) windows only, never on held-out.

## Scoring (held-out matches only; Stoke reported separately)

| Metric | How | Baseline |
|---|---|---|
| Detector found / false | 130 held-out frames, live rules | ball-v2 82 / 47 |
| Wrong-object rate | at each labelled held-out frame, shown ball more than 3 ball widths (at least 12 px) from the label, or shown when no ball is labelled | today's path (ballChains on the same rows) |
| Gap fill | hide sure sightings for 0.5, 1, 2, 3 s spans; median and 90th percentile error (px and m) | today's straight-line / carrier fill |
| Lost honesty | share of hidden-span rows marked lost against error there | none |

Ablations: filter with detector only; + posture; + facing; + neighbour detector. Each row of the
table is the same held-out rows.

## Tests first (TDD)

N/A for the app. Control: today's path recomputed through this scorer must reproduce the found and
false counts already recorded for ball-v2 (82 / 47) on the 130 frames.

## Acceptance

- Results table in the README of this pack and in the video-analytics domain README; what wins is
  proposed as a worker spec, nothing goes live from here.
