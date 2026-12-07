# 020: Posture model: where is the ball relative to this player

**Status:** Done (7 Dec 2026; results in PROGRESS.md)
**Depends on:** 010
**Real-money surface:** no
**Leverage:** Ultralytics YOLO26-cls training and export

## Problem

When the ball is hidden by a player or missed by the detector, the players around it still show
where it is: a player dribbling looks down at their feet, a player waiting for a pass faces it.

## Decision

A YOLO26 classifier on each player's crop: the player box widened to 1.6x and squared, 160 px, with
the ball painted out (the ball box and 3 px around it filled from its surroundings, OpenCV inpaint)
wherever it falls in the crop, so only the body can answer. Classes, in player heights h from the
player's feet point to the ball: `at_feet` (under 0.5 h), then 8 bearings x 2 rings (0.5 to 2 h,
2 to 6 h), then `far` (over 6 h or no ball in the picture): 18 classes. Bearings are in the steadied
picture. Train s and m from `yolo26s-cls.pt` / `yolo26m-cls.pt`, 20 epochs, train windows only;
TFA windows for validation; keep the better on the held-out sequences (players of held-out frames
with a labelled ball).

Ablation: a small MLP on the keypoints alone (same classes), to show what the image adds.

## Tests first (TDD)

N/A for the app. Checks with a control each:
- Painted crops: 48 by eye, no ball left visible; control: the same crops unpainted show it.
- Held-out: top-1 and top-3 class accuracy, and for `at_feet` players precision and recall.
  Control: the class prior (always the most common class) and "nearest player to the ball is
  `at_feet`, everyone else `far`" scored on the same players.

## Acceptance

- Beats both controls on held-out top-3 accuracy, or the result says it does not.
- Exported to Core ML for timing only (ms a player on the M3 Pro).
