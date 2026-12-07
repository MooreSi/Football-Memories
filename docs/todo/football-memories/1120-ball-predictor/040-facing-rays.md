# 040: Facing rays crossing at the ball

**Status:** Done (7 Dec 2026; results in PROGRESS.md)
**Depends on:** 020
**Real-money surface:** no
**Leverage:** 020's bearing distribution; 010's keypoints

## Problem

Players far from the ball still face it. One player's direction is a weak hint (box2boxcam); several
crossing is a stronger one (Veo's patent intersects player orientation vectors).

## Decision

For each player not `at_feet`, a ray from the feet point along each of 8 bearings, weighted by the
posture model's probability for that bearing (both rings summed), spread +-22.5 degrees and fading
with distance (2 to 25 h). The rays' sum over a grid of the steadied picture (16 px cells) is the
facing map; its peaks are where bearings cross. Ablation: rays from head keypoints alone (nose
against the ears' midpoint, horizontal part), weight from keypoint confidence.

## Tests first (TDD)

Unit tests for the ray map (pytest beside the tool, offline): two players facing each other along x
give a peak midway; two rays at right angles peak at their crossing; a single ray gives no peak
above the crossing threshold. Each test fails before the map is written.

## Acceptance

- On held-out sequence frames with a labelled ball: rank of the true ball's cell among the map's
  cells (median) and share of frames with the ball in the top 1% of cells. Control: the same map
  with bearings shuffled between players.
